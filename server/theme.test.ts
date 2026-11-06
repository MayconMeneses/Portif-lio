import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DEFAULT_THEME } from "../src/shared/theme.js";
import { startTestApp, type TestApp } from "./testUtil.js";

/** Tema editável: só cores #rrggbb, contraste WCAG AA decidido pelo servidor, injeção só no site público, revalidação na leitura. */
const INDEX_HTML = `<!doctype html><html lang="pt-BR"><head><title>Padrão</title><meta name="description" content="x" /><link rel="canonical" href="https://mmsystem.tech/marca" /><script type="module" src="/marca/assets/main.js"></script></head><body><div id="root"></div></body></html>`;
const ADMIN_HTML = `<!doctype html><html><head><title>Painel do site</title></head><body></body></html>`;

let t: TestApp;
let H: Record<string, string>;
let dist: string;
beforeAll(async () => {
  dist = fs.mkdtempSync(path.join(os.tmpdir(), "theme-dist-"));
  fs.writeFileSync(path.join(dist, "index.html"), INDEX_HTML);
  fs.writeFileSync(path.join(dist, "admin.html"), ADMIN_HTML);
  t = await startTestApp({ distDir: dist });
  H = t.adminHeaders();
});
afterAll(async () => {
  await t.close();
  fs.rmSync(dist, { recursive: true, force: true });
});

const call = (method: string, body?: unknown, headers = H) => fetch(`${t.base}/marca/api/admin/theme`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
const stored = () => t.db.prepare("SELECT value FROM site_settings WHERE key = 'theme'").get() as { value: string } | undefined;
const GOOD = { ...DEFAULT_THEME, accent: "#ff9f43", accentStrong: "#b45309" };

describe("acesso e proteção", () => {
  it("sem sessão: 401 em ler, salvar e restaurar; o endpoint público de leitura é aberto", async () => {
    for (const method of ["GET", "PUT", "DELETE"]) {
      const res = await fetch(`${t.base}/marca/api/admin/theme`, { method, headers: { "Content-Type": "application/json", Origin: t.base }, body: method === "PUT" ? JSON.stringify(GOOD) : undefined });
      expect(res.status, method).toBe(401);
    }
    expect(((await (await fetch(`${t.base}/marca/api/theme`)).json()) as { theme: unknown }).theme).toEqual(DEFAULT_THEME);
  });

  it("com sessão, mas origem de outro site: 403; texto simples: 415; nada é salvo", async () => {
    expect((await call("PUT", GOOD, { ...H, Origin: "https://evil.example" })).status).toBe(403);
    expect((await call("PUT", GOOD, { ...H, "Content-Type": "text/plain" })).status).toBe(415);
    expect((await call("DELETE", undefined, { ...H, Origin: "https://evil.example" })).status).toBe(403);
    expect(stored()).toBeUndefined();
  });
});

describe("salvar: formato e contraste", () => {
  it("lê o padrão com a lista de combinações (todas passando)", async () => {
    const data = (await (await call("GET")).json()) as { theme: unknown; custom: boolean; checks: Array<{ pass: boolean }>; defaults: unknown };
    expect(data.theme).toEqual(DEFAULT_THEME);
    expect(data.custom).toBe(false);
    expect(data.checks.length).toBeGreaterThan(25);
    expect(data.checks.every(c => c.pass)).toBe(true);
  });

  it("recusa com 400 tudo que não é #rrggbb, inclusive tentativas de injeção de CSS, e não salva nada", async () => {
    const attempts = ["#fff", "red", "rgb(0,0,0)", "url(https://evil.example/x)", "", "#fff;}body{display:none}", "#5aaeff;}", "var(--x)", "expression(alert(1))", "#gggggg", "</style><script>alert(1)</script>"];
    for (const value of attempts) expect((await call("PUT", { ...GOOD, accent: value })).status, value).toBe(400);
    for (const key of Object.keys(DEFAULT_THEME)) expect((await call("PUT", { ...GOOD, [key]: "red" })).status, key).toBe(400);
    expect((await call("PUT", { ...GOOD, extra: "#ffffff" })).status).toBe(400); // campo desconhecido
    expect((await call("PUT", { accent: "#ffffff" })).status).toBe(400); // faltam cores
    expect((await call("PUT", ["#ffffff"])).status).toBe(400);
    expect(stored()).toBeUndefined();
  });

  it("contraste insuficiente: 422, lista exatamente quais combinações falharam, e NADA é salvo", async () => {
    const res = await call("PUT", { ...DEFAULT_THEME, accent: "#1a3a8f", gradientMid: "#e0e8ff" });
    expect(res.status).toBe(422);
    const body = (await res.json()) as { error: string; failures: Array<{ group: string; label: string; ratio: number; min: number; pass: boolean }> };
    expect(body.error).toContain("Nada foi salvo");
    const groups = new Set(body.failures.map(f => f.group));
    expect(groups.has("Texto principal")).toBe(true);
    expect(groups.has("Cor de destaque (links)")).toBe(true);
    expect(body.failures.every(f => !f.pass && f.ratio < f.min)).toBe(true);
    expect(stored()).toBeUndefined();
    const botao = await call("PUT", { ...DEFAULT_THEME, accentStrong: "#7ec8ff" });
    expect(botao.status).toBe(422);
    expect(((await botao.json()) as { failures: Array<{ group: string }> }).failures.map(f => f.group)).toContain("Botão principal");
  });

  it("cores válidas são salvas em minúsculas, auditadas com antes e depois, e o GET mostra que é personalizado", async () => {
    const res = await call("PUT", { ...GOOD, accent: "#FF9F43" });
    expect(res.status).toBe(200);
    expect(JSON.parse(stored()!.value)).toEqual(GOOD);
    const data = (await (await call("GET")).json()) as { custom: boolean; theme: typeof GOOD };
    expect(data.custom).toBe(true);
    expect(data.theme.accent).toBe("#ff9f43");
    const log = t.db.prepare("SELECT before_json, after_json FROM audit_log WHERE action = 'site_theme.updated'").get() as { before_json: string; after_json: string };
    expect(JSON.parse(log.before_json)).toEqual(DEFAULT_THEME);
    expect(JSON.parse(log.after_json)).toEqual(GOOD);
  });
});

describe("o tema chega ao site público (e só a ele)", () => {
  const get = (p: string) => fetch(t.base + p).then(async r => ({ status: r.status, html: await r.text() }));

  it("páginas públicas, inclusive a 404, levam o <style id=site-theme> só com as cores salvas; o painel NUNCA recebe tema", async () => {
    for (const p of ["/marca", "/marca/sistemas", "/marca/contato", "/marca/nao-existe"]) {
      const { html } = await get(p);
      expect(html, p).toContain('<style id="site-theme">:root{--accent:#ff9f43;--accent-strong:#b45309;--grad-mid:#0f1d40;--grad-deep:#163468;--grad-end:#0c1530}</style>');
      expect(html.indexOf("site-theme"), p).toBeLessThan(html.indexOf("</head>"));
    }
    expect((await get("/marca/nao-existe")).status).toBe(404);
    const admin = await get("/marca/admin");
    expect(admin.html).not.toContain("site-theme");
    expect(admin.html).not.toContain("--accent");
  });

  it("restaurar padrão APAGA a linha (não copia os padrões) e o site volta às cores padrão", async () => {
    const res = await call("DELETE");
    expect(res.status).toBe(200);
    expect(stored()).toBeUndefined();
    expect(((await res.json()) as { theme: unknown }).theme).toEqual(DEFAULT_THEME);
    expect((await get("/marca")).html).toContain("--accent:#5aaeff");
    expect(t.db.prepare("SELECT action FROM audit_log WHERE action = 'site_theme.reset'").get()).toBeDefined();
  });
});

describe("revalidação na LEITURA: valor ruim guardado nunca chega à página", () => {
  const put = (value: string) => t.db.prepare("INSERT INTO site_settings (key, value, updated_at) VALUES ('theme', ?, 1) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(value);
  const bad: Array<[string, string]> = [
    ["JSON quebrado", "{isso não é json"],
    ["injeção de CSS no valor", JSON.stringify({ ...DEFAULT_THEME, accent: "#fff;}body{display:none}" })],
    ["nome de cor em vez de hex", JSON.stringify({ ...DEFAULT_THEME, accent: "red" })],
    ["contraste reprovado (editado à mão no banco)", JSON.stringify({ ...DEFAULT_THEME, accent: "#1a3a8f" })],
    ["campo extra", JSON.stringify({ ...DEFAULT_THEME, extra: "#ffffff" })],
    ["não é objeto", JSON.stringify("texto")],
  ];

  it("cada valor inválido ou reprovado volta ao padrão, marca invalidStored e o HTML só tem o padrão", async () => {
    for (const [nome, value] of bad) {
      put(value);
      const current = t.repo.getTheme();
      expect(current.theme, nome).toEqual(DEFAULT_THEME);
      expect(current.invalidStored, nome).toBe(true);
      const html = await (await fetch(`${t.base}/marca`)).text();
      expect(html, nome).toContain("--accent:#5aaeff");
      expect(html, nome).not.toContain("display:none");
      expect(html, nome).not.toContain("#1a3a8f");
      const admin = (await (await call("GET")).json()) as { invalidStored: boolean };
      expect(admin.invalidStored, nome).toBe(true);
    }
    t.db.prepare("DELETE FROM site_settings").run();
  });

  it("o banco recusa valor grande demais (segunda camada)", () => {
    expect(() => put("x".repeat(2001))).toThrow();
  });
});
