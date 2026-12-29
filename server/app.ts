import express, { type Express, type NextFunction, type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { createAuth } from "./auth.js";
import { ImageError, MAX_IMAGES_PER_PROJECT, MAX_UPLOAD_BYTES, newFileBase, processImage, removeImageFiles, writeImageFiles } from "./images.js";
import type { Config } from "./config.js";
import type { Db } from "./db.js";
import { createRateLimiter, type RateLimiter } from "./rateLimit.js";
import { createRepo, DuplicateSlugError, LEAD_STATUSES } from "./repo.js";
import { buildResumo } from "./resumo.js";
import { buildRobots, buildSitemap, injectMarcaMeta, injectSocialImage, normalizeMarcaPath, resolveMarcaPage, setRobotsMeta, stripCanonical } from "./seo.js";
import { isSafeSiteUrl, SITE_URL_MESSAGE } from "./siteUrl.js";
import { buildNewLeadNotice, buildNewLeadMessage, type Notifier } from "./telegram.js";
import { checkTheme, DEFAULT_THEME, failedChecks, injectThemeStyle, isDefaultTheme, parseTheme } from "../src/shared/theme.js";

/**
 * Serviço do site MM System Creator, independente do Painel Master. Tudo sob /marca:
 *  - /marca, /marca/sistemas ...  site público (build do Vite, com meta e 404 reais)
 *  - /marca/admin                 painel de edição (login próprio)
 *  - /marca/api/...               API (pública: projetos e contato; admin: exige sessão)
 */
export type Deps = { config: Config; db: Db; notify: Notifier; limiter?: RateLimiter; now?: () => number };

/* ----- validação (o zod é a primeira camada; os CHECK do SQL são a segunda) ----- */
const optionalUrl = z.string().trim().max(300).nullish().transform(v => (v ? v : null)).refine(v => v === null || isSafeSiteUrl(v), { message: SITE_URL_MESSAGE });
const technologies = z.array(z.string().trim().min(1).max(40)).max(12).transform(items => [...new Set(items)]);
const editable = {
  name: z.string().trim().min(1).max(120),
  tagline: z.string().trim().min(1).max(200),
  summary: z.string().trim().min(1).max(1200),
  stage: z.enum(["no_ar", "finalizado", "em_desenvolvimento", "experimental"]),
  externalUrl: optionalUrl,
  repoUrl: optionalUrl,
  technologies,
};
export const createProjectInput = z
  .object({
    slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use só letras minúsculas, números e hífen."),
    kind: z.enum(["system", "project"]),
    status: z.enum(["draft", "published"]).default("draft"),
    featured: z.boolean().default(false),
    ...editable,
  })
  .strict();
/** `.strict()`: mandar slug ou tipo na edição é recusado, em vez de ignorado em silêncio (formam a URL pública). */
export const updateProjectInput = z.object(editable).strict();
export const contactInput = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().max(254).email(),
  whatsapp: z.string().trim().max(24).regex(/^[0-9+()\-\s]*$/).optional().transform(v => (v ? v : undefined)),
  message: z.string().trim().min(10).max(2000),
  // Campo-isca (honeypot): pessoa nunca preenche, robô costuma preencher.
  website: z.string().max(200).optional(),
  // Autorização para a cópia completa ir ao Telegram. Ausente vale como NÃO autorizado.
  telegramConsent: z.boolean().optional().default(false),
});

const CONTACT_LIMIT = { windowMs: 30 * 60 * 1000, maxAttempts: 5 };
const HIT_LIMIT = { windowMs: 60 * 1000, maxAttempts: 60 };
/** Robôs e ferramentas óbvias não entram na contagem (é aproximada: quem finge ser navegador passa). */
const BOT_PATTERN = /bot|crawl|spider|slurp|headless|lighthouse|preview|monitor|uptime|curl|wget|python|axios|node-fetch|go-http|java\//i;
const idParam = z.coerce.number().int().positive();

/**
 * Express 4 não captura rejeição de rota async: o erro vira "unhandledRejection" e derruba o processo (Node 24).
 * Este envoltório encaminha a rejeição para next(error), que cai no tratador final (resposta 500 limpa).
 */
const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    fn(req, res, next).catch(next);
  };

function zodMessage(error: z.ZodError): string {
  const first = error.issues[0];
  return first ? `${first.path.join(".") || "entrada"}: ${first.message}` : "Entrada inválida.";
}

export function createApp(deps: Deps): { app: Express; repo: ReturnType<typeof createRepo>; auth: ReturnType<typeof createAuth> } {
  const { config, db, notify } = deps;
  const now = deps.now ?? Date.now;
  const limiter = deps.limiter ?? createRateLimiter(now);
  const repo = createRepo(db, now);
  const auth = createAuth({ db, config, limiter, now });

  const app = express();
  app.disable("x-powered-by");
  if (config.trustProxy) app.set("trust proxy", true);

  // Cabeçalhos de segurança em tudo (a CSP vale para o site e para o painel: só scripts e estilos do próprio site).
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader(
      "Content-Security-Policy",
      ["default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "font-src 'self'", "img-src 'self' data:", "connect-src 'self'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'", "form-action 'self'"].join("; "),
    );
    next();
  });
  // Prefixo do site: "/marca" (padrão) ou "" na raiz do domínio (SITE_BASE="/"). "mount" é o que o Express recebe.
  const base = config.base;
  const mount = base || "/";
  // noindex: SEMPRE no painel e na API; no resto, enquanto a indexação não for liberada (SITE_INDEXABLE=true). Páginas 404 também (ver o front).
  app.use(mount, (req, res, next) => {
    if (!config.indexable || req.path === "/admin" || req.path.startsWith("/admin/") || req.path === "/api" || req.path.startsWith("/api/")) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
    }
    next();
  });

  // robots.txt só na raiz do domínio (buscadores não leem um robots.txt dentro de /marca). Sempre responde: sem indexação, bloqueia tudo.
  if (!base) {
    app.get("/robots.txt", (_req, res) => {
      res.status(200).type("text/plain; charset=utf-8").set("Cache-Control", "no-cache").end(buildRobots({ indexable: config.indexable, origin: config.origin, base }));
    });
  }
  // sitemap.xml: só com a indexação liberada (sem ela, 404: nada é anunciado a buscadores). Sai do banco, só com itens publicados.
  app.get(`${base}/sitemap.xml`, (_req, res, next) => {
    if (!config.indexable) return next();
    res.status(200).type("application/xml; charset=utf-8").set("Cache-Control", "no-cache").end(buildSitemap(config.origin, base, repo.listPublishedForSitemap()));
  });

  app.get(`${base}/healthz`, (_req, res) => {
    try {
      db.prepare("SELECT 1").get();
      res.json({ ok: true });
    } catch {
      res.status(503).json({ ok: false });
    }
  });
  app.get(`${base}/version`, (_req, res) => res.json({ commit: config.commit }));

  // Corpo pequeno (64 kb) em tudo. SÓ o envio de imagem (base64, até ~8 MB) tem limite maior, e a sessão e a
  // origem são conferidas ANTES de ler o corpo grande: quem não está logado nunca faz o servidor ler 8 MB.
  const jsonSmall = express.json({ limit: "64kb" });
  const jsonUpload = express.json({ limit: "8mb" });
  const isImageUpload = (req: Request) => req.method === "POST" && /^\/admin\/projects\/\d+\/images$/.test(req.path);
  const api = express.Router();
  api.use((req, res, next) => {
    if (!isImageUpload(req)) return jsonSmall(req, res, next);
    auth.requireAdmin(req, res, () => auth.sameOriginJson(req, res, () => jsonUpload(req, res, next)));
  });
  api.use((req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    // JSON malformado ou grande demais vira 400/413 limpo.
    next();
  });

  /* ===== API pública ===== */
  api.get("/projects", (_req, res) => res.json({ projects: repo.listPublishedProjects() }));
  // Tema em vigor (público: são só cores). O servidor de desenvolvimento do front usa isto para mostrar o tema salvo.
  api.get("/theme", (_req, res) => res.json({ theme: repo.getTheme().theme }));

  // Contagem de visualizações (item 9 da auditoria). Sem cookie, sem IP gravado, sem user agent gravado: só soma 1 por
  // dia e página. O IP e o user agent são lidos apenas para limitar abuso (em memória) e para ignorar robôs óbvios.
  // Só conta páginas que existem (caminho conferido contra as rotas reais e os itens publicados): o caminho vem do
  // navegador e nunca é gravado se for inventado.
  api.post("/hit", (req, res) => {
    const parsed = z.object({ path: z.string().max(120) }).safeParse(req.body);
    const done = () => void res.status(204).end();
    if (!parsed.success || !parsed.data.path.startsWith("/")) return done();
    const userAgent = String(req.headers["user-agent"] ?? "");
    if (!userAgent || BOT_PATTERN.test(userAgent)) return done(); // navegador de verdade sempre se identifica
    if (!limiter.check(`site-hit:${req.ip ?? "unknown"}`, HIT_LIMIT).allowed) return done();
    const path = normalizeMarcaPath(parsed.data.path);
    if (resolveMarcaPage(path, slug => repo.getPublishedBySlug(slug)).status !== 200) return done();
    repo.recordPageview(path);
    done();
  });

  api.post("/contact", asyncHandler(async (req, res) => {
    const parsed = contactInput.safeParse(req.body);
    if (!parsed.success) return void res.status(400).json({ error: zodMessage(parsed.error) });
    const input = parsed.data;
    if (input.website) return void res.json({ ok: true }); // isca: finge sucesso, nada é gravado nem avisado
    const limit = limiter.check(`site-contact:${req.ip ?? "unknown"}`, CONTACT_LIMIT);
    if (!limit.allowed) {
      return void res.status(429).json({ error: `Muitos envios em pouco tempo. Tente de novo em ${Math.ceil((limit.retryAfterSeconds ?? 60) / 60)} minuto(s).` });
    }
    const result = repo.createLead({ name: input.name, email: input.email, whatsapp: input.whatsapp, message: input.message, telegramConsent: input.telegramConsent });
    // Grava primeiro, avisa depois: falha do Telegram nunca perde nem desfaz o contato.
    if (result.created) {
      const text = input.telegramConsent ? buildNewLeadMessage(result.lead) : buildNewLeadNotice({ id: result.lead.id, panelUrl: `${config.origin}${config.base}/admin/contatos` });
      void notify(text).catch(() => undefined);
    }
    res.json({ ok: true });
  }));

  /* ===== Login do painel ===== */
  api.post("/admin/login", auth.sameOriginJson, (req, res) => {
    const parsed = z.object({ email: z.string().trim().max(254), password: z.string().max(200) }).safeParse(req.body);
    if (!parsed.success) return void res.status(400).json({ error: "Informe e-mail e senha." });
    const result = auth.login(req.ip ?? "unknown", parsed.data.email, parsed.data.password);
    if (!result.ok) {
      if (result.status === 429) return void res.status(429).json({ error: `Muitas tentativas. Tente de novo em ${Math.ceil((result.retryAfterSeconds ?? 60) / 60)} minuto(s).` });
      return void res.status(401).json({ error: "E-mail ou senha inválidos." });
    }
    auth.setSessionCookie(res, result.token, result.expiresAt);
    repo.audit({ actor: result.admin.email, action: "admin.login" });
    res.json({ admin: { email: result.admin.email } });
  });
  api.post("/admin/logout", auth.sameOriginJson, (req, res) => {
    auth.destroySession(auth.readSessionToken(req));
    auth.clearSessionCookie(res);
    res.json({ ok: true });
  });

  /* ===== Painel (exige sessão; ações que mudam algo exigem JSON e origem) ===== */
  const admin = express.Router();
  admin.use(auth.requireAdmin, auth.sameOriginJson);
  const actor = (res: Response) => (res.locals.admin as { email: string }).email;
  const parseId = (req: Request, res: Response): number | null => {
    const id = idParam.safeParse(req.params.id);
    if (!id.success) {
      res.status(400).json({ error: "Identificador inválido." });
      return null;
    }
    return id.data;
  };

  admin.get("/me", (_req, res) => res.json({ admin: { email: actor(res) } }));

  // Contatos
  admin.get("/leads", (req, res) => {
    const status = z.enum(LEAD_STATUSES as unknown as [string, ...string[]]).optional().safeParse(req.query.status || undefined);
    const beforeId = idParam.optional().safeParse(req.query.beforeId || undefined);
    if (!status.success || !beforeId.success) return void res.status(400).json({ error: "Filtro inválido." });
    res.json({ leads: repo.listLeads({ status: status.data as never, beforeId: beforeId.data, limit: 50 }), counts: repo.countLeadsByStatus() });
  });
  admin.post("/leads/:id/status", (req, res) => {
    const id = parseId(req, res);
    if (id === null) return;
    const body = z.object({ status: z.enum(LEAD_STATUSES as unknown as [string, ...string[]]) }).safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: "Status inválido." });
    const lead = repo.getLead(id);
    if (!lead) return void res.status(404).json({ error: "Contato não encontrado." });
    repo.setLeadStatus(id, body.data.status as never);
    // Auditoria só com id e status: o conteúdo do contato (dado pessoal) nunca vai para o log.
    repo.audit({ actor: actor(res), action: "site_lead.status_changed", entityType: "site_lead", entityId: id, before: { status: lead.status }, after: { status: body.data.status } });
    res.json({ ok: true });
  });
  admin.delete("/leads/:id", (req, res) => {
    const id = parseId(req, res);
    if (id === null) return;
    const lead = repo.getLead(id);
    if (!lead) return void res.status(404).json({ error: "Contato não encontrado." });
    repo.deleteLead(id);
    repo.audit({ actor: actor(res), action: "site_lead.deleted", entityType: "site_lead", entityId: id, before: { status: lead.status } });
    res.json({ ok: true });
  });

  // Compromissos da Política (os lembretes saem de server/reminders.ts): "já apaguei a cópia no Telegram" e "pedido de dados".
  admin.post("/leads/:id/copy-deleted", (req, res) => {
    const id = parseId(req, res);
    if (id === null) return;
    if (!repo.getLead(id)) return void res.status(404).json({ error: "Contato não encontrado." });
    repo.markCopyDeleted(id);
    repo.audit({ actor: actor(res), action: "site_lead.copy_deleted", entityType: "site_lead", entityId: id });
    res.json({ ok: true });
  });
  admin.post("/leads/:id/data-request", (req, res) => {
    const id = parseId(req, res);
    if (id === null) return;
    const body = z.object({ on: z.boolean() }).safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: "Informe se o contato é um pedido de dados." });
    if (!repo.getLead(id)) return void res.status(404).json({ error: "Contato não encontrado." });
    repo.setDataRequest(id, body.data.on);
    repo.audit({ actor: actor(res), action: body.data.on ? "site_lead.data_request_marked" : "site_lead.data_request_cleared", entityType: "site_lead", entityId: id });
    res.json({ ok: true });
  });

  // Visualizações: totais por dia e por página nos últimos N dias (7, 30, 90 ou 365). Agregado, sem dado pessoal.
  admin.get("/stats", (req, res) => {
    const days = z.coerce.number().int().refine(n => [7, 30, 90, 365].includes(n)).safeParse(req.query.days ?? 30);
    if (!days.success) return void res.status(400).json({ error: "Período inválido." });
    res.json(repo.pageviewStats(days.data));
  });

  // Resumo (primeira tela do painel): contatos novos, prazos da semana e visitas dos últimos 7 dias, tudo de leitura.
  // Mesma sessão das demais rotas do painel; a consulta de contatos traz só nome/status/datas, sem o conteúdo pessoal.
  admin.get("/resumo", (_req, res) => {
    res.json(buildResumo({ now: now(), leads: repo.listLeadsForSummary(), pageviews: repo.pageviewStats(7) }));
  });

  // Tema: cores editáveis, SEMPRE conferidas contra o WCAG AA no servidor (o painel mostra a mesma conta, mas quem decide é aqui)
  admin.get("/theme", (_req, res) => {
    const current = repo.getTheme();
    res.json({ theme: current.theme, custom: current.custom, invalidStored: current.invalidStored, defaults: DEFAULT_THEME, checks: checkTheme(current.theme) });
  });
  admin.put("/theme", (req, res) => {
    const parsed = parseTheme(req.body);
    if (!parsed.ok) return void res.status(400).json({ error: parsed.error });
    const failures = failedChecks(parsed.theme);
    if (failures.length > 0) {
      // Nada é salvo. A lista diz exatamente quais combinações reprovaram.
      return void res.status(422).json({ error: `Estas cores deixam ${failures.length} combinação(ões) abaixo do mínimo de contraste (WCAG AA). Nada foi salvo.`, failures });
    }
    const before = repo.getTheme().theme;
    repo.saveTheme(parsed.theme);
    repo.audit({ actor: actor(res), action: "site_theme.updated", entityType: "site_theme", before, after: parsed.theme });
    res.json({ ok: true, theme: parsed.theme });
  });
  admin.delete("/theme", (_req, res) => {
    const before = repo.getTheme().theme;
    repo.resetTheme();
    repo.audit({ actor: actor(res), action: "site_theme.reset", entityType: "site_theme", before, after: DEFAULT_THEME });
    res.json({ ok: true, theme: DEFAULT_THEME, wasCustom: !isDefaultTheme(before) });
  });

  // Projetos
  admin.get("/projects", (_req, res) =>
    res.json({ projects: repo.listAllProjectsWithImages().map(project => ({ ...project, images: project.images.map(m => ({ id: m.id, base: m.fileBase, width: m.width, height: m.height, smallWidth: m.smallWidth, bytes: m.bytes, alt: m.alt })) })) }),
  );
  admin.post("/projects", (req, res) => {
    const parsed = createProjectInput.safeParse(req.body);
    if (!parsed.success) return void res.status(400).json({ error: zodMessage(parsed.error) });
    try {
      const created = repo.createProject(parsed.data);
      repo.audit({ actor: actor(res), action: "site_project.created", entityType: "site_project", entityId: created.id, after: created });
      res.status(201).json({ id: created.id });
    } catch (error) {
      if (error instanceof DuplicateSlugError) return void res.status(409).json({ error: error.message });
      throw error;
    }
  });
  admin.put("/projects/:id", (req, res) => {
    const id = parseId(req, res);
    if (id === null) return;
    const parsed = updateProjectInput.safeParse(req.body);
    if (!parsed.success) return void res.status(400).json({ error: zodMessage(parsed.error) });
    const before = repo.getProject(id);
    if (!before) return void res.status(404).json({ error: "Item não encontrado." });
    repo.updateProject(id, parsed.data);
    repo.audit({ actor: actor(res), action: "site_project.updated", entityType: "site_project", entityId: id, before, after: { ...before, ...parsed.data } });
    res.json({ ok: true });
  });
  admin.post("/projects/:id/status", (req, res) => {
    const id = parseId(req, res);
    if (id === null) return;
    const body = z.object({ status: z.enum(["draft", "published"]) }).safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: "Status inválido." });
    const before = repo.getProject(id);
    if (!before) return void res.status(404).json({ error: "Item não encontrado." });
    repo.setProjectStatus(id, body.data.status);
    repo.audit({ actor: actor(res), action: "site_project.status_changed", entityType: "site_project", entityId: id, before: { slug: before.slug, status: before.status }, after: { slug: before.slug, status: body.data.status } });
    res.json({ ok: true });
  });
  admin.post("/projects/:id/featured", (req, res) => {
    const id = parseId(req, res);
    if (id === null) return;
    const body = z.object({ featured: z.boolean() }).safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: "Valor inválido." });
    const before = repo.getProject(id);
    if (!before) return void res.status(404).json({ error: "Item não encontrado." });
    repo.setProjectFeatured(id, body.data.featured);
    repo.audit({ actor: actor(res), action: "site_project.featured_changed", entityType: "site_project", entityId: id, before: { slug: before.slug, featured: before.featured }, after: { slug: before.slug, featured: body.data.featured } });
    res.json({ ok: true });
  });
  admin.post("/projects/:id/move", (req, res) => {
    const id = parseId(req, res);
    if (id === null) return;
    const body = z.object({ direction: z.enum(["up", "down"]) }).safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: "Direção inválida." });
    const before = repo.getProject(id);
    if (!before) return void res.status(404).json({ error: "Item não encontrado." });
    const moved = repo.moveProject(id, body.data.direction);
    if (moved) repo.audit({ actor: actor(res), action: "site_project.moved", entityType: "site_project", entityId: id, after: { slug: before.slug, direction: body.data.direction } });
    res.json({ moved });
  });
  admin.delete("/projects/:id", (req, res) => {
    const id = parseId(req, res);
    if (id === null) return;
    const before = repo.getProject(id);
    if (!before) return void res.status(404).json({ error: "Item não encontrado." });
    const bases = repo.mediaBasesForProject(id); // pega os nomes antes: a exclusão do projeto apaga as linhas das imagens
    repo.deleteProject(id);
    for (const base of bases) removeImageFiles(config.mediaDir, base);
    repo.audit({ actor: actor(res), action: "site_project.deleted", entityType: "site_project", entityId: id, before, after: { imagesRemoved: bases.length } });
    res.json({ ok: true });
  });

  // Imagens do projeto. Envio: JSON { alt, data } com o arquivo em base64. O tipo é decidido pelos BYTES (nunca pelo nome).
  const uploadInput = z.object({ alt: z.string().trim().min(1, "Descreva a imagem (texto alternativo).").max(200), data: z.string().min(1).max(Math.ceil((MAX_UPLOAD_BYTES * 4) / 3) + 16) });
  const UPLOAD_LIMIT = { windowMs: 60 * 60 * 1000, maxAttempts: 40 };
  admin.post("/projects/:id/images", asyncHandler(async (req, res) => {
    const id = parseId(req, res);
    if (id === null) return;
    const body = uploadInput.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: zodMessage(body.error) });
    const project = repo.getProject(id);
    if (!project) return void res.status(404).json({ error: "Item não encontrado." });
    if (repo.countMedia(id) >= MAX_IMAGES_PER_PROJECT) return void res.status(400).json({ error: `Máximo de ${MAX_IMAGES_PER_PROJECT} imagens por item.` });
    const limit = limiter.check(`upload:${actor(res)}`, UPLOAD_LIMIT);
    if (!limit.allowed) return void res.status(429).json({ error: "Muitos envios de imagem em pouco tempo. Tente mais tarde." });
    try {
      const processed = await processImage(Buffer.from(body.data.data, "base64"));
      const base = newFileBase();
      writeImageFiles(config.mediaDir, base, processed);
      // Recontagem logo antes de gravar, em trecho síncrono: dois envios simultâneos passam pela checagem inicial
      // (o processamento da imagem é assíncrono), então só esta contagem impede passar de MAX_IMAGES_PER_PROJECT.
      if (repo.countMedia(id) >= MAX_IMAGES_PER_PROJECT) {
        removeImageFiles(config.mediaDir, base);
        return void res.status(400).json({ error: `Máximo de ${MAX_IMAGES_PER_PROJECT} imagens por item.` });
      }
      let media;
      try {
        media = repo.addMedia({ projectId: id, fileBase: base, width: processed.width, height: processed.height, smallWidth: processed.smallWidth, bytes: processed.bytes, alt: body.data.alt });
      } catch (error) {
        removeImageFiles(config.mediaDir, base); // não deixa arquivo órfão se a gravação no banco falhar
        throw error;
      }
      // Auditoria: nome-base, texto alternativo e tamanhos. Nunca o conteúdo binário.
      repo.audit({ actor: actor(res), action: "site_media.added", entityType: "site_media", entityId: media.id, after: { projectId: id, base, alt: media.alt, width: media.width, height: media.height, bytes: media.bytes } });
      res.status(201).json({ id: media.id, base });
    } catch (error) {
      if (error instanceof ImageError) return void res.status(400).json({ error: error.message });
      throw error;
    }
  }));
  const mediaOf = (req: Request, res: Response) => {
    const id = parseId(req, res);
    if (id === null) return null;
    const imageId = idParam.safeParse(req.params.imageId);
    const media = imageId.success ? repo.getMedia(imageId.data) : null;
    if (!media || media.projectId !== id) {
      res.status(404).json({ error: "Imagem não encontrada." });
      return null;
    }
    return media;
  };
  admin.put("/projects/:id/images/:imageId", (req, res) => {
    const media = mediaOf(req, res);
    if (!media) return;
    const body = z.object({ alt: z.string().trim().min(1, "Descreva a imagem (texto alternativo).").max(200) }).strict().safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: zodMessage(body.error) });
    repo.updateMediaAlt(media.id, body.data.alt);
    repo.audit({ actor: actor(res), action: "site_media.alt_changed", entityType: "site_media", entityId: media.id, before: { alt: media.alt }, after: { alt: body.data.alt } });
    res.json({ ok: true });
  });
  admin.post("/projects/:id/images/:imageId/move", (req, res) => {
    const media = mediaOf(req, res);
    if (!media) return;
    const body = z.object({ direction: z.enum(["up", "down"]) }).safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: "Direção inválida." });
    const moved = repo.moveMedia(media.id, body.data.direction);
    if (moved) repo.audit({ actor: actor(res), action: "site_media.moved", entityType: "site_media", entityId: media.id, after: { direction: body.data.direction } });
    res.json({ moved });
  });
  admin.delete("/projects/:id/images/:imageId", (req, res) => {
    const media = mediaOf(req, res);
    if (!media) return;
    repo.deleteMedia(media.id); // primeiro a linha; depois os arquivos (falha em apagar arquivo é registrada)
    removeImageFiles(config.mediaDir, media.fileBase);
    repo.audit({ actor: actor(res), action: "site_media.deleted", entityType: "site_media", entityId: media.id, before: { projectId: media.projectId, base: media.fileBase, alt: media.alt } });
    res.json({ ok: true });
  });

  api.use("/admin", admin);
  // Qualquer outra coisa sob /marca/api é 404 em JSON (nunca a página do site).
  api.use((_req, res) => res.status(404).json({ error: "Não encontrado." }));
  app.use(`${base}/api`, api);

  /* ===== Imagens (/marca/media) ===== */
  // Só aceita o nome que o servidor gera (32 hex + largura + .webp): nada de listar pasta, ler outro arquivo ou subir diretório.
  fs.mkdirSync(config.mediaDir, { recursive: true });
  const MEDIA_FILE = /^\/[0-9a-f]{32}-(800|1600)\.webp$/;
  app.use(`${base}/media`, (req, res, next) => (MEDIA_FILE.test(req.path) ? next() : void res.status(404).type("text/plain").end("Não encontrado")));
  app.use(`${base}/media`, express.static(config.mediaDir, { maxAge: "1y", immutable: true, index: false, redirect: false, dotfiles: "deny", fallthrough: false }));

  /* ===== Site público e painel (build do Vite) ===== */
  registerFront(app, config, repo);

  // Qualquer outro caminho: 404 simples (a página padrão do Express diria "Cannot GET ..." e revelaria a tecnologia).
  app.use((_req, res) => void res.status(404).type("text/plain").end("Não encontrado"));

  // Erro inesperado: resposta limpa, sem vazar detalhes.
  // O Express só reconhece tratador de erro com 4 parâmetros: o último precisa existir mesmo sem uso.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((error: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
    if (error.type === "entity.parse.failed") return void res.status(400).json({ error: "JSON inválido." });
    if (error.type === "entity.too.large") return void res.status(413).json({ error: "Corpo grande demais." });
    // express.static com fallthrough:false lança 404 para arquivo inexistente: responde 404 simples (nunca 500, nunca a página).
    if (error.status === 404) return void res.status(404).type("text/plain").end("Não encontrado");
    if (typeof error.status === "number" && error.status >= 400 && error.status < 500) return void res.status(error.status).json({ error: "Requisição inválida." });
    console.error("[site] erro inesperado:", error.message);
    res.status(500).json({ error: "Erro interno." });
  });

  return { app, repo, auth };
}

/** Serve o build do front: público com meta e 404 reais; painel em <prefixo>/admin. */
function registerFront(app: Express, config: Config, repo: ReturnType<typeof createRepo>) {
  const { distDir, base } = config;
  const mount = base || "/";
  const publicIndex = path.join(distDir, "index.html");
  const adminIndex = path.join(distDir, "admin.html");
  if (!fs.existsSync(publicIndex)) {
    console.warn(`[site] ${publicIndex} não existe: só a API está disponível (rode o build do front).`);
    return;
  }
  // O prefixo do build (Vite) e o do servidor precisam ser o MESMO: se diferirem, todo arquivo daria 404 sem explicação.
  // Recusa servir o front e diz o motivo (a API continua de pé).
  const builtHtml = fs.readFileSync(publicIndex, "utf-8");
  if (!builtHtml.includes(`="${base}/assets/`)) {
    console.error(`[site] ${publicIndex} foi gerado para outro prefixo (esperado "${base || "/"}"): refaça o build com o mesmo SITE_BASE. O front NÃO será servido.`);
    return;
  }
  // /marca/ (com barra no fim) vira /marca: uma URL só por página.
  app.use(mount, (req, res, next) => {
    const [pathname, query] = req.originalUrl.split("?");
    if (!pathname || pathname.length <= 1 || !pathname.endsWith("/")) return next();
    // Barras (ou contrabarras) repetidas no início viram uma só: "//evil.example/" não pode gerar "Location: //evil.example"
    // (URL sem protocolo = redirecionamento aberto para outro site).
    const clean = pathname.replace(/\/+$/, "").replace(/^[/\\]+/, "/") || "/";
    res.redirect(301, clean + (query ? `?${query}` : ""));
  });
  app.use(`${base}/assets`, express.static(path.join(distDir, "assets"), { maxAge: "1y", immutable: true, index: false, redirect: false, fallthrough: false }));
  // Os modelos HTML do build (index.html, admin.html) NUNCA saem crus pelo static: o index.html traz canônica de exemplo
  // e não leva tema; o painel só sai pela própria rota. Qualquer pedido direto a um .html é 404 simples.
  app.use(mount, (req, res, next) => (/\.html?$/i.test(req.path) ? void res.status(404).type("text/plain").end("Não encontrado") : next()));
  app.use(mount, express.static(distDir, { index: false, redirect: false, dotfiles: "deny" }));

  app.get(base ? [base, `${base}/*`] : "*", (req, res, next) => {
    try {
      const requestPath = normalizeMarcaPath(req.originalUrl);
      // Caminho RELATIVO ao prefixo ("/" é a home): é com ele que se decide painel, meta e 404.
      const route = base ? requestPath.slice(base.length) || "/" : requestPath;
      // Pedido de arquivo que o static não achou: 404 simples, não a página do site.
      if (path.extname(requestPath)) return void res.status(404).type("text/plain").end("Não encontrado");
      if (route === "/admin" || route.startsWith("/admin/")) {
        if (!fs.existsSync(adminIndex)) return void res.status(404).type("text/plain").end("Não encontrado");
        return void res.status(200).set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }).end(fs.readFileSync(adminIndex, "utf-8"));
      }
      const { status, meta } = resolveMarcaPage(route, slug => repo.getPublishedBySlug(slug));
      const template = fs.readFileSync(publicIndex, "utf-8");
      // O tema entra em TODA resposta pública (inclusive a página 404) e NUNCA no painel: o painel fica sempre nas cores padrão,
      // assim nenhum tema, por pior que seja, torna ilegível a tela usada para corrigi-lo.
      let page = meta ? injectMarcaMeta(template, requestPath, meta, config.origin) : stripCanonical(template);
      page = injectSocialImage(page, `${config.origin}${base}/img/og-image.jpg`);
      // Indexação liberada: só as páginas que existem entram. 404 continua com noindex (cabeçalho e meta), liberada ou não.
      if (config.indexable && status === 200) page = setRobotsMeta(page, "index, follow");
      else res.setHeader("X-Robots-Tag", "noindex, nofollow");
      const html = injectThemeStyle(page, repo.getTheme().theme);
      res.status(status).set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" }).end(html);
    } catch (error) {
      next(error);
    }
  });
}
