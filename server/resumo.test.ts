import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startTestApp, type TestApp } from "./testUtil.js";
import { buildResumo, fillWeek, summarizeLeads, topPages, type Resumo, type SummaryLead } from "./resumo.js";
import { DAY_MS, dayKeyBR, formatDayBR } from "../src/shared/prazos.js";

/** Resumo do painel: contatos novos, prazos da semana, visitas dos últimos 7 dias e ranking de páginas. */
const NOW = Date.UTC(2030, 5, 15, 15, 0, 0); // 2030-06-15 12:00 em Fortaleza
let t: TestApp;
beforeAll(async () => {
  t = await startTestApp();
  t.clock.t = NOW;
});
afterAll(async () => { await t.close(); });

const lead = (id: number, createdAt: number, overrides: Partial<SummaryLead> = {}): SummaryLead => ({
  id, name: `Contato ${id}`, status: "new", createdAt, telegramCopyDeletedAt: null, dataRequestAt: null, ...overrides,
});

describe("contatos novos", () => {
  it("conta só o status Novo e mostra os mais recentes, em lista curta", () => {
    const leads = Array.from({ length: 7 }, (_, index) => lead(index + 1, NOW + index, { status: index < 5 ? "new" : "in_progress" }));
    const result = summarizeLeads(leads, NOW);
    expect(result.newLeads.count).toBe(5);
    expect(result.newLeads.items.map(item => item.id)).toEqual([5, 4, 3, 2, 1]); // mais recente primeiro
  });
});

describe("prazos da semana", () => {
  it("cópia no Telegram: pega de 0 a 7 dias, marca vencido e ignora já apagada ou fora da janela", () => {
    const leads = [
      lead(1, NOW - (365 - 5) * DAY_MS), // vence em 5 dias
      lead(2, NOW - (365 + 3) * DAY_MS), // vencido há 3 dias
      lead(3, NOW - (365 - 8) * DAY_MS), // vence em 8 dias: fora
      lead(4, NOW - 300 * DAY_MS, { telegramCopyDeletedAt: NOW - DAY_MS }), // já apagada
      lead(5, NOW - (365 - 7) * DAY_MS), // exatamente no limite dos 7 dias
    ];
    const deadlines = summarizeLeads(leads, NOW).deadlines;
    expect(deadlines.map(item => [item.leadId, item.overdue])).toEqual([[2, true], [1, false], [5, false]]);
    expect(new Set(deadlines.map(item => item.kind))).toEqual(new Set(["copy"]));
  });

  it("pedido de dados: só quando marcado e em aberto; vencido quando passou dos 15 dias", () => {
    const leads = [
      lead(1, NOW - 12 * DAY_MS, { status: "in_progress", dataRequestAt: NOW - 10 * DAY_MS }), // vence em 3 dias
      lead(2, NOW - 20 * DAY_MS, { dataRequestAt: NOW - 18 * DAY_MS }), // vencido há 5 dias
      lead(3, NOW - 5 * DAY_MS, { status: "answered", dataRequestAt: NOW - 4 * DAY_MS }), // encerrado
      lead(4, NOW - 5 * DAY_MS), // não é pedido de dados
      lead(5, NOW - 5 * DAY_MS, { status: "archived", dataRequestAt: NOW - 4 * DAY_MS }), // encerrado
    ];
    const deadlines = summarizeLeads(leads, NOW).deadlines;
    expect(deadlines.map(item => [item.leadId, item.overdue])).toEqual([[2, true], [1, false]]);
    expect(new Set(deadlines.map(item => item.kind))).toEqual(new Set(["data_request"]));
    expect(formatDayBR(deadlines[0]!.deadline)).toBe(formatDayBR(NOW - 5 * DAY_MS));
  });
});

describe("visitas", () => {
  it("preenche os 7 dias em ordem, com zero onde não houve contagem, e ignora dia antigo", () => {
    const byDay = [
      { day: dayKeyBR(NOW - 2 * DAY_MS), views: 5 },
      { day: dayKeyBR(NOW), views: 3 },
      { day: dayKeyBR(NOW - 30 * DAY_MS), views: 99 },
    ];
    const week = fillWeek(byDay, NOW);
    expect(week.map(row => row.day)).toEqual([6, 5, 4, 3, 2, 1, 0].map(days => dayKeyBR(NOW - days * DAY_MS)));
    expect(week[6]).toEqual({ day: dayKeyBR(NOW), views: 3 });
    expect(week[4]).toEqual({ day: dayKeyBR(NOW - 2 * DAY_MS), views: 5 });
    expect(week.filter(row => row.views === 0)).toHaveLength(5);
    expect(week.some(row => row.views === 99)).toBe(false);
  });

  it("ranking das páginas: maior primeiro, desempate estável e corte no limite", () => {
    const pages = [
      { path: "/", views: 9 }, { path: "/faq", views: 2 }, { path: "/a", views: 2 }, { path: "/b", views: 1 },
      { path: "/c", views: 1 }, { path: "/d", views: 0 }, { path: "/e", views: 10 },
    ];
    expect(topPages(pages, 5)).toEqual([
      { path: "/e", views: 10 }, { path: "/", views: 9 }, { path: "/a", views: 2 }, { path: "/faq", views: 2 }, { path: "/b", views: 1 },
    ]);
    expect(topPages(pages, 7)).toHaveLength(7);
  });
});

describe("painel: GET /resumo", () => {
  it("sem sessão, bloqueia igual às outras rotas do painel", async () => {
    const res = await fetch(`${t.base}/marca/api/admin/resumo`);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Faça login." });
    expect((await fetch(`${t.base}/marca/api/admin/stats`)).status).toBe(401);
  });

  it("com sessão: contatos novos, prazo da cópia e visitas dos últimos 7 dias", async () => {
    t.clock.t = NOW;
    const fresh = t.repo.createLead({ name: "Pessoa sintética", email: "pessoa@exemplo.test", message: "Mensagem secreta do teste." }, NOW - 360 * DAY_MS);
    expect(fresh.created).toBe(true);
    t.repo.createLead({ name: "Já lido", email: "lido@exemplo.test", message: "Outra mensagem de teste." }, NOW - 10 * DAY_MS);
    t.repo.setLeadStatus(t.repo.listLeads({ limit: 50 }).find(current => current.name === "Já lido")!.id, "in_progress");
    for (let index = 0; index < 4; index++) t.repo.recordPageview("/contato");
    t.repo.recordPageview("/");
    t.repo.recordPageview("/");

    const res = await fetch(`${t.base}/marca/api/admin/resumo`, { headers: t.adminHeaders() });
    expect(res.status).toBe(200);
    const body = (await res.json()) as Resumo;
    expect(Object.keys(body).sort()).toEqual(["deadlines", "generatedAt", "newLeads", "visits"]);
    expect(body.newLeads.count).toBe(1);
    const novo = body.newLeads.items[0]!;
    expect(novo.name).toBe("Pessoa sintética");
    const copy = body.deadlines.filter(item => item.kind === "copy");
    expect(copy.map(item => item.leadId)).toEqual([novo.id]);
    expect(copy[0]!.overdue).toBe(false);
    expect(formatDayBR(copy[0]!.deadline)).toBe(formatDayBR(NOW + 5 * DAY_MS));
    expect(body.visits.total).toBe(6);
    expect(body.visits.byDay).toHaveLength(7);
    expect(body.visits.byDay[6]).toEqual({ day: dayKeyBR(NOW), views: 6 });
    expect(body.visits.topPages).toEqual([{ path: "/contato", views: 4 }, { path: "/", views: 2 }]);
    const dump = JSON.stringify(body);
    expect(dump).not.toContain("pessoa@exemplo.test");
    expect(dump).not.toContain("Mensagem secreta");
    expect(buildResumo({ now: NOW, leads: [], pageviews: { since: "", total: 0, byDay: [], byPath: [] } }).deadlines).toEqual([]);
  });

  it("banco vazio: responde zeros e listas vazias sem quebrar a tela", async () => {
    const empty = await startTestApp();
    try {
      const res = await fetch(`${empty.base}/marca/api/admin/resumo`, { headers: empty.adminHeaders() });
      expect(res.status).toBe(200);
      const body = (await res.json()) as Resumo;
      expect(body.newLeads).toEqual({ count: 0, items: [] });
      expect(body.deadlines).toEqual([]);
      expect(body.visits.total).toBe(0);
      expect(body.visits.byDay).toHaveLength(7);
      expect(body.visits.byDay.every(row => row.views === 0)).toBe(true);
      expect(body.visits.topPages).toEqual([]);
    } finally {
      await empty.close();
    }
  });
});
