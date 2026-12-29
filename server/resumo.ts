import { copyDeadline, dataRequestDeadline, DAY_MS, dayKeyBR } from "../src/shared/prazos.js";
import type { LeadStatus } from "./repo.js";

/**
 * Resumo do painel (primeira tela): contatos novos, prazos da semana dos compromissos da Política, visitas dos últimos
 * 7 dias e páginas mais vistas. Funções PURAS, sem banco: o servidor junta as linhas e aqui elas viram a tela.
 *
 * Nenhuma regra nova de prazo: usa as mesmas funções de src/shared/prazos.ts que já alimentam os lembretes e a tela de
 * Contatos. "Vencendo nos próximos 7 dias ou vencido" é exatamente a janela do lembrete (7 dias antes do prazo).
 */

export const NEW_LEADS_LIMIT = 5;
export const TOP_PAGES_LIMIT = 5;
export const DEADLINE_WINDOW_DAYS = 7;

export type SummaryLead = {
  id: number;
  name: string;
  status: LeadStatus;
  createdAt: number;
  telegramCopyDeletedAt: number | null;
  dataRequestAt: number | null;
  /** false = não autorizou: não existe cópia no Telegram para apagar. */
  telegramConsent?: boolean | null;
};

export type PageviewStats = {
  since: string;
  total: number;
  byDay: Array<{ day: string; views: number }>;
  byPath: Array<{ path: string; views: number }>;
};

export type DeadlineKind = "copy" | "data_request";
export type ResumoDeadline = { kind: DeadlineKind; leadId: number; name: string; deadline: number; overdue: boolean };
export type Resumo = {
  generatedAt: number;
  newLeads: { count: number; items: Array<{ id: number; name: string; createdAt: number }> };
  deadlines: ResumoDeadline[];
  visits: { since: string; total: number; byDay: Array<{ day: string; views: number }>; topPages: Array<{ path: string; views: number }> };
};

/**
 * Contatos ainda "Novo" (o status que o formulário grava: ninguém abriu/tratou) e os prazos que vencem até 7 dias à
 * frente, mais os já vencidos. A cópia no Telegram só conta enquanto não foi marcada como apagada; o pedido de dados só
 * conta quando foi marcado e ainda não foi encerrado (Respondido ou Arquivado).
 */
export function summarizeLeads(leads: SummaryLead[], now: number): Pick<Resumo, "newLeads" | "deadlines"> {
  const ordered = [...leads].sort((a, b) => b.createdAt - a.createdAt || b.id - a.id);
  const fresh = ordered.filter(lead => lead.status === "new");
  const horizon = now + DEADLINE_WINDOW_DAYS * DAY_MS;
  const deadlines: ResumoDeadline[] = [];
  for (const lead of leads) {
    if (lead.telegramConsent !== false && lead.telegramCopyDeletedAt === null) {
      const deadline = copyDeadline(lead.createdAt);
      if (deadline <= horizon) deadlines.push({ kind: "copy", leadId: lead.id, name: lead.name, deadline, overdue: deadline < now });
    }
    const requestOpen = lead.dataRequestAt !== null && lead.status !== "answered" && lead.status !== "archived";
    if (requestOpen) {
      const deadline = dataRequestDeadline(lead.createdAt);
      if (deadline <= horizon) deadlines.push({ kind: "data_request", leadId: lead.id, name: lead.name, deadline, overdue: deadline < now });
    }
  }
  deadlines.sort((a, b) => a.deadline - b.deadline || a.leadId - b.leadId || a.kind.localeCompare(b.kind));
  return {
    newLeads: { count: fresh.length, items: fresh.slice(0, NEW_LEADS_LIMIT).map(lead => ({ id: lead.id, name: lead.name, createdAt: lead.createdAt })) },
    deadlines,
  };
}

/** Série dos últimos `days` dias (incluindo hoje), em ordem crescente, com 0 nos dias sem contagem. */
export function fillWeek(byDay: Array<{ day: string; views: number }>, now: number, days = 7): Array<{ day: string; views: number }> {
  const views = new Map(byDay.map(row => [row.day, Number(row.views)]));
  const series: Array<{ day: string; views: number }> = [];
  for (let offset = days - 1; offset >= 0; offset--) {
    const day = dayKeyBR(now - offset * DAY_MS);
    series.push({ day, views: views.get(day) ?? 0 });
  }
  return series;
}

/** Top N páginas por visualizações; empate resolvido pelo caminho (resultado estável). */
export function topPages(byPath: Array<{ path: string; views: number }>, limit = TOP_PAGES_LIMIT): Array<{ path: string; views: number }> {
  return [...byPath]
    .sort((a, b) => b.views - a.views || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
    .slice(0, limit)
    .map(row => ({ path: row.path, views: row.views }));
}

export function buildResumo(input: { now: number; leads: SummaryLead[]; pageviews: PageviewStats }): Resumo {
  const { now, leads, pageviews } = input;
  return {
    generatedAt: now,
    ...summarizeLeads(leads, now),
    visits: {
      since: pageviews.since,
      total: pageviews.total,
      byDay: fillWeek(pageviews.byDay, now),
      topPages: topPages(pageviews.byPath),
    },
  };
}
