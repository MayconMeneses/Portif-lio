import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { loadConfig } from "./config.js";
import { parseSiteBase } from "../src/shared/base.js";
import { startTestApp, type TestApp } from "./testUtil.js";

/**
 * Fase 6-0: o mesmo serviço rodando na RAIZ do domínio (SITE_BASE="/"), como será em www.mmsystem.tech.
 * Prova o mapa de rotas, a origem das canônicas (só da configuração), o cookie e a defesa de origem do painel.
 */
const ORIGIN = "https://www.mmsystem.tech";
const INDEX_HTML = `<!doctype html><html lang="pt-BR"><head>
<title>Padrão</title>
<meta name="description" content="padrão" />
<link rel="canonical" href="https://mmsystem.tech/marca" />
<meta property="og:url" content="https://mmsystem.tech/marca" />
<link rel="icon" href="/img/mm-logo-icon-160.png" />
</head><body><div id="root"></div><script type="module" src="/assets/app-abc123.js"></script></body></html>`;
const ADMIN_HTML = `<!doctype html><html><head><title>Painel do site</title></head><body><div id="root"></div></body></html>`;

let t: TestApp;
let dist: string;
beforeAll(async () => {
  dist = fs.mkdtempSync(path.join(os.tmpdir(), "root-dist-"));
  fs.mkdirSync(path.join(dist, "assets"));
  fs.writeFileSync(path.join(dist, "index.html"), INDEX_HTML);
  fs.writeFileSync(path.join(dist, "admin.html"), ADMIN_HTML);
  fs.writeFileSync(path.join(dist, "assets", "app-abc123.js"), "console.log('ok')");
  t = await startTestApp({ distDir: dist, base: parseSiteBase("/"), origin: ORIGIN });
  t.repo.seedProjects();
});
afterAll(async () => {
  await t.close();
  fs.rmSync(dist, { recursive: true, force: true });
});

const get = (p: string, init?: RequestInit) => fetch(t.base + p, { redirect: "manual", ...init });

describe("leitura do prefixo", () => {
  it("padrão /marca, '/' vira raiz, valor inválido derruba o boot", () => {
    expect(parseSiteBase(undefined)).toBe("/marca");
    expect(parseSiteBase("")).toBe("/marca"); // PowerShell antigo apaga a variável: cai no padrão, nunca em algo estranho
    expect(parseSiteBase("/")).toBe("");
    expect(parseSiteBase("/site")).toBe("/site");
    for (const bad of ["marca", "/marca/", "/a/b", "/Marca", "//", "/ma rca", "/marca?x", "https://x.test"]) expect(() => parseSiteBase(bad), bad).toThrow();
    expect(loadConfig({ SITE_BASE: "/", SITE_ORIGIN: ORIGIN }).base).toBe("");
    // Na raiz a origem é obrigatória (o padrão é a do Master): esquecer derruba o boot.
    expect(() => loadConfig({ SITE_BASE: "/" })).toThrow(/SITE_ORIGIN/);
    expect(loadConfig({}).base).toBe("/marca");
    expect(() => loadConfig({ SITE_BASE: "/x/y" })).toThrow();
    expect(loadConfig({ SITE_BASE: "/marca" }).origin).toBe("https://mmsystem.tech"); // modo padrão mantém o fallback
  });

  it("origem: só https://host (sem caminho), com padrão", () => {
    expect(loadConfig({}).origin).toBe("https://mmsystem.tech");
    expect(loadConfig({ SITE_ORIGIN: "https://www.mmsystem.tech/" }).origin).toBe(ORIGIN);
    for (const bad of ["www.mmsystem.tech", "https://www.mmsystem.tech/marca", "javascript:alert(1)", "https://a.test\"onload=1"]) expect(() => loadConfig({ SITE_ORIGIN: bad }), bad).toThrow();
  });
});

describe("mapa de rotas na raiz", () => {
  it("home, páginas fixas e detalhe publicado dão 200 com canônica da ORIGEM CONFIGURADA", async () => {
    for (const [p, canonical] of [["/", `${ORIGIN}/`], ["/sistemas", `${ORIGIN}/sistemas`], ["/contato", `${ORIGIN}/contato`], ["/sistemas/comandiva", `${ORIGIN}/sistemas/comandiva`], ["/projetos/dashboard-universal", `${ORIGIN}/projetos/dashboard-universal`]] as const) {
      const res = await get(p);
      const html = await res.text();
      expect(res.status, p).toBe(200);
      expect(html, p).toContain(`<link rel="canonical" href="${canonical}" />`);
      expect(html, p).toContain(`<meta property="og:url" content="${canonical}" />`);
      expect(res.headers.get("x-robots-tag"), p).toBe("noindex, nofollow"); // indexação segue desligada em 6-0
    }
  });

  it("a canônica NUNCA vem do cabeçalho Host (nem de X-Forwarded-Host)", async () => {
    const html = await new Promise<string>((resolve, reject) => {
      const url = new URL(t.base + "/sistemas");
      const req = http.get({ hostname: url.hostname, port: url.port, path: url.pathname, headers: { Host: "evil.example", "X-Forwarded-Host": "evil.example" } }, res => {
        let body = "";
        res.on("data", chunk => (body += chunk));
        res.on("end", () => resolve(body));
      });
      req.on("error", reject);
    });
    expect(html).toContain(`href="${ORIGIN}/sistemas"`);
    expect(html).not.toContain("evil.example");
  });

  it("caminho desconhecido e detalhe inexistente dão 404 real; /marca NÃO existe (nada ficou escrito à mão)", async () => {
    for (const p of ["/nada", "/sistemas/nao-existe", "/projetos/comandiva", "/marca", "/marca/sistemas", "/sitemap.xml", "/favicon.ico", "/assets/nao-existe.js"]) {
      const res = await get(p);
      expect(res.status, p).toBe(404);
      expect(res.headers.get("x-robots-tag"), p).toBe("noindex, nofollow");
    }
    // Rota de página desconhecida entrega o HTML do site com status 404 (a tela "não encontrada" é desenhada pelo front),
    // mas SEM canônica nem og:url: o modelo traz um endereço de exemplo que uma página inexistente não pode declarar.
    const notFound = await (await get("/nada")).text();
    expect(notFound).not.toContain('rel="canonical"');
    expect(notFound).not.toContain("og:url");
    expect(notFound).not.toContain("/marca");
  });

  it("os modelos .html do build não saem crus (index.html traria a canônica de exemplo)", async () => {
    for (const p of ["/index.html", "/admin.html", "/INDEX.HTML", "/sistemas/index.html"]) {
      const res = await get(p);
      expect(res.status, p).toBe(404);
      expect(await res.text(), p).toBe("Não encontrado");
    }
  });

  it("barra no fim redireciona (301) e a raiz não entra em laço", async () => {
    const res = await get("/sistemas/?x=1");
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("/sistemas?x=1");
    expect((await get("/")).status).toBe(200);
  });

  it("arquivos do build saem com cache longo; /assets inexistente é texto simples 404", async () => {
    const asset = await get("/assets/app-abc123.js");
    expect(asset.status).toBe(200);
    expect(asset.headers.get("cache-control")).toContain("immutable");
    const missing = await get("/assets/nao-existe.js");
    expect(missing.status).toBe(404);
    expect(await missing.text()).toBe("Não encontrado");
  });

  it("API: JSON, 404 em JSON para o que não existe, saúde e versão na raiz", async () => {
    const projects = await get("/api/projects");
    expect(projects.status).toBe(200);
    expect(((await projects.json()) as { projects: unknown[] }).projects.length).toBeGreaterThan(0);
    const nope = await get("/api/nope");
    expect(nope.status).toBe(404);
    expect(nope.headers.get("content-type")).toContain("application/json");
    expect((await get("/healthz")).status).toBe(200);
    expect((await get("/version")).status).toBe(200);
    expect((await get("/api/admin/theme")).status).toBe(401);
  });

  it("imagens: só o nome gerado pelo servidor; qualquer outro 404", async () => {
    for (const p of ["/media/x.webp", "/media/../../etc/passwd", "/media/", "/media/" + "a".repeat(32) + "-800.webp"]) expect((await get(p)).status, p).toBe(404);
  });

  it("painel em /admin entrega admin.html sem tema; o site público leva o tema", async () => {
    const admin = await get("/admin");
    expect(admin.status).toBe(200);
    const html = await admin.text();
    expect(html).toContain("Painel do site");
    expect(html).not.toContain("site-theme");
    expect(admin.headers.get("cache-control")).toBe("no-store");
    expect((await get("/admin/vitrine")).status).toBe(200);
    expect(await (await get("/")).text()).toContain('<style id="site-theme">');
  });
});

describe("login e defesa de origem na raiz", () => {
  it("o cookie de sessão sai com Path=/ e SEM Domain", async () => {
    t.adminHeaders(); // cria o admin de teste
    const res = await fetch(`${t.base}/api/admin/login`, { method: "POST", headers: { "Content-Type": "application/json", Origin: t.base }, body: JSON.stringify({ email: "dono@exemplo.test", password: "senha-de-teste-longa-1" }) });
    expect(res.status).toBe(200);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("mm_site_session=");
    expect(cookie).toContain("Path=/;");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Strict");
    expect(cookie.toLowerCase()).not.toContain("domain=");
  });

  it("ação do painel com Origin do Master (apex) é recusada com 403; a do próprio host passa", async () => {
    const headers = t.adminHeaders();
    const send = (origin: string) => fetch(`${t.base}/api/admin/theme`, { method: "DELETE", headers: { ...headers, Origin: origin } });
    expect((await send("https://mmsystem.tech")).status).toBe(403);
    expect((await send("https://evil.example")).status).toBe(403);
    expect((await send(t.base)).status).toBe(200);
  });
});

describe("prefixo do build diferente do prefixo do servidor", () => {
  it("o front NÃO é servido (e a API continua): nada de 404 misterioso em cada arquivo", async () => {
    const wrong = fs.mkdtempSync(path.join(os.tmpdir(), "root-wrong-"));
    fs.mkdirSync(path.join(wrong, "assets"));
    // Build feito para /marca, servidor configurado para a raiz.
    fs.writeFileSync(path.join(wrong, "index.html"), INDEX_HTML.replace('src="/assets/', 'src="/marca/assets/'));
    const errors: string[] = [];
    const original = console.error;
    console.error = (...args: unknown[]) => void errors.push(args.join(" "));
    let wrongApp: TestApp | undefined;
    try {
      wrongApp = await startTestApp({ distDir: wrong, base: "", origin: ORIGIN });
      expect((await fetch(`${wrongApp.base}/`)).status).toBe(404);
      expect((await fetch(`${wrongApp.base}/healthz`)).status).toBe(200);
      expect(errors.join("\n")).toContain("outro prefixo");
    } finally {
      console.error = original;
      await wrongApp?.close();
      fs.rmSync(wrong, { recursive: true, force: true });
    }
  });
});
