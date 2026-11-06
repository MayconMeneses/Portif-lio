import path from "node:path";
import { runBackup } from "../backup.js";
import { loadConfig } from "../config.js";
import { migrate, openDb } from "../db.js";

/** npm run site:backup  (no contêiner: docker compose -f docker-compose.site.yml exec site node --import tsx server/cli/backup.ts) */
const config = loadConfig();
const db = openDb(path.join(config.dataDir, "site.db"));
migrate(db);
const result = runBackup(db, config.dataDir, config.mediaDir);
console.log(`Backup criado em ${result.dir} (${result.images} arquivo(s) de imagem).`);
if (result.removed.length > 0) console.log(`Backups antigos removidos: ${result.removed.join(", ")}`);
console.log("Lembrete: copie esta pasta para FORA do servidor (ela fica no mesmo volume do site).");
db.close();
