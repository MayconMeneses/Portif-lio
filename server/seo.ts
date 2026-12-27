/**
 * Metadados por rota da vitrine (título, descrição, canônica), aplicados no HTML cru antes de responder, e a
 * regra de 200/404: só páginas reais existem; slug inexistente, rascunho ou tipo errado dão 404 de verdade.
 * Deve refletir as <Route> de src/App.tsx e PAGE_META de src/lib/seo.ts.
 */
import { detailDescription } from "../src/shared/metaText.js";

export const MARCA_ORIGIN ="https://mmsystem.tech"; // origem padrão; o serviço usa config.origin (SITE_ORIGIN)

export type MarcaMeta = { title: string; description: string };

/** Páginas fixas. Deve refletir as <Route> de "Site MM System/src/App.tsx" e PAGE_META de lib/seo.ts. */
export const MARCA_STATIC_META: Record<string, MarcaMeta> = {
  "/": {
    title: "MM System Creator | Sistemas por Maycon Meneses",
    description: "Sistemas para restaurantes, produtores rurais e análise de dados, criados por Maycon Meneses em Croatá, Ceará.",
  },
  "/sistemas": {
    title: "Sistemas | MM System Creator",
    description: "Comandiva, para restaurantes, Tecnocel, para lojas de celular, e AgroPulso, caderno de campo digital para produtores rurais. Veja o que cada sistema faz.",
  },
  "/contato": {
    title: "Falar comigo | MM System Creator",
    description: "Conte o que você precisa para o seu sistema. Envie nome, e-mail e mensagem pelo formulário; respondo pelo contato informado.",
  },
  "/contratar": {
    title: "Contratar um sistema | MM System Creator",
    description: "Veja como contratar o Comandiva, o Tecnocel ou o AgroPulso: site de venda ou mensagem direta ao criador, Maycon Meneses.",
  },
  "/faq": {
    title: "Perguntas frequentes | MM System Creator",
    description: "Como pedir orçamento, estágio e venda dos sistemas, cobrança, prazo de resposta e atendimento remoto. Respostas diretas do autor.",
  },
  "/privacidade": {
    title: "Política de Privacidade | MM System Creator",
    description: "Quais dados o formulário de contato coleta, para que servem, onde ficam, por quanto tempo e como pedir a exclusão.",
  },
  "/termos": {
    title: "Termos de Uso do Site | MM System Creator",
    description: "Condições de uso do site da MM System Creator: informações dos projetos, links externos, propriedade e disponibilidade.",
  },
  "/projetos": {
    title: "Projetos | MM System Creator",
    description: "Projetos criados por Maycon Meneses, como o Dashboard Universal, que gera dashboards a partir de planilhas e dados geográficos.",
  },
};

// Caminhos aqui são RELATIVOS ao prefixo do site ("/" é a home): quem chama tira o prefixo (SITE_BASE) antes.
const DETAIL_PATTERN = /^\/(sistemas|projetos)\/([a-z0-9-]{1,80})$/;
const KIND_BY_SECTION = { sistemas: "system", projetos: "project" } as const;

function escapeHtmlAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Pathname sem query/hash e sem barra final (exceto raiz). */
export function normalizeMarcaPath(url: string): string {
  const raw = url.split("?")[0]?.split("#")[0] ?? url;
  return raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
}

/** Aplica título, descrição, canônica e compartilhamento no HTML cru. O robots segue noindex. */
export function injectMarcaMeta(html: string, requestPath: string, meta: MarcaMeta, origin: string = MARCA_ORIGIN): string {
  const title = escapeHtmlAttr(meta.title);
  const description = escapeHtmlAttr(meta.description);
  // requestPath é o caminho COMPLETO (com prefixo); a origem vem da configuração, nunca do cabeçalho Host.
  // Na raiz do domínio a home é "/" (sem barra dupla): "https://www.mmsystem.tech/".
  const url = `${origin}${requestPath}`;
  return html
    .replace(/<title>.*?<\/title>/, () => `<title>${title}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, (_m, a, b) => `${a}${description}${b}`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, (_m, a, b) => `${a}${title}${b}`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, (_m, a, b) => `${a}${description}${b}`)
    .replace(/(<meta property="og:url" content=")[^"]*(")/, (_m, a, b) => `${a}${url}${b}`)
    .replace(/(<meta name="twitter:title" content=")[^"]*(")/, (_m, a, b) => `${a}${title}${b}`)
    .replace(/(<meta name="twitter:description" content=")[^"]*(")/, (_m, a, b) => `${a}${description}${b}`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, (_m, a, b) => `${a}${url}${b}`);
}

/**
 * Página que não existe (404): tira a canônica e o og:url do modelo. O modelo traz um endereço de exemplo e
 * uma página inexistente nunca deve declarar uma URL canônica (nem a de outro caminho, nem a de outro site).
 */
export function stripCanonical(html: string): string {
  return html.replace(/\s*<link rel="canonical"[^>]*>/, "").replace(/\s*<meta property="og:url"[^>]*>/, "");
}

type Resolved = { status: 200 | 404; meta: MarcaMeta | null };

/** Decide status e meta de uma página. Só publicados existem; rascunho e slug desconhecido dão 404. */
export function resolveMarcaPage(requestPath: string, lookup: (slug: string) => { kind: string; name: string; tagline: string; summary: string } | null): Resolved {
  const fixed = MARCA_STATIC_META[requestPath];
  if (fixed) return { status: 200, meta: fixed };
  const detail = DETAIL_PATTERN.exec(requestPath);
  if (detail) {
    const project = lookup(detail[2]!);
    if (project && project.kind === KIND_BY_SECTION[detail[1] as keyof typeof KIND_BY_SECTION]) {
      return { status: 200, meta: { title: `${project.name} | MM System Creator`, description: detailDescription(project.tagline, project.summary) } };
    }
  }
  return { status: 404, meta: null };
}

/* ===== Indexação (Fase 6B) ===== */

/** Troca o conteúdo do `<meta name="robots">` do modelo. */
export function setRobotsMeta(html: string, content: string): string {
  return html.replace(/(<meta name="robots" content=")[^"]*(")/, (_m, a, b) => `${a}${content}${b}`);
}

/** Aponta a imagem de compartilhamento (Open Graph e Twitter) para o endereço ABSOLUTO do site (origem da configuração). */
export function injectSocialImage(html: string, imageUrl: string): string {
  return html
    .replace(/(<meta property="og:image" content=")[^"]*(")/, (_m, a, b) => `${a}${imageUrl}${b}`)
    .replace(/(<meta name="twitter:image" content=")[^"]*(")/, (_m, a, b) => `${a}${imageUrl}${b}`);
}

const SITEMAP_STATIC_ROUTES = ["/", "/sistemas", "/projetos", "/contratar", "/contato", "/faq", "/privacidade", "/termos"] as const;

const xmlEscape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export type SitemapProject = { slug: string; kind: "system" | "project"; updatedAt: number };

/**
 * sitemap.xml só com URLs canônicas que respondem 200: páginas fixas e itens PUBLICADOS (rascunho nunca entra).
 * A origem vem da configuração. `lastmod` só nos itens (data da última edição); as páginas fixas não têm data confiável.
 */
export function buildSitemap(origin: string, base: string, projects: SitemapProject[]): string {
  const url = (route: string) => `${origin}${route === "/" ? base || "/" : `${base}${route}`}`;
  const entries = SITEMAP_STATIC_ROUTES.map(route => `  <url><loc>${xmlEscape(url(route))}</loc></url>`);
  for (const project of projects) {
    const route = `/${project.kind === "system" ? "sistemas" : "projetos"}/${project.slug}`;
    entries.push(`  <url><loc>${xmlEscape(url(route))}</loc><lastmod>${new Date(project.updatedAt).toISOString().slice(0, 10)}</lastmod></url>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;
}

/**
 * robots.txt. Indexação desligada: bloqueia tudo. Ligada: libera o site, as imagens e a API PÚBLICA (o navegador do
 * buscador precisa de /api/projects para desenhar as páginas; o JSON já sai com noindex) e bloqueia só o painel e a API do painel,
 * e aponta o sitemap. (Só é servido na raiz do domínio: um robots.txt dentro de /marca não é lido por buscadores.)
 */
export function buildRobots(opts: { indexable: boolean; origin: string; base: string }): string {
  if (!opts.indexable) return "User-agent: *\nDisallow: /\n";
  return `User-agent: *\nAllow: /\nDisallow: ${opts.base}/admin\nDisallow: ${opts.base}/api/admin\n\nSitemap: ${opts.origin}${opts.base}/sitemap.xml\n`;
}
