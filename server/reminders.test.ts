import { summarizeLeads } from "./resumo.js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildCopyReminder, buildExpiryNotice, buildRequestReminder, noticeBeforePurge, runReminders } from "./reminders.js";
import { LEAD_RETENTION_MS } from "./repo.js";
import type { Notifier } from "./telegram.js";
import { startTestApp, type TestApp } from "./testUtil.js";
import { copyDeadline, DAY_MS, dataRequestDeadline, formatDayBR, RETENTION_DAYS, reminderStart } from "../src/shared/prazos.js";

/** Lembretes dos compromissos da Política: cópia no Telegram em 12 meses e pedido de dados em 15 dias, aviso 1 semana antes. */
let t: TestApp;
const PANEL = "https://painel.site-de-teste.invalid/admin/contatos"; // domínio diferente do e-mail fictício, para a checagem de privacidade ser justa
const PERSON = { name: "Maria da Silva Teste", email: "maria.teste@exemplo.test", whatsapp: "85 99999-0000", message: "Quero ver todos os meus dados guardados no site." };
let seq = 0;
const lead = (at: number, extra: Partial<typeof PERSON> = {}) => {
  seq += 1;
  const created = t.repo.createLead({ ...PERSON, email: `pessoa${seq}@exemplo.test`, message: `Mensagem de teste numero ${seq} para o prazo.`, ...extra }, at);
  if (!created.created) throw new Error("contato não criado");
  return created.lead;
};
const calls: string[] = [];
const okNotify: Notifier = async text => (calls.push(text), { sent: true });
const failNotify: Notifier = async () => ({ sent: false, reason: "network" });
const T0 = 1_800_000_000_000;

beforeAll(async () => { t = await startTestApp(); });
afterAll(async () => { await t.close(); });
beforeEach(() => { t.db.exec("DELETE FROM site_leads"); calls.length = 0; t.clock.t = T0; });

describe("prazos compartilhados", () => {
  it("12 meses são 365 dias e batem com o expurgo do servidor; o dia sai no fuso de Fortaleza", () => {
    expect(RETENTION_DAYS * DAY_MS).toBe(LEAD_RETENTION_MS);
    expect(copyDeadline(T0)).toBe(T0 + LEAD_RETENTION_MS);
    expect(reminderStart(copyDeadline(T0))).toBe(T0 + LEAD_RETENTION_MS - 7 * DAY_MS);
    expect(dataRequestDeadline(T0)).toBe(T0 + 15 * DAY_MS);
    expect(formatDayBR(Date.UTC(2030, 0, 1, 2, 0, 0))).toBe("31/12/2029"); // 02:00 UTC ainda é o dia anterior em Fortaleza
    expect(formatDayBR(Date.UTC(2030, 0, 1, 3, 0, 0))).toBe("01/01/2030");
  });
});

describe("cópia no Telegram: lembrete 7 dias antes dos 12 meses", () => {
  it("não avisa 1 ms antes da semana final, avisa no instante certo, uma vez só", async () => {
    const l = lead(T0);
    const start = reminderStart(copyDeadline(T0));
    expect(await runReminders(t.repo, okNotify, PANEL, start - 1)).toEqual({ copy: 0, request: 0 });
    expect(calls).toHaveLength(0);
    expect(await runReminders(t.repo, okNotify, PANEL, start)).toEqual({ copy: 1, request: 0 });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain(`Contato #${l.id}`);
    expect(calls[0]).toContain(formatDayBR(T0));
    expect(calls[0]).toContain(formatDayBR(copyDeadline(T0)));
    expect(calls[0]).toContain(PANEL);
    expect(await runReminders(t.repo, okNotify, PANEL, start + DAY_MS)).toEqual({ copy: 0, request: 0 }); // já enviado
    expect(calls).toHaveLength(1);
  });

  it("falha do Telegram não marca como enviado: a próxima rodada tenta de novo", async () => {
    const l = lead(T0);
    const start = reminderStart(copyDeadline(T0));
    expect(await runReminders(t.repo, failNotify, PANEL, start)).toEqual({ copy: 0, request: 0 });
    expect(t.repo.getLead(l.id)!.reminderCopySentAt).toBeNull();
    expect(await runReminders(t.repo, okNotify, PANEL, start + 3_600_000)).toEqual({ copy: 1, request: 0 });
    expect(t.repo.getLead(l.id)!.reminderCopySentAt).toBe(start + 3_600_000);
  });

  it("cópia já marcada como apagada não gera lembrete (e marcar de novo não muda a primeira data)", async () => {
    const l = lead(T0);
    t.repo.markCopyDeleted(l.id, T0 + 10 * DAY_MS);
    t.repo.markCopyDeleted(l.id, T0 + 20 * DAY_MS);
    expect(t.repo.getLead(l.id)!.telegramCopyDeletedAt).toBe(T0 + 10 * DAY_MS);
    expect(await runReminders(t.repo, okNotify, PANEL, reminderStart(copyDeadline(T0)) + DAY_MS)).toEqual({ copy: 0, request: 0 });
    expect(calls).toHaveLength(0);
  });

  it("vários contatos vencidos viram UMA mensagem só", async () => {
    const a = lead(T0), b = lead(T0 + DAY_MS), c = lead(T0 + 2 * DAY_MS);
    const out = await runReminders(t.repo, okNotify, PANEL, reminderStart(copyDeadline(T0 + 2 * DAY_MS)));
    expect(out.copy).toBe(3);
    expect(calls).toHaveLength(1);
    for (const x of [a, b, c]) expect(calls[0]).toContain(`Contato #${x.id}`);
  });

  it("contato que já passou dos 12 meses não entra no lembrete (sai no expurgo)", async () => {
    lead(T0);
    expect(t.repo.dueCopyReminders(copyDeadline(T0) + 1)).toHaveLength(0);
  });
});

describe("contato sem autorização para o Telegram", () => {
  it("não gera lembrete nem aviso de apagar cópia (ela não existe); o autorizado e o antigo continuam gerando", async () => {
    const make = (n: string, telegramConsent?: boolean) => {
      const made = t.repo.createLead({ ...PERSON, email: `${n}@exemplo.test`, telegramConsent }, T0);
      if (!made.created) throw new Error("contato não criado");
      return made.lead.id;
    };
    const refused = make("recusou", false), accepted = make("aceitou", true), legacy = make("antigo");
    expect(t.repo.getLead(legacy)!.telegramConsent).toBeNull();
    const due = t.repo.dueCopyReminders(copyDeadline(T0) - DAY_MS).map(l => l.id);
    expect(due).toEqual(expect.arrayContaining([accepted, legacy]));
    expect(due).not.toContain(refused);
    const pending = t.repo.expiringLeads(copyDeadline(T0) + 1).filter(l => !l.copyDeleted).map(l => l.id);
    expect(pending).toEqual(expect.arrayContaining([accepted, legacy]));
    expect(pending).not.toContain(refused);
    const kinds = summarizeLeads(t.repo.listLeadsForSummary(), copyDeadline(T0) - DAY_MS).deadlines.map(d => d.leadId);
    expect(kinds).toContain(accepted);
    expect(kinds).not.toContain(refused);
  });
});

describe("aviso antes do expurgo (o último recurso, porque depois o site não lembra mais)", () => {
  it("avisa só dos contatos cuja cópia ainda não foi marcada como apagada, e o expurgo apaga os dois", async () => {
    const pending = lead(T0), done = lead(T0);
    t.repo.markCopyDeleted(done.id, T0 + DAY_MS);
    const at = copyDeadline(T0) + 1;
    expect(await noticeBeforePurge(t.repo, okNotify, at)).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain(`Contato #${pending.id}`);
    expect(calls[0]).not.toContain(`Contato #${done.id}`);
    expect(t.repo.purgeExpiredLeads(at)).toBe(2); // o expurgo nunca espera pelo aviso nem pela marcação
  });

  it("se o Telegram falhar, o aviso não sai, mas o expurgo continua (a Política promete apagar aos 12 meses)", async () => {
    lead(T0);
    const at = copyDeadline(T0) + 1;
    expect(await noticeBeforePurge(t.repo, failNotify, at)).toBe(0);
    expect(t.repo.purgeExpiredLeads(at)).toBe(1);
  });

  it("sem contato vencido, não manda nada", async () => {
    lead(T0);
    expect(await noticeBeforePurge(t.repo, okNotify, T0 + DAY_MS)).toBe(0);
    expect(calls).toHaveLength(0);
  });
});

describe("pedido de dados: resposta em 15 dias, aviso no dia 8", () => {
  it("só avisa se o contato foi marcado como pedido de dados", async () => {
    lead(T0);
    expect(await runReminders(t.repo, okNotify, PANEL, T0 + 20 * DAY_MS)).toEqual({ copy: 0, request: 0 });
  });

  it("marcado: não avisa 1 ms antes do dia 8, avisa no dia 8, uma vez só", async () => {
    const l = lead(T0);
    t.repo.setDataRequest(l.id, true, T0 + 1000);
    expect(await runReminders(t.repo, okNotify, PANEL, T0 + 8 * DAY_MS - 1)).toEqual({ copy: 0, request: 0 });
    expect(await runReminders(t.repo, okNotify, PANEL, T0 + 8 * DAY_MS)).toEqual({ copy: 0, request: 1 });
    expect(calls[0]).toContain(`Contato #${l.id}`);
    expect(calls[0]).toContain(`responder até ${formatDayBR(dataRequestDeadline(T0))}`);
    expect(await runReminders(t.repo, okNotify, PANEL, T0 + 9 * DAY_MS)).toEqual({ copy: 0, request: 0 });
  });

  it("marcado depois do dia 8: o aviso sai na próxima rodada; passado dos 15 dias diz PRAZO VENCIDO", async () => {
    const l = lead(T0);
    t.repo.setDataRequest(l.id, true, T0 + 12 * DAY_MS);
    expect(await runReminders(t.repo, okNotify, PANEL, T0 + 12 * DAY_MS)).toEqual({ copy: 0, request: 1 });
    expect(calls[0]).toContain("responder até");
    const late = lead(T0);
    t.repo.setDataRequest(late.id, true, T0 + 16 * DAY_MS);
    await runReminders(t.repo, okNotify, PANEL, T0 + 16 * DAY_MS);
    expect(calls[1]).toContain("PRAZO VENCIDO");
  });

  it("respondido ou arquivado conta como respondido: não avisa", async () => {
    const a = lead(T0), b = lead(T0);
    t.repo.setDataRequest(a.id, true, T0);
    t.repo.setDataRequest(b.id, true, T0);
    t.repo.setLeadStatus(a.id, "answered");
    t.repo.setLeadStatus(b.id, "archived");
    expect(await runReminders(t.repo, okNotify, PANEL, T0 + 10 * DAY_MS)).toEqual({ copy: 0, request: 0 });
  });

  it("desmarcar (foi engano) zera o aviso; marcar de novo volta a valer", async () => {
    const l = lead(T0);
    t.repo.setDataRequest(l.id, true, T0);
    await runReminders(t.repo, okNotify, PANEL, T0 + 8 * DAY_MS);
    t.repo.setDataRequest(l.id, false);
    expect(t.repo.getLead(l.id)!.dataRequestAt).toBeNull();
    expect(t.repo.getLead(l.id)!.reminderRequestSentAt).toBeNull();
    t.repo.setDataRequest(l.id, true, T0 + 9 * DAY_MS);
    expect(await runReminders(t.repo, okNotify, PANEL, T0 + 9 * DAY_MS)).toEqual({ copy: 0, request: 1 });
  });

  it("falha do Telegram deixa o aviso pendente", async () => {
    const l = lead(T0);
    t.repo.setDataRequest(l.id, true, T0);
    expect(await runReminders(t.repo, failNotify, PANEL, T0 + 8 * DAY_MS)).toEqual({ copy: 0, request: 0 });
    expect(await runReminders(t.repo, okNotify, PANEL, T0 + 8 * DAY_MS + 1)).toEqual({ copy: 0, request: 1 });
  });
});

describe("privacidade dos avisos", () => {
  it("nenhuma mensagem leva nome, e-mail, WhatsApp ou texto do contato", () => {
    const sample = [{ id: 7, createdAt: T0 }];
    const texts = [buildCopyReminder(sample, PANEL), buildRequestReminder(sample, PANEL, T0 + 9 * DAY_MS), buildRequestReminder(sample, PANEL, T0 + 30 * DAY_MS), buildExpiryNotice(sample)];
    for (const text of texts) {
      for (const secret of [PERSON.name, "Maria", PERSON.email, "exemplo.test", PERSON.whatsapp, "99999", PERSON.message]) expect(text, secret).not.toContain(secret);
      expect(text).toContain("Contato #7");
      expect(text.replace(/<\/?b>/g, "")).not.toMatch(/[<>&]/); // o Telegram é HTML: sem a tag <b> dos títulos, não pode sobrar < > nem &
    }
  });

  it("os lembretes enviados de verdade também não vazam dado pessoal", async () => {
    const l = lead(T0, PERSON);
    t.repo.setDataRequest(l.id, true, T0);
    await runReminders(t.repo, okNotify, PANEL, T0 + 8 * DAY_MS);
    await runReminders(t.repo, okNotify, PANEL, reminderStart(copyDeadline(T0)));
    expect(calls.length).toBeGreaterThanOrEqual(2);
    for (const text of calls) for (const secret of [PERSON.name, PERSON.email, PERSON.whatsapp, PERSON.message]) expect(text).not.toContain(secret);
  });
});

describe("painel: rotas dos compromissos", () => {
  const call = (path: string, init: RequestInit & { headers?: Record<string, string> } = {}) => fetch(`${t.base}/marca/api/admin${path}`, { method: "POST", body: "{}", ...init });

  it("exigem sessão", async () => {
    const l = lead(T0);
    expect((await call(`/leads/${l.id}/copy-deleted`)).status).toBe(401);
    expect((await call(`/leads/${l.id}/data-request`, { body: JSON.stringify({ on: true }) })).status).toBe(401);
  });

  it("marcam a cópia como apagada e o pedido de dados, com 404 e 400 nos erros, e auditoria sem dado pessoal", async () => {
    const H = t.adminHeaders();
    const l = lead(T0);
    expect((await call(`/leads/${l.id}/copy-deleted`, { headers: H })).status).toBe(200);
    expect(t.repo.getLead(l.id)!.telegramCopyDeletedAt).not.toBeNull();
    expect((await call(`/leads/${l.id}/data-request`, { headers: H, body: JSON.stringify({ on: true }) })).status).toBe(200);
    expect(t.repo.getLead(l.id)!.dataRequestAt).not.toBeNull();
    expect((await call(`/leads/${l.id}/data-request`, { headers: H, body: JSON.stringify({ on: false }) })).status).toBe(200);
    expect(t.repo.getLead(l.id)!.dataRequestAt).toBeNull();
    expect((await call(`/leads/${l.id}/data-request`, { headers: H, body: JSON.stringify({ on: "sim" }) })).status).toBe(400);
    expect((await call(`/leads/${l.id}/data-request`, { headers: H, body: "{}" })).status).toBe(400);
    expect((await call("/leads/999999/copy-deleted", { headers: H })).status).toBe(404);
    expect((await call("/leads/abc/copy-deleted", { headers: H })).status).toBe(400);
    const audit = t.db.prepare("SELECT action, before_json, after_json FROM audit_log WHERE action LIKE 'site_lead.%'").all() as Array<{ action: string; before_json: string | null; after_json: string | null }>;
    expect(audit.map(a => a.action)).toEqual(expect.arrayContaining(["site_lead.copy_deleted", "site_lead.data_request_marked", "site_lead.data_request_cleared"]));
    expect(JSON.stringify(audit)).not.toContain(PERSON.email);
    expect(JSON.stringify(audit)).not.toContain("pessoa");
  });

  it("a lista do painel traz os campos novos", async () => {
    const H = t.adminHeaders();
    const l = lead(T0);
    t.repo.markCopyDeleted(l.id, T0 + 5);
    const res = await fetch(`${t.base}/marca/api/admin/leads`, { headers: H });
    const body = (await res.json()) as { leads: Array<{ id: number; telegramCopyDeletedAt: number | null; dataRequestAt: number | null }> };
    const found = body.leads.find(x => x.id === l.id)!;
    expect(found.telegramCopyDeletedAt).toBe(T0 + 5);
    expect(found.dataRequestAt).toBeNull();
  });
});
