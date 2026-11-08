import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { injectMarcaMeta, normalizeMarcaPath } from "./seo.js";
import { startTestApp, type TestApp } from "./testUtil.js";

/** Site público e painel servidos pelo serviço: 200/404 reais, meta no servidor, noindex, arquivos estáticos. */
const INDEX_HTML = `<!doctype html><html lang="pt-BR"><head>
<title>Padrão</title>
<meta name="description" content="padrão" />
<meta name="robots" content="noindex, nofollow" />
<link rel="canonical" href="https://mmsystem.tech/marca" />
<meta property="og:title" content="padrão" />
<meta property="og:description" content="padrão" />
<meta property="og:url" content="https://mmsystem.tech/marca" />
<meta name="twitter:title" content="padrão" />
<meta name="twitter:description" content="padrão" />
</head><body><div id="root"></div><script type="module" src="/marca/assets/app-abc123.js"></script></body></html>`;
const ADMIN_HTML = `<!doctype html><html><head><title>Painel do site</title></head><body><div id="root"></div></body></html>`;

let t: TestApp;
let dist: string;
beforeAll(async () => {
  dist = fs.mkdtempSync(path.join(os.tmpdir(), "site-dist-"));
  fs.mkdirSync(path.join(dist, "assets"));
  fs.writeFileSync(path.join(dist, "index.html"), INDEX_HTML);
  fs.writeFileSync(path.join(dist, "admin.html"), ADMIN_HTML);
  fs.writeFileSync(path.join(dist, "assets", "app-abc123.js"), "console.log('ok')");
  fs.writeFileSync(path.join(dist, ".env"), "SEGREDO=1");
  t = await startTestApp({ distDir: dist });
  t.repo.seedProjects();
  t.repo.createProject({ slug: "rascunho", kind: "project", name: "Rascunho", tagline: "t", summary: "s", stage: "experimental", status: "draft", featured: false, externalUrl: null, repoUrl: null, technologies: [] });
});
afterAll(async () => {
  await t.close();
  fs.rmSync(dist, { recursive: true, force: true });
});

const get = (p: string, init?: RequestInit) => fetch(t.base + p, init);

describe("páginas do site público", () => {
  it("páginas fixas respondem 200 com meta própria no HTML cru e noindex", async () => {
    for (const [p, titulo] of [
      ["/marca", "MM System Creator | Sistemas por Maycon Meneses"], ["/marca/sistemas", "Sistemas | MM System Creator"], ["/marca/projetos", "Projetos | MM System Creator"],
      ["/marca/contato", "Falar comigo | MM System Creator"], ["/marca/contratar", "Contratar um sistema | MM System Creator"], ["/marca/faq", "Perguntas frequentes | MM System Creator"], ["/marca/privacidade", "Política de Privacidade | MM System Creator"], ["/marca/termos", "Termos de Uso do Site | MM System Creator"],
    ] as const) {
      const res = await get(p);
      const html = await res.text();
      expect(res.status, p).toBe(200);
      expect(res.headers.get("x-robots-tag"), p).toBe("noindex, nofollow");
      expect(html, p).toContain(`<title>${titulo}</title>`);
      expect(html, p).toContain(`<link rel="canonical" href="https://mmsystem.tech${p}" />`);
      expect(html, p).toContain('<meta name="robots" content="noindex, nofollow" />');
    }
  });

  it("os modelos .html do build não saem crus (404 simples)", async () => {
    for (const p of ["/marca/index.html", "/marca/admin.html"]) {
      const res = await get(p);
      expect(res.status, p).toBe(404);
      expect(await res.text(), p).toBe("Não encontrado");
    }
  });

  it("detalhe de publicado dá 200 com o nome no título; tipo errado, rascunho e desconhecido dão 404", async () => {
    const ok = await get("/marca/sistemas/comandiva");
    expect(ok.status).toBe(200);
    expect(await ok.text()).toContain("<title>Comandiva | MM System Creator</title>");
    expect((await get("/marca/projetos/dashboard-universal")).status).toBe(200);
    for (const p of ["/marca/projetos/comandiva", "/marca/sistemas/dashboard-universal", "/marca/projetos/rascunho", "/marca/sistemas/NAO_EXISTE", "/marca/sistemas/a/b", "/marca/sistemas/%3Cscript%3E", "/marca/nada"]) {
      const res = await get(p);
      expect(res.status, p).toBe(404);
      expect(res.headers.get("x-robots-tag"), p).toBe("noindex, nofollow");
    }
  });

  it("despublicar tira a página do ar na hora (a página vira 404)", async () => {
    const id = t.repo.listAllProjects().find(p => p.slug === "agropulso")!.id;
    expect((await get("/marca/sistemas/agropulso")).status).toBe(200);
    t.repo.setProjectStatus(id, "draft");
    expect((await get("/marca/sistemas/agropulso")).status).toBe(404);
    t.repo.setProjectStatus(id, "published");
  });
});

describe("arquivos, painel e proteção", () => {
  it("asset com hash tem cache longo; arquivo inexistente dá 404 em texto; barra no fim dá 301", async () => {
    const asset = await get("/marca/assets/app-abc123.js");
    expect(asset.status).toBe(200);
    expect(asset.headers.get("cache-control")).toContain("immutable");
    const miss = await get("/marca/assets/sumiu.js");
    expect(miss.status).toBe(404);
    expect(miss.headers.get("content-type") ?? "").not.toContain("text/html");
    const redirect = await get("/marca/sistemas/?a=1", { redirect: "manual" });
    expect(redirect.status).toBe(301);
    expect(redirect.headers.get("location")).toBe("/marca/sistemas?a=1");
  });

  it("arquivo oculto (.env) e caminhos com .. nunca são entregues", async () => {
    const dot = await get("/marca/.env");
    expect(dot.status).toBe(404);
    expect(await dot.text()).not.toContain("SEGREDO");
    for (const p of ["/marca/..%2f..%2fpackage.json", "/marca/%2e%2e/%2e%2e/package.json", "/marca/assets/..%2fapp-abc123.js"]) {
      const res = await get(p);
      expect(res.status, p).toBeGreaterThanOrEqual(400);
      expect(await res.text()).not.toContain("mm-system-vitrine");
    }
  });

  it("/marca/admin e subcaminhos entregam o painel (sem cache); fora de /marca não há nada", async () => {
    for (const p of ["/marca/admin", "/marca/admin/contatos", "/marca/admin/vitrine"]) {
      const res = await get(p);
      expect(res.status, p).toBe(200);
      expect(await res.text()).toContain("Painel do site");
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
    expect((await get("/")).status).toBe(404);
    expect((await get("/outra-coisa")).status).toBe(404);
  });
});

describe("utilitários de meta", () => {
  it("injectMarcaMeta escapa aspas e sinais de menor no título e na descrição", () => {
    const html = injectMarcaMeta(INDEX_HTML, "/marca", { title: 'A "b" <c>', description: "x & y" });
    expect(html).toContain("<title>A &quot;b&quot; &lt;c&gt;</title>");
    expect(html).toContain('content="x &amp; y"');
    expect(html).not.toContain("<c>");
  });
  it("normalizeMarcaPath tira query, hash e barra final", () => {
    expect(normalizeMarcaPath("/marca/sistemas/?x=1#a")).toBe("/marca/sistemas");
    expect(normalizeMarcaPath("/marca")).toBe("/marca");
  });
});
