import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadConfig } from "./config.js";
import { buildRobots, buildSitemap } from "./seo.js";
import { startTestApp, type TestApp } from "./testUtil.js";

/**
 * Fase 6B: interruptor de indexação (desligado por padrão), robots.txt, sitemap.xml do banco e imagem de compartilhamento.
 * O que precisa ficar verdadeiro: desligado = nada é oferecido a buscadores; ligado = só o que existe e é público.
 */
const ORIGIN = "https://www.mmsystem.tech";
const TEMPLATE = (prefix: string) => `<!doctype html><html lang="pt-BR"><head>
<title>Padrão</title>
<meta name="description" content="padrão" />
<meta name="robots" content="noindex, nofollow" />
<link rel="canonical" href="https://mmsystem.tech/marca" />
<meta property="og:url" content="https://mmsystem.tech/marca" />
<meta property="og:image" content="https://mmsystem.tech/marca/img/og-image.jpg" />
<meta name="twitter:image" content="https://mmsystem.tech/marca/img/og-image.jpg" />
</head><body><div id="root"></div><script type="module" src="${prefix}/assets/app-abc123.js"></script></body></html>`;
const ADMIN_HTML = `<!doctype html><html><head><title>Painel do site</title></head><body></body></html>`;

function makeDist(prefix: string): string {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), "seo-dist-"));
  fs.mkdirSync(path.join(dist, "assets"));
  fs.writeFileSync(path.join(dist, "index.html"), TEMPLATE(prefix));
  fs.writeFileSync(path.join(dist, "admin.html"), ADMIN_HTML);
  fs.writeFileSync(path.join(dist, "assets", "app-abc123.js"), "console.log('ok')");
  return dist;
}
const draft = { slug: "rascunho-secreto", kind: "project" as const, name: "Rascunho", tagline: "t", summary: "s", stage: "experimental" as const, status: "draft" as const, featured: false, externalUrl: null, repoUrl: null, technologies: [] };

type Setup = { t: TestApp; dist: string };
async function setup(overrides: Parameters<typeof startTestApp>[0], prefix: string): Promise<Setup> {
  const dist = makeDist(prefix);
  const t = await startTestApp({ distDir: dist, ...overrides });
  t.repo.seedProjects();
  t.repo.createProject(draft);
  return { t, dist };
}
const close = async ({ t, dist }: Setup) => { await t.close(); fs.rmSync(dist, { recursive: true, force: true }); };

describe("funções puras", () => {
  it("interruptor desligado por padrão e só 'true' liga", () => {
    expect(loadConfig({}).indexable).toBe(false);
    expect(loadConfig({ SITE_INDEXABLE: "false" }).indexable).toBe(false);
    expect(loadConfig({ SITE_INDEXABLE: "1" }).indexable).toBe(false);
    expect(loadConfig({ SITE_INDEXABLE: "true" }).indexable).toBe(true);
  });
  it("robots desligado bloqueia tudo; ligado libera o site, bloqueia só o painel e a API do painel e aponta o sitemap", () => {
    expect(buildRobots({ indexable: false, origin: ORIGIN, base: "" })).toBe("User-agent: *\nDisallow: /\n");
    const on = buildRobots({ indexable: true, origin: ORIGIN, base: "" });
    expect(on).toContain("Allow: /\n");
    expect(on).toContain("Disallow: /admin\n");
    expect(on).toContain("Disallow: /api/admin\n");
    expect(on).not.toContain("Disallow: /api/\n"); // a API pública alimenta as páginas: barrá-la deixaria o buscador com páginas vazias
    expect(on).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);
  });
  it("nenhuma regra Disallow barra o que o front público carrega para desenhar as páginas", () => {
    for (const base of ["", "/marca"]) {
      const rules = buildRobots({ indexable: true, origin: ORIGIN, base }).split("\n").filter(line => line.startsWith("Disallow:")).map(line => line.slice(9).trim()).filter(rule => rule !== "");
      for (const resource of ["/api/projects", "/api/theme", `/media/${"a".repeat(32)}-800.webp`, "/assets/app.js", "/img/og-image.jpg", "/fonts/satoshi-400.woff2", "/", "/sistemas"]) {
        const url = `${base}${resource}`;
        expect(rules.some(rule => url.startsWith(rule)), `${url} barrado por ${rules.join(" ")}`).toBe(false);
      }
      expect(rules.some(rule => `${base}/admin`.startsWith(rule))).toBe(true); // o painel continua bloqueado
    }
  });
  it("sitemap escapa XML e só usa a origem recebida", () => {
    const xml = buildSitemap("https://exemplo.test", "/marca", [{ slug: "a-b", kind: "system", updatedAt: Date.UTC(2026, 10, 5) }]);
    expect(xml).toContain("<loc>https://exemplo.test/marca</loc>");
    expect(xml).toContain("<loc>https://exemplo.test/marca/sistemas/a-b</loc><lastmod>2026-11-05</lastmod>");
    expect(buildSitemap("https://exemplo.test", "", [])).toContain("<loc>https://exemplo.test/</loc>");
    expect(buildSitemap("https://x.test", "", [{ slug: "a&b<c", kind: "project", updatedAt: 0 }])).toContain("a&amp;b&lt;c");
  });
});

describe("indexação DESLIGADA (padrão), na raiz", () => {
  let s: Setup;
  beforeAll(async () => { s = await setup({ base: "", origin: ORIGIN }, ""); });
  afterAll(() => close(s));
  const get = (p: string) => fetch(s.t.base + p, { redirect: "manual" });

  it("robots.txt bloqueia tudo e o sitemap não existe", async () => {
    const robots = await get("/robots.txt");
    expect(robots.status).toBe(200);
    expect(robots.headers.get("content-type")).toContain("text/plain");
    expect(await robots.text()).toBe("User-agent: *\nDisallow: /\n");
    expect((await get("/sitemap.xml")).status).toBe(404);
  });
  it("toda página sai com noindex (cabeçalho e meta); a imagem social usa a origem configurada", async () => {
    for (const p of ["/", "/sistemas", "/sistemas/comandiva"]) {
      const res = await get(p);
      const html = await res.text();
      expect(res.headers.get("x-robots-tag"), p).toBe("noindex, nofollow");
      expect(html, p).toContain('<meta name="robots" content="noindex, nofollow" />');
      expect(html, p).toContain(`<meta property="og:image" content="${ORIGIN}/img/og-image.jpg" />`);
      expect(html, p).toContain(`<meta name="twitter:image" content="${ORIGIN}/img/og-image.jpg" />`);
    }
  });
});

describe("indexação LIGADA, na raiz", () => {
  let s: Setup;
  beforeAll(async () => { s = await setup({ base: "", origin: ORIGIN, indexable: true }, ""); });
  afterAll(() => close(s));
  const get = (p: string) => fetch(s.t.base + p, { redirect: "manual" });

  it("robots.txt libera o site, bloqueia painel e API e aponta o sitemap", async () => {
    const text = await (await get("/robots.txt")).text();
    expect(text).toContain("Allow: /");
    expect(text).toContain("Disallow: /admin");
    expect(text).toContain("Disallow: /api/admin");
    expect(text).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);
  });

  it("sitemap lista só o que existe e é público, e CADA URL dele responde 200 (rascunho nunca entra)", async () => {
    const res = await get("/sitemap.xml");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/xml");
    const xml = await res.text();
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]!);
    expect(urls).toContain(`${ORIGIN}/`);
    expect(urls).toContain(`${ORIGIN}/contratar`);
    expect(urls).toContain(`${ORIGIN}/sistemas/comandiva`);
    expect(urls).toContain(`${ORIGIN}/projetos/dashboard-universal`);
    expect(xml).not.toContain("rascunho-secreto");
    expect(xml).toMatch(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
    for (const url of urls) {
      expect(url.startsWith(ORIGIN), url).toBe(true);
      const res2 = await get(new URL(url).pathname);
      expect(res2.status, url).toBe(200);
    }
  });

  it("publicar entra no sitemap e despublicar sai, na hora", async () => {
    const created = s.t.repo.createProject({ ...draft, slug: "novo-publicado", status: "published" });
    expect(await (await get("/sitemap.xml")).text()).toContain(`${ORIGIN}/projetos/novo-publicado`);
    s.t.repo.setProjectStatus(created.id, "draft");
    expect(await (await get("/sitemap.xml")).text()).not.toContain("novo-publicado");
    expect((await get("/projetos/novo-publicado")).status).toBe(404);
  });

  it("página existente: sem cabeçalho noindex e meta 'index, follow'; página inexistente: 404 com noindex (cabeçalho e meta)", async () => {
    const ok = await get("/sistemas/comandiva");
    const html = await ok.text();
    expect(ok.status).toBe(200);
    expect(ok.headers.get("x-robots-tag")).toBeNull();
    expect(html).toContain('<meta name="robots" content="index, follow" />');
    expect(html).toContain(`<link rel="canonical" href="${ORIGIN}/sistemas/comandiva" />`);
    const missing = await get("/projetos/rascunho-secreto");
    expect(missing.status).toBe(404);
    expect(missing.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(await missing.text()).toContain('<meta name="robots" content="noindex, nofollow" />');
  });

  it("painel e API CONTINUAM com noindex mesmo com a indexação ligada", async () => {
    for (const p of ["/admin", "/admin/vitrine", "/api/projects", "/api/admin/theme"]) {
      expect((await get(p)).headers.get("x-robots-tag"), p).toBe("noindex, nofollow");
    }
  });
});

describe("indexação LIGADA, sob /marca (modo padrão)", () => {
  let s: Setup;
  beforeAll(async () => { s = await setup({ indexable: true }, "/marca"); });
  afterAll(() => close(s));
  const get = (p: string) => fetch(s.t.base + p, { redirect: "manual" });

  it("o sitemap vive em /marca/sitemap.xml com URLs /marca; o robots.txt NÃO é servido aqui (é do Master, na raiz)", async () => {
    const xml = await (await get("/marca/sitemap.xml")).text();
    expect(xml).toContain("<loc>https://mmsystem.tech/marca</loc>");
    expect(xml).toContain("<loc>https://mmsystem.tech/marca/sistemas/comandiva</loc>");
    expect(xml).not.toContain("rascunho-secreto");
    expect((await get("/robots.txt")).status).toBe(404);
    expect((await get("/marca/robots.txt")).status).toBe(404);
  });
});
