import type { Repo } from "./repo.js";
import type { Notifier } from "./telegram.js";
import { copyDeadline, dataRequestDeadline, formatDayBR } from "../src/shared/prazos.js";

/**
 * Lembretes dos dois compromissos da Política de Privacidade, enviados ao Telegram do dono:
 *  1) apagar a cópia de cada contato no Telegram em até 12 meses (lembrete 7 dias antes, e um aviso no dia em que o
 *     contato sai do banco, porque depois disso o site não tem mais como lembrar);
 *  2) responder pedidos de dados em até 15 dias (lembrete no 8º dia).
 *
 * PRIVACIDADE: as mensagens levam só "Contato #N" e datas, NUNCA nome, e-mail, WhatsApp ou texto do contato. O "Contato #N"
 * é o mesmo texto do aviso original, então a busca do Telegram acha a mensagem a apagar. O Telegram é HTML: sem sinais < >.
 */
const line = (leads: Array<{ id: number; createdAt: number }>, describe: (lead: { id: number; createdAt: number }) => string) =>
  leads.map(lead => `• Contato #${lead.id}: ${describe(lead)}`).join("\n");

export function buildCopyReminder(leads: Array<{ id: number; createdAt: number }>, panelUrl: string): string {
  return [
    "⏰ <b>Lembrete do site: cópias no Telegram</b>",
    "Estes contatos completam 12 meses em 7 dias ou menos. Apague a cópia de cada um aqui no Telegram (procure por \"Contato #\" e o número) e marque \"Já apaguei\" no painel:",
    line(leads, lead => `recebido em ${formatDayBR(lead.createdAt)}, sai do banco em ${formatDayBR(copyDeadline(lead.createdAt))}`),
    panelUrl,
  ].join("\n");
}

export function buildRequestReminder(leads: Array<{ id: number; createdAt: number }>, panelUrl: string, at: number): string {
  return [
    "⏰ <b>Lembrete do site: pedido de dados</b>",
    "Estes contatos foram marcados como pedido de dados. Responda por e-mail e mude o status para Respondido no painel:",
    line(leads, lead => {
      const deadline = dataRequestDeadline(lead.createdAt);
      return at > deadline ? `PRAZO VENCIDO em ${formatDayBR(deadline)} (recebido em ${formatDayBR(lead.createdAt)})` : `responder até ${formatDayBR(deadline)} (recebido em ${formatDayBR(lead.createdAt)})`;
    }),
    panelUrl,
  ].join("\n");
}

export function buildExpiryNotice(leads: Array<{ id: number; createdAt: number }>): string {
  return [
    "🗑️ <b>Aviso do site: contatos saindo do banco hoje</b>",
    "Estes contatos completaram 12 meses e estão sendo apagados do banco do site. Se a cópia ainda está no Telegram, apague agora (procure por \"Contato #\" e o número):",
    line(leads, lead => `recebido em ${formatDayBR(lead.createdAt)}`),
  ].join("\n");
}

/**
 * Uma rodada: junta tudo que venceu em UMA mensagem por tipo (um acúmulo não vira vários avisos) e só marca como enviado
 * o que o Telegram aceitou. Falha ou "não configurado" deixa tudo pendente: a próxima rodada tenta de novo.
 */
export async function runReminders(repo: Repo, notify: Notifier, panelUrl: string, at: number): Promise<{ copy: number; request: number }> {
  let copy = 0;
  let request = 0;
  const dueCopy = repo.dueCopyReminders(at);
  if (dueCopy.length > 0 && (await notify(buildCopyReminder(dueCopy, panelUrl))).sent) {
    repo.markReminderSent("copy", dueCopy.map(lead => lead.id), at);
    copy = dueCopy.length;
  }
  const dueRequest = repo.dueRequestReminders(at);
  if (dueRequest.length > 0 && (await notify(buildRequestReminder(dueRequest, panelUrl, at))).sent) {
    repo.markReminderSent("request", dueRequest.map(lead => lead.id), at);
    request = dueRequest.length;
  }
  return { copy, request };
}

/**
 * Chamar ANTES do expurgo. Avisa dos contatos que vão sair do banco e cuja cópia no Telegram ainda não foi marcada como
 * apagada. O expurgo nunca espera por isto: a Política promete apagar do banco aos 12 meses, com ou sem aviso.
 */
export async function noticeBeforePurge(repo: Repo, notify: Notifier, at: number): Promise<number> {
  const pending = repo.expiringLeads(at).filter(lead => !lead.copyDeleted);
  if (pending.length === 0) return 0;
  return (await notify(buildExpiryNotice(pending))).sent ? pending.length : 0;
}
