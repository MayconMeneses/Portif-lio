import fs from "node:fs";
import path from "node:path";
import { backupTo, type Db } from "./db.js";

/**
 * Backup do serviço do site: o banco (cópia consistente com VACUUM INTO, nunca copiando o arquivo com o WAL
 * ligado) e as imagens. As duas partes vão para a MESMA pasta datada, porque restaurar só o banco deixaria os
 * projetos apontando para imagens que não existem. Guarda os 7 backups mais recentes.
 *
 * ATENÇÃO: esta pasta fica dentro do mesmo volume. Ela protege contra erro e corrupção, não contra perder a
 * VPS: copie as pastas de backup para fora do servidor.
 */
export const BACKUP_KEEP = 7;

export function runBackup(db: Db, dataDir: string, mediaDir: string, now = new Date()): { dir: string; images: number; removed: string[] } {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\..*$/, "").replace("T", "-"); // 20261106-013000
  const root = path.join(dataDir, "backups");
  const dir = path.join(root, stamp);
  fs.mkdirSync(dir, { recursive: true });
  let images = 0;
  try {
    backupTo(db, path.join(dir, "site.db"));
    if (fs.existsSync(mediaDir)) {
      fs.mkdirSync(path.join(dir, "media"), { recursive: true });
      for (const name of fs.readdirSync(mediaDir)) {
        if (!/^[0-9a-f]{32}-(800|1600)\.webp$/.test(name)) continue;
        fs.copyFileSync(path.join(mediaDir, name), path.join(dir, "media", name));
        images += 1;
      }
    }
  } catch (error) {
    // Pasta parcial com nome de data entraria na rotação dos 7 e empurraria um backup bom para fora.
    fs.rmSync(dir, { recursive: true, force: true });
    throw error;
  }
  // Rotação: só mexe em pastas com nome de data (nada além disso é apagado).
  const dated = fs.readdirSync(root).filter(name => /^\d{8}-\d{6}$/.test(name)).sort();
  const removed = dated.slice(0, Math.max(0, dated.length - BACKUP_KEEP));
  for (const name of removed) fs.rmSync(path.join(root, name), { recursive: true, force: true });
  return { dir, images, removed };
}
