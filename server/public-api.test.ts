import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { LEAD_DUPLICATE_WINDOW_MS, LEAD_RETENTION_MS } from "./repo.js";
import { SITE_PROJECTS_SEED } from "./seedData.js";
import { buildNewLeadMessage } from "./telegram.js";
import { startTestApp, type TestApp } from "./testUtil.js";

/** API pública do site: projetos publicados e formulário de contato (isca, limite, duplicata, Telegram, retenção). */
let t: TestApp;
beforeAll(async () => { t = await startTestApp(); });
afterAll(async () => { await t.close(); });

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(`${t.base}/marca/api${path}`, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
const valid = { name: "Ana Souza", email: "Ana@Exemplo.com", message: "Quero um sistema de gestão para a minha loja." };

describe("GET /marca/api/projects", () => {
  it("devolve só publicados, na lista branca de campos, com o seed na primeira subida", async () => {
    expect(t.repo.seedProjects()).toBe(SITE_PROJECTS_SEED.length);
    t.repo.createProject({ slug: "rascunho-x", kind: "project", name: "R", tagline: "t", summary: "s", stage: "experimental", status: "draft", featured: true, externalUrl: null, repoUrl: null, technologies: [] });
    const res = await fetch(`${t.base}/marca/api/projects`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const { projects } = (await res.json()) as { projects: Array<Record<string, unknown>> };
    expect(projects.map(p => p.slug)).toEqual(["comandiva", "agropulso", "dashboard-universal", "tecnocel", "solarclub", "financeiro"]);
    for (const project of projects) expect(Object.keys(project).sort()).toEqual(["externalUrl", "featured", "images", "kind", "name", "repoUrl", "slug", "stage", "summary", "tagline", "technologies"].sort());
    expect(JSON.stringify(projects)).not.toContain("rascunho-x");
  });

  it("o seed não faz nada se a tabela já tem qualquer linha (não recria o que o dono excluiu)", () => {
    for (const project of t.repo.listAllProjects()) t.repo.deleteProject(project.id);
    t.repo.createProject({ slug: "so-este", kind: "system", name: "Só este", tagline: "t", summary: "s", stage: "finalizado", status: "published", featured: false, externalUrl: null, repoUrl: null, technologies: [] });
    expect(t.repo.seedProjects()).toBe(0);
    expect(t.repo.listAllProjects().map(p => p.slug)).toEqual(["so-este"]);
  });
});

describe("POST /marca/api/contact", () => {
  beforeEach(() => { t.sent.length = 0; t.clock.t += 31 * 60 * 1000; });

  it("com autorização: grava (e-mail em minúsculas) e manda a cópia ao Telegram com o texto escapado", async () => {
    const res = await post("/contact", { ...valid, telegramConsent: true, whatsapp: "(88) 99999-0000", message: 'Oi <b>teste</b> & <a href="http://mal.example">clique</a>, preciso de ajuda.' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const [lead] = t.repo.listLeads({ limit: 1 });
    expect(lead).toMatchObject({ name: "Ana Souza", email: "ana@exemplo.com", whatsapp: "(88) 99999-0000", status: "new", telegramConsent: true });
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(t.sent).toHaveLength(1);
    expect(t.sent[0]).not.toMatch(/<a |<b>teste/);
    expect(t.sent[0]).toContain("&lt;b&gt;teste&lt;/b&gt;");
    expect(t.sent[0]).toContain("Contato #");
  });

  it.each([["desmarcada", { telegramConsent: false }], ["ausente", {}]])("autorização %s: grava o contato, mas nenhum dado pessoal vai ao Telegram", async (caso, extra) => {
    const res = await post("/contact", { ...valid, email: `${caso}@privado.com`, whatsapp: "(88) 97777-1234", message: `Mensagem reservada ${caso}, sem cópia fora do Brasil.`, ...extra });
    expect(res.status).toBe(200);
    const [lead] = t.repo.listLeads({ limit: 1 });
    expect(lead).toMatchObject({ email: `${caso}@privado.com`, telegramConsent: false });
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(t.sent).toHaveLength(1);
    expect(t.sent[0]).toContain(`Contato #${lead!.id}`);
    expect(t.sent[0]).toContain("/admin/contatos");
    for (const secret of ["Ana", "Souza", "privado.com", "97777", "reservada"]) expect(t.sent[0]).not.toContain(secret);
  });

  it("autorização com valor que não é sim/não é recusada", async () => {
    expect((await post("/contact", { ...valid, message: "Tentativa com valor estranho.", telegramConsent: "sim" })).status).toBe(400);
    expect(t.sent).toHaveLength(0);
  });

  it("campo-isca preenchido: responde sucesso, não grava e não avisa", async () => {
    const before = t.repo.listLeads({ limit: 200 }).length;
    const res = await post("/contact", { ...valid, website: "http://spam.example" });
    expect(await res.json()).toEqual({ ok: true });
    expect(t.repo.listLeads({ limit: 200 }).length).toBe(before);
    expect(t.sent).toHaveLength(0);
  });

  it("reenvio idêntico em 10 minutos: sucesso sem gravar nem avisar de novo; depois da janela vale como contato novo", async () => {
    const body = { ...valid, message: "Mensagem exclusiva do teste de duplicidade." };
    await post("/contact", body);
    const count = () => t.repo.listLeads({ limit: 200 }).length;
    const first = count();
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(await (await post("/contact", body)).json()).toEqual({ ok: true });
    expect(count()).toBe(first);
    expect(t.sent).toHaveLength(1);
    t.clock.t += LEAD_DUPLICATE_WINDOW_MS + 1000;
    await post("/contact", body);
    expect(count()).toBe(first + 1);
  });

  it("limite por IP: o 6º envio em 30 minutos recebe 429 e não grava", async () => {
    for (let i = 0; i < 5; i++) expect((await post("/contact", { ...valid, message: `Mensagem número ${i} do teste de limite.` })).status).toBe(200);
    const before = t.repo.listLeads({ limit: 200 }).length;
    const res = await post("/contact", { ...valid, message: "Mensagem extra do teste de limite aqui." });
    expect(res.status).toBe(429);
    expect(t.repo.listLeads({ limit: 200 }).length).toBe(before);
    t.clock.t += 31 * 60 * 1000;
    expect((await post("/contact", { ...valid, message: "Depois da janela, pode enviar de novo." })).status).toBe(200);
  });

  it("recusa entradas inválidas com 400, sem gravar", async () => {
    const before = t.repo.listLeads({ limit: 200 }).length;
    const bad: Array<Record<string, unknown>> = [
      { ...valid, name: "A" }, { ...valid, email: "sem-arroba" }, { ...valid, message: "curta" }, { ...valid, message: "x".repeat(2001) },
      { ...valid, whatsapp: "ligue-me" }, { ...valid, whatsapp: "1".repeat(25) }, { ...valid, website: "x".repeat(201) }, {},
    ];
    for (const body of bad) expect((await post("/contact", body)).status, JSON.stringify(body).slice(0, 50)).toBe(400);
    expect(t.repo.listLeads({ limit: 200 }).length).toBe(before);
  });

  it("falha do Telegram nunca perde o contato nem derruba a resposta", async () => {
    t.setNotify(async () => { throw new Error("telegram fora do ar"); });
    const res = await post("/contact", { ...valid, message: "Este contato precisa ser gravado mesmo sem Telegram." });
    expect(res.status).toBe(200);
    expect(t.repo.listLeads({ limit: 1 })[0]!.message).toContain("mesmo sem Telegram");
    t.setNotify(async text => (t.sent.push(text), { sent: true }));
  });

  it("corpo JSON malformado vira 400 e corpo gigante vira 413", async () => {
    expect((await fetch(`${t.base}/marca/api/contact`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{quebrado" })).status).toBe(400);
    expect((await post("/contact", { ...valid, message: "m".repeat(100_000) })).status).toBe(413);
  });
});

describe("telegram e retenção", () => {
  it("o aviso omite WhatsApp vazio e cabe no limite do Telegram", () => {
    const text = buildNewLeadMessage({ id: 1, name: "Ana", email: "a@a.com", whatsapp: null, message: "m".repeat(2000) });
    expect(text).not.toContain("WhatsApp:");
    expect(text.length).toBeLessThan(4096);
  });

  it("expurgo: apaga só o contato com mais de 12 meses", () => {
    const at = t.clock.t;
    const old = t.repo.createLead({ name: "Antigo", email: "antigo@x.com", message: "Contato muito antigo do teste." }, at - LEAD_RETENTION_MS - 60_000);
    const fresh = t.repo.createLead({ name: "Novo", email: "novo@x.com", message: "Contato recente do teste." }, at - 1000);
    if (!old.created || !fresh.created) throw new Error("preparação");
    expect(t.repo.purgeExpiredLeads(at)).toBeGreaterThanOrEqual(1);
    expect(t.repo.getLead(old.lead.id)).toBeNull();
    expect(t.repo.getLead(fresh.lead.id)).not.toBeNull();
  });
});

describe("rotas desconhecidas e saúde", () => {
  it("/marca/api/qualquer-coisa devolve 404 em JSON, nunca HTML; /healthz e /version respondem", async () => {
    const res = await fetch(`${t.base}/marca/api/nao-existe`);
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("application/json");
    expect((await fetch(`${t.base}/marca/healthz`)).status).toBe(200);
    expect(await (await fetch(`${t.base}/marca/version`)).json()).toEqual({ commit: "unknown" });
  });

  it("toda resposta sai com noindex, nosniff e CSP restrita", async () => {
    const res = await fetch(`${t.base}/marca/healthz`);
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("content-security-policy")).toContain("script-src 'self'");
  });
});
