import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { backupTo, migrate, openDb } from "./db.js";

describe("banco SQLite do site", () => {
  it("migrations são idempotentes e registram o que aplicaram", () => {
    const db = openDb(":memory:");
    expect(migrate(db)).toEqual(expect.arrayContaining(["0001_init"]));
    expect(migrate(db)).toEqual([]);
    expect((db.prepare("SELECT COUNT(*) AS n FROM schema_migrations").get() as { n: number }).n).toBeGreaterThanOrEqual(1);
    db.close();
  });

  it("migration quebrada faz ROLLBACK inteiro e não fica marcada como aplicada", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mig-"));
    fs.writeFileSync(path.join(dir, "0001_ok.sql"), "CREATE TABLE a (x INTEGER);");
    fs.writeFileSync(path.join(dir, "0002_quebra.sql"), "CREATE TABLE b (x INTEGER); INSERT INTO nao_existe VALUES (1);");
    const db = openDb(":memory:");
    expect(() => migrate(db, dir)).toThrow(/0002_quebra/);
    expect((db.prepare("SELECT id FROM schema_migrations").all() as Array<{ id: string }>).map(r => r.id)).toEqual(["0001_ok"]);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name = 'b'").get()).toBeUndefined();
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("os CHECK do SQL são a segunda camada: o banco recusa valor fora do domínio mesmo sem a API", () => {
    const db = openDb(":memory:");
    migrate(db);
    const insert = (kind: string, status: string, name = "n") =>
      db.prepare("INSERT INTO site_projects (slug, kind, name, tagline, summary, stage, status, technologies, created_at, updated_at) VALUES (?, ?, ?, 't', 's', 'no_ar', ?, '[]', 1, 1)").run(`s-${Math.random()}`, kind, name, status);
    expect(() => insert("servico", "draft")).toThrow();
    expect(() => insert("system", "publicado")).toThrow();
    expect(() => insert("system", "draft", "n".repeat(121))).toThrow();
    expect(() => insert("system", "draft")).not.toThrow();
    expect(() => db.prepare("INSERT INTO site_leads (name, email, message, status, created_at, updated_at) VALUES ('a', 'a@a.com', 'm', 'estranho', 1, 1)").run()).toThrow();
    db.close();
  });

  it("backup com VACUUM INTO gera uma cópia consistente e legível, e recusa sobrescrever", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bkp-"));
    const db = openDb(path.join(dir, "site.db"));
    migrate(db);
    db.prepare("INSERT INTO site_leads (name, email, message, created_at, updated_at) VALUES ('Ana', 'ana@x.com', 'mensagem de teste', 1, 1)").run();
    const copy = path.join(dir, "bkp", "copia.db");
    backupTo(db, copy);
    const restored = openDb(copy);
    expect((restored.prepare("SELECT name FROM site_leads").get() as { name: string }).name).toBe("Ana");
    expect((restored.prepare("PRAGMA integrity_check").get() as { integrity_check: string }).integrity_check).toBe("ok");
    expect(() => backupTo(db, copy)).toThrow();
    restored.close();
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe("backup completo (banco + imagens)", () => {
  it("copia o banco e só os arquivos de imagem válidos para a mesma pasta datada e mantém só os 7 mais recentes", async () => {
    const { runBackup, BACKUP_KEEP } = await import("./backup.js");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bkp-full-"));
    const media = path.join(dir, "media");
    fs.mkdirSync(media);
    const base = "a".repeat(32);
    fs.writeFileSync(path.join(media, `${base}-800.webp`), "x");
    fs.writeFileSync(path.join(media, "segredo.txt"), "nao copiar");
    const db = openDb(path.join(dir, "site.db"));
    migrate(db);
    const first = runBackup(db, dir, media, new Date("2026-11-06T01:00:00Z"));
    expect(first.images).toBe(1);
    expect(fs.existsSync(path.join(first.dir, "site.db"))).toBe(true);
    expect(fs.readdirSync(path.join(first.dir, "media"))).toEqual([`${base}-800.webp`]);
    for (let day = 2; day <= BACKUP_KEEP + 3; day++) runBackup(db, dir, media, new Date(`2026-11-${String(day + 5).padStart(2, "0")}T01:00:00Z`));
    const kept = fs.readdirSync(path.join(dir, "backups"));
    expect(kept.length).toBe(BACKUP_KEEP);
    expect(kept).not.toContain("20261106-010000"); // o mais antigo foi removido
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe("caminho de atualização", () => {
  it("um banco que já estava na 0002 recebe da 0003 à 0006 sem perder dados (como o serviço em uso do dono)", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mig-upg-"));
    for (const name of ["0001_init.sql", "0002_site_media.sql"]) fs.copyFileSync(path.resolve(import.meta.dirname, "migrations", name), path.join(dir, name));
    const db = openDb(":memory:");
    expect(migrate(db, dir)).toEqual(["0001_init", "0002_site_media"]);
    db.prepare("INSERT INTO site_leads (name, email, message, created_at, updated_at) VALUES ('Ana', 'ana@x.com', 'mensagem de teste', 1, 1)").run();
    expect(migrate(db)).toEqual(["0003_site_settings", "0004_site_pageviews", "0005_site_lembretes", "0006_telegram_autorizacao"]);
    const cols = (db.prepare("PRAGMA table_info(site_leads)").all() as Array<{ name: string }>).map(c => c.name);
    for (const col of ["telegram_copy_deleted_at", "reminder_copy_sent_at", "data_request_at", "reminder_request_sent_at", "telegram_consent"]) expect(cols).toContain(col);
    expect((db.prepare("SELECT telegram_copy_deleted_at AS a, data_request_at AS b FROM site_leads").get() as { a: unknown; b: unknown })).toEqual({ a: null, b: null }); // o contato antigo ganhou as colunas, vazias
    expect((db.prepare("SELECT COUNT(*) AS n FROM site_leads").get() as { n: number }).n).toBe(1);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name = 'site_settings'").get()).toBeDefined();
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name = 'site_pageviews'").get()).toBeDefined();
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
