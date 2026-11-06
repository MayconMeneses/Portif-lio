import path from "node:path";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { migrate, openDb } from "./db.js";
import { createRepo } from "./repo.js";
import { createNotifier } from "./telegram.js";

const config = loadConfig();
const db = openDb(path.join(config.dataDir, "site.db"));
const applied = migrate(db);
if (applied.length > 0) console.log(`[site] migrations aplicadas: ${applied.join(", ")}`);

const { app } = createApp({ config, db, notify: createNotifier(config) });
const repo = createRepo(db);

// Vitrine vazia na primeira subida: semeia os 3 projetos autorizados (com qualquer linha, não faz nada).
const seeded = repo.seedProjects();
if (seeded > 0) console.log(`[site] vitrine semeada com ${seeded} item(ns).`);

// Expurgo dos contatos com mais de 12 meses: no boot e a cada 24 h. Falha nunca derruba o servidor.
const purge = () => {
  try {
    const removed = repo.purgeExpiredLeads();
    if (removed > 0) console.log(`[site] ${removed} contato(s) com mais de 12 meses apagado(s).`);
    const oldViews = repo.purgeOldPageviews();
    if (oldViews > 0) console.log(`[site] ${oldViews} linha(s) de contagem de visitas com mais de 24 meses apagada(s).`);
  } catch (error) {
    console.warn("[site] expurgo não executado:", (error as Error).message);
  }
};
purge();
setInterval(purge, 24 * 60 * 60 * 1000).unref();

const server = app.listen(config.port, () => console.log(`[site] rodando em http://localhost:${config.port}${config.base}/`));
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
