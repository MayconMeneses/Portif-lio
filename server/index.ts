import path from "node:path";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { migrate, openDb } from "./db.js";
import { noticeBeforePurge, runReminders } from "./reminders.js";
import { createRepo } from "./repo.js";
import { createNotifier } from "./telegram.js";

const config = loadConfig();

// Rede de segurança: uma promessa rejeitada sem tratador (ex.: bug em rota ou tarefa) é registrada e o serviço segue de pé.
process.on("unhandledRejection", reason => {
  console.error("[site] promessa rejeitada sem tratamento:", reason instanceof Error ? reason.message : String(reason));
});
const db = openDb(path.join(config.dataDir, "site.db"));
const applied = migrate(db);
if (applied.length > 0) console.log(`[site] migrations aplicadas: ${applied.join(", ")}`);

const notify = createNotifier(config);
const { app } = createApp({ config, db, notify });
const repo = createRepo(db);

// Vitrine vazia na primeira subida: semeia os 3 projetos autorizados (com qualquer linha, não faz nada).
const seeded = repo.seedProjects();
if (seeded > 0) console.log(`[site] vitrine semeada com ${seeded} item(ns).`);

const panelUrl = `${config.origin}${config.base}/admin/contatos`;

// Lembretes dos compromissos da Política (Telegram): no boot e a cada hora. Só marca como enviado o que o Telegram aceitou.
const remind = async () => {
  try {
    const sent = await runReminders(repo, notify, panelUrl, Date.now());
    if (sent.copy + sent.request > 0) console.log(`[site] lembretes enviados: ${sent.copy} de cópia no Telegram, ${sent.request} de pedido de dados.`);
  } catch (error) {
    console.warn("[site] lembretes não executados:", (error as Error).message);
  }
};

// Expurgo dos contatos com mais de 12 meses: no boot e a cada 24 h. Falha nunca derruba o servidor. Antes de apagar, avisa
// dos contatos cuja cópia no Telegram ainda não foi marcada como apagada; o expurgo nunca espera por esse aviso.
const purge = async () => {
  try {
    const warned = await noticeBeforePurge(repo, notify, Date.now());
    if (warned > 0) console.log(`[site] aviso enviado: ${warned} contato(s) saindo do banco com a cópia no Telegram pendente.`);
  } catch (error) {
    console.warn("[site] aviso de expurgo não enviado:", (error as Error).message);
  }
  try {
    const removed = repo.purgeExpiredLeads();
    if (removed > 0) console.log(`[site] ${removed} contato(s) com mais de 12 meses apagado(s).`);
    const oldViews = repo.purgeOldPageviews();
    if (oldViews > 0) console.log(`[site] ${oldViews} linha(s) de contagem de visitas com mais de 24 meses apagada(s).`);
  } catch (error) {
    console.warn("[site] expurgo não executado:", (error as Error).message);
  }
};

const server = app.listen(config.port, () => console.log(`[site] rodando em http://localhost:${config.port}${config.base}/`));
// Ordem no boot: lembretes, depois o aviso e o expurgo.
void remind().then(purge);
setInterval(() => void remind(), 60 * 60 * 1000).unref();
setInterval(() => void purge(), 24 * 60 * 60 * 1000).unref();
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
