import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

/**
 * Camada fina sobre o SQLite embutido do Node (`node:sqlite`). Fica isolada aqui de propósito: se um dia
 * o driver mudar, só este arquivo muda. Uma única conexão (o Node é single-thread para o banco).
 */
export type Db = DatabaseSync;

export function openDb(file: string): Db {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON; PRAGMA synchronous = NORMAL;");
  return db;
}

export const MIGRATIONS_DIR = path.resolve(import.meta.dirname, "migrations");

/**
 * Aplica as migrations numeradas (`0001_nome.sql`...) que ainda não foram aplicadas, cada uma dentro de uma
 * transação. Só migrations aditivas (regra do dono). Devolve os ids aplicados nesta chamada.
 */
export function migrate(db: Db, dir: string = MIGRATIONS_DIR): string[] {
  db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (id TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)");
  const done = new Set((db.prepare("SELECT id FROM schema_migrations").all() as Array<{ id: string }>).map(row => row.id));
  const files = fs.readdirSync(dir).filter(name => /^\d{4}_.+\.sql$/.test(name)).sort();
  const applied: string[] = [];
  for (const file of files) {
    const id = file.replace(/\.sql$/, "");
    if (done.has(id)) continue;
    db.exec("BEGIN");
    try {
      db.exec(fs.readFileSync(path.join(dir, file), "utf-8"));
      db.prepare("INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)").run(id, Date.now());
      db.exec("COMMIT");
      applied.push(id);
    } catch (error) {
      db.exec("ROLLBACK");
      throw new Error(`Migration ${id} falhou: ${(error as Error).message}`);
    }
  }
  return applied;
}

/** Roda `fn` numa transação (BEGIN/COMMIT, ROLLBACK se lançar). */
export function transaction<T>(db: Db, fn: () => T): T {
  db.exec("BEGIN");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

/**
 * Cópia consistente do banco para backup. `VACUUM INTO` (e não copiar o arquivo): com o WAL ligado, copiar o
 * `.db` enquanto o servidor escreve pode gerar um backup corrompido.
 */
export function backupTo(db: Db, destination: string) {
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  if (fs.existsSync(destination)) throw new Error("O arquivo de backup já existe");
  db.prepare("VACUUM INTO ?").run(destination);
}
