import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startTestApp, type TestApp } from "./testUtil.js";

/** Contagem de visualizações: só agregado (dia, página, contador), sem dado pessoal, sem cookie, só páginas reais. */
const BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";
const DAY = 24 * 60 * 60 * 1000;
let t: TestApp;
beforeAll(async () => {
  t = await startTestApp();
  t.repo.seedProjects();
  t.repo.createProject({ slug: "rascunho", kind: "project", name: "Rascunho", tagline: "t", summary: "s", stage: "experimental", status: "draft", featured: false, externalUrl: null, repoUrl: null, technologies: [] });
});
afterAll(async () => { await t.close(); });

const hit = (path: unknown, headers: Record<string, string> = { "User-Agent": BROWSER }) =>
  fetch(`${t.base}/marca/api/hit`, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify({ path }) });
const rows = () => t.db.prepare("SELECT day, path, views FROM site_pageviews ORDER BY path").all() as Array<{ day: string; path: string; views: number }>;
const viewsOf = (path: string) => rows().filter(r => r.path === path).reduce((sum, r) => sum + r.views, 0);

describe("o que conta", () => {
  it("conta página fixa e item publicado; soma por dia e página; responde 204 sem cookie", async () => {
    const res = await hit("/sistemas");
    expect(res.status).toBe(204);
    expect(res.headers.get("set-cookie")).toBeNull();
    await hit("/sistemas");
    await hit("/");
    await hit("/sistemas/comandiva/?utm=x#topo"); // query, hash e barra final são tirados
    expect(viewsOf("/sistemas")).toBe(2);
    expect(viewsOf("/")).toBe(1);
    expect(viewsOf("/sistemas/comandiva")).toBe(1);
  });

  it("ignora caminho inventado, rascunho, página que não existe, painel e corpo inválido (sem gravar nem dar erro)", async () => {
    const before = JSON.stringify(rows());
    for (const path of ["/inventado", "/projetos/rascunho", "/sistemas/nao-existe", "/admin", "/api/projects", "sem-barra", "/" + "a".repeat(200), 123, null, ["/"]]) {
      expect((await hit(path)).status, String(path)).toBe(204);
    }
    const noBody = await fetch(`${t.base}/marca/api/hit`, { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": BROWSER }, body: "{}" });
    expect(noBody.status).toBe(204);
    expect(JSON.stringify(rows())).toBe(before);
  });

  it("ignora robôs e ferramentas conhecidas", async () => {
    const before = viewsOf("/faq");
    for (const ua of ["Googlebot/2.1", "Mozilla/5.0 (compatible; bingbot/2.0)", "curl/8.0", "python-requests/2.31", "HeadlessChrome/120", "Lighthouse", "UptimeRobot/2.0", ""]) {
      expect((await hit("/faq", { "User-Agent": ua })).status, ua).toBe(204);
    }
    expect(viewsOf("/faq")).toBe(before);
    await hit("/faq");
    expect(viewsOf("/faq")).toBe(before + 1);
  });
});

describe("privacidade (a promessa da Política)", () => {
  it("a tabela só tem dia, página e contador, e nada de IP ou navegador aparece nos dados", async () => {
    const columns = (t.db.prepare("PRAGMA table_info(site_pageviews)").all() as Array<{ name: string }>).map(c => c.name).sort();
    expect(columns).toEqual(["day", "path", "views"]);
    const dump = JSON.stringify(rows());
    expect(dump).not.toContain("127.0.0.1");
    expect(dump).not.toContain("Mozilla");
    expect(dump).not.toContain("Chrome");
  });

  it("o dia é o de Fortaleza (UTC-3): 02:00 UTC ainda é o dia anterior", () => {
    t.clock.t = Date.UTC(2030, 0, 1, 2, 0, 0);
    t.repo.recordPageview("/contato");
    expect(rows().some(r => r.path === "/contato" && r.day === "2029-12-31")).toBe(true);
    t.clock.t = Date.UTC(2030, 0, 1, 3, 0, 0);
    t.repo.recordPageview("/contato");
    expect(rows().some(r => r.path === "/contato" && r.day === "2030-01-01")).toBe(true);
  });
});

describe("painel: estatísticas", () => {
  it("exige sessão, recusa período inválido e soma por dia e página", async () => {
    const anon = await fetch(`${t.base}/marca/api/admin/stats`);
    expect(anon.status).toBe(401);
    t.clock.t = Date.UTC(2030, 0, 2, 15, 0, 0);
    const H = t.adminHeaders(); // sessão criada DEPOIS de mexer no relógio (senão ela já nasce vencida)
    for (const days of ["0", "5", "abc", "99999"]) expect((await fetch(`${t.base}/marca/api/admin/stats?days=${days}`, { headers: H })).status, days).toBe(400);
    t.repo.recordPageview("/privacidade");
    const res = await fetch(`${t.base}/marca/api/admin/stats?days=7`, { headers: H });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { total: number; byDay: Array<{ day: string; views: number }>; byPath: Array<{ path: string; views: number }> };
    expect(body.total).toBe(3); // /contato 2029-12-31 (1), /contato 2030-01-01 (1), /privacidade 2030-01-02 (1)
    expect(body.byDay.map(d => d.day)).toEqual(["2029-12-31", "2030-01-01", "2030-01-02"]);
    expect(body.byPath.find(p => p.path === "/contato")?.views).toBe(2);
    expect(Object.keys(body).sort()).toEqual(["byDay", "byPath", "since", "total"]); // nada além de agregado
  });

  it("apaga contagens com mais de 24 meses e mantém as recentes", () => {
    t.clock.t = Date.UTC(2030, 0, 2, 15, 0, 0) + 731 * DAY;
    const removed = t.repo.purgeOldPageviews();
    expect(removed).toBeGreaterThan(0);
    expect(rows().length).toBe(0);
    t.repo.recordPageview("/faq");
    expect(t.repo.purgeOldPageviews()).toBe(0);
    expect(rows().length).toBe(1);
  });
});

describe("abuso", () => {
  it("o 61º aviso do mesmo IP em 1 minuto não conta (e continua dando 204)", async () => {
    t.clock.t += 10 * 60 * 1000; // janela nova do limitador
    const before = viewsOf("/projetos");
    let last = 0;
    for (let i = 0; i < 70; i++) last = (await hit("/projetos")).status;
    expect(last).toBe(204);
    expect(viewsOf("/projetos") - before).toBe(60);
  });
});
