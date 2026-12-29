import type { Db } from "./db.js";
import { transaction } from "./db.js";
import { SITE_PROJECTS_SEED, type SiteProjectKind, type SiteProjectStage } from "./seedData.js";
import { DEFAULT_THEME, failedChecks, parseTheme, type Theme } from "../src/shared/theme.js";
import { DATA_REQUEST_DAYS, DAY_MS, dayKeyBR, REMINDER_BEFORE_DAYS } from "../src/shared/prazos.js";

export type ProjectStatus = "draft" | "published";
export type LeadStatus = "new" | "in_progress" | "answered" | "archived";
export const LEAD_STATUSES: readonly LeadStatus[] = ["new", "in_progress", "answered", "archived"];
/** Só o que o Resumo do painel precisa: nome, status e as datas dos compromissos (nunca e-mail, WhatsApp ou mensagem). */
export type LeadSummary = { id: number; name: string; status: LeadStatus; createdAt: number; telegramCopyDeletedAt: number | null; dataRequestAt: number | null; telegramConsent: boolean | null };

/** Prazo de retenção dos contatos: 12 meses (decisão do dono, 2026-11-05). */
export const LEAD_RETENTION_MS = 365 * 24 * 60 * 60 * 1000;
export const PAGEVIEW_RETENTION_MS = 730 * 24 * 60 * 60 * 1000;
/** Mesmo e-mail com a mesma mensagem dentro desta janela conta como reenvio e não vira outro contato. */
export const LEAD_DUPLICATE_WINDOW_MS = 10 * 60 * 1000;

export type Project = {
  id: number; slug: string; kind: SiteProjectKind; name: string; tagline: string; summary: string; stage: SiteProjectStage;
  status: ProjectStatus; featured: boolean; sortOrder: number; externalUrl: string | null; repoUrl: string | null; technologies: string[];
  createdAt: number; updatedAt: number;
};
export type ProjectFields = Pick<Project, "name" | "tagline" | "summary" | "stage" | "externalUrl" | "repoUrl" | "technologies">;
export type NewProject = ProjectFields & Pick<Project, "slug" | "kind" | "status" | "featured">;

type Row = Record<string, unknown>;
const toProject = (row: Row): Project => ({
  id: row.id as number, slug: row.slug as string, kind: row.kind as SiteProjectKind, name: row.name as string, tagline: row.tagline as string,
  summary: row.summary as string, stage: row.stage as SiteProjectStage, status: row.status as ProjectStatus, featured: row.featured === 1,
  sortOrder: row.sort_order as number, externalUrl: (row.external_url as string | null) ?? null, repoUrl: (row.repo_url as string | null) ?? null,
  technologies: JSON.parse(row.technologies as string) as string[], createdAt: row.created_at as number, updatedAt: row.updated_at as number,
});

export type Media = { id: number; projectId: number; fileBase: string; width: number; height: number; smallWidth: number; bytes: number; alt: string; sortOrder: number; createdAt: number };
/** O que o público vê de cada imagem: nunca tamanho em bytes, data nem id interno. */
export type PublicImage = { base: string; width: number; height: number; smallWidth: number; alt: string };
const toPublicImage = (m: Media): PublicImage => ({ base: m.fileBase, width: m.width, height: m.height, smallWidth: m.smallWidth, alt: m.alt });

/** Lista branca do que sai na API pública: qualquer coluna nova fica de fora por padrão. */
export function toPublicProject(p: Project, images: PublicImage[] = []) {
  return { slug: p.slug, kind: p.kind, name: p.name, tagline: p.tagline, summary: p.summary, stage: p.stage, featured: p.featured, externalUrl: p.externalUrl, repoUrl: p.repoUrl, technologies: p.technologies, images };
}
export type PublicProject = ReturnType<typeof toPublicProject>;

/** Mesma ordem da vitrine pública: destaque primeiro, depois a ordem escolhida, depois o id. */
const ORDER = "ORDER BY featured DESC, sort_order ASC, id ASC";

export class DuplicateSlugError extends Error {
  constructor() {
    super("Já existe um item com este endereço (slug).");
  }
}

export function createRepo(db: Db, now: () => number = Date.now) {
  /* ===== Projetos ===== */
  const listAllProjects = (): Project[] => (db.prepare(`SELECT * FROM site_projects ${ORDER}`).all() as Row[]).map(toProject);
  const toMedia = (row: Row): Media => ({ id: row.id as number, projectId: row.project_id as number, fileBase: row.file_base as string, width: row.width as number, height: row.height as number, smallWidth: row.small_width as number, bytes: row.bytes as number, alt: row.alt as string, sortOrder: row.sort_order as number, createdAt: row.created_at as number });
  const listMedia = (projectId: number): Media[] => (db.prepare("SELECT * FROM site_media WHERE project_id = ? ORDER BY sort_order ASC, id ASC").all(projectId) as Row[]).map(toMedia);
  /** Uma consulta só para as imagens de vários projetos. */
  const mediaForProjects = (ids: number[]): Map<number, Media[]> => {
    const byProject = new Map<number, Media[]>();
    if (ids.length === 0) return byProject;
    const rows = db.prepare(`SELECT * FROM site_media WHERE project_id IN (${ids.map(() => "?").join(",")}) ORDER BY sort_order ASC, id ASC`).all(...ids) as Row[];
    for (const row of rows) {
      const media = toMedia(row);
      byProject.set(media.projectId, [...(byProject.get(media.projectId) ?? []), media]);
    }
    return byProject;
  };
  /** Só publicados: o filtro está na própria consulta, nunca no código que chama. Imagens de rascunho nunca saem aqui. */
  const listPublishedProjects = (kind?: SiteProjectKind): PublicProject[] => {
    const rows = (kind
      ? (db.prepare(`SELECT * FROM site_projects WHERE status = 'published' AND kind = ? ${ORDER}`).all(kind) as Row[])
      : (db.prepare(`SELECT * FROM site_projects WHERE status = 'published' ${ORDER}`).all() as Row[])
    ).map(toProject);
    const media = mediaForProjects(rows.map(project => project.id));
    return rows.map(project => toPublicProject(project, (media.get(project.id) ?? []).map(toPublicImage)));
  };
  /** Só o necessário para o sitemap: itens PUBLICADOS (slug, tipo e data da última edição). */
  const listPublishedForSitemap = (): Array<{ slug: string; kind: SiteProjectKind; updatedAt: number }> =>
    (db.prepare("SELECT slug, kind, updated_at FROM site_projects WHERE status = 'published' ORDER BY id").all() as Row[]).map(row => ({ slug: row.slug as string, kind: row.kind as SiteProjectKind, updatedAt: row.updated_at as number }));
  const getPublishedBySlug = (slug: string): PublicProject | null => {
    const row = db.prepare("SELECT * FROM site_projects WHERE slug = ? AND status = 'published'").get(slug) as Row | undefined;
    if (!row) return null;
    const project = toProject(row);
    return toPublicProject(project, listMedia(project.id).map(toPublicImage));
  };
  /** Painel: todos os itens (rascunhos incluídos) com as imagens de cada um. */
  const listAllProjectsWithImages = (): Array<Project & { images: Media[] }> => {
    const projects = listAllProjects();
    const media = mediaForProjects(projects.map(project => project.id));
    return projects.map(project => ({ ...project, images: media.get(project.id) ?? [] }));
  };
  const getProject = (id: number): Project | null => {
    const row = db.prepare("SELECT * FROM site_projects WHERE id = ?").get(id) as Row | undefined;
    return row ? toProject(row) : null;
  };
  const createProject = (input: NewProject): Project => {
    const top = (db.prepare("SELECT MAX(sort_order) AS top FROM site_projects").get() as { top: number | null }).top ?? 0;
    const t = now();
    try {
      const result = db
        .prepare("INSERT INTO site_projects (slug, kind, name, tagline, summary, stage, status, featured, sort_order, external_url, repo_url, technologies, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(input.slug, input.kind, input.name, input.tagline, input.summary, input.stage, input.status, input.featured ? 1 : 0, top + 1, input.externalUrl, input.repoUrl, JSON.stringify(input.technologies), t, t);
      return getProject(Number(result.lastInsertRowid))!;
    } catch (error) {
      if (/UNIQUE constraint failed: site_projects\.slug/.test((error as Error).message)) throw new DuplicateSlugError();
      throw error;
    }
  };
  const updateProject = (id: number, f: ProjectFields) =>
    void db.prepare("UPDATE site_projects SET name = ?, tagline = ?, summary = ?, stage = ?, external_url = ?, repo_url = ?, technologies = ?, updated_at = ? WHERE id = ?")
      .run(f.name, f.tagline, f.summary, f.stage, f.externalUrl, f.repoUrl, JSON.stringify(f.technologies), now(), id);
  const setProjectStatus = (id: number, status: ProjectStatus) => void db.prepare("UPDATE site_projects SET status = ?, updated_at = ? WHERE id = ?").run(status, now(), id);
  const setProjectFeatured = (id: number, featured: boolean) => void db.prepare("UPDATE site_projects SET featured = ?, updated_at = ? WHERE id = ?").run(featured ? 1 : 0, now(), id);
  const deleteProject = (id: number) => void db.prepare("DELETE FROM site_projects WHERE id = ?").run(id);

  /**
   * Sobe ou desce um item na ordem da vitrine, só dentro do mesmo grupo (destacados com destacados), porque
   * destacado sempre aparece antes. Renumera a lista inteira (1..n) numa transação. false = já está na ponta.
   */
  const moveProject = (id: number, direction: "up" | "down"): boolean =>
    transaction(db, () => {
      const rows = listAllProjects();
      const index = rows.findIndex(row => row.id === id);
      if (index < 0) return false;
      const neighbourIndex = direction === "up" ? index - 1 : index + 1;
      const neighbour = rows[neighbourIndex];
      if (!neighbour || neighbour.featured !== rows[index]!.featured) return false;
      // Troca por variável temporária (uma atribuição por desestruturação já virou "descer = no-op" uma vez).
      const ordered = [...rows];
      ordered[index] = neighbour;
      ordered[neighbourIndex] = rows[index]!;
      const t = now();
      ordered.forEach((row, position) => {
        if (row.sortOrder !== position + 1) db.prepare("UPDATE site_projects SET sort_order = ?, updated_at = ? WHERE id = ?").run(position + 1, t, row.id);
      });
      return true;
    });

  /** Semeia a vitrine SÓ com a tabela vazia: com qualquer linha não faz nada (nunca recria o que o dono excluiu). */
  const seedProjects = (): number => {
    const count = (db.prepare("SELECT COUNT(*) AS n FROM site_projects").get() as { n: number }).n;
    if (count > 0) return 0;
    for (const project of SITE_PROJECTS_SEED) {
      createProject({ slug: project.slug, kind: project.kind, name: project.name, tagline: project.tagline, summary: project.summary, stage: project.stage, status: "published", featured: project.featured, externalUrl: project.externalUrl, repoUrl: project.repoUrl, technologies: project.technologies });
    }
    return SITE_PROJECTS_SEED.length;
  };

  /* ===== Imagens ===== */
  const getMedia = (id: number): Media | null => {
    const row = db.prepare("SELECT * FROM site_media WHERE id = ?").get(id) as Row | undefined;
    return row ? toMedia(row) : null;
  };
  const countMedia = (projectId: number): number => (db.prepare("SELECT COUNT(*) AS n FROM site_media WHERE project_id = ?").get(projectId) as { n: number }).n;
  const addMedia = (input: { projectId: number; fileBase: string; width: number; height: number; smallWidth: number; bytes: number; alt: string }): Media => {
    const top = (db.prepare("SELECT MAX(sort_order) AS top FROM site_media WHERE project_id = ?").get(input.projectId) as { top: number | null }).top ?? 0;
    const result = db.prepare("INSERT INTO site_media (project_id, file_base, width, height, small_width, bytes, alt, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(input.projectId, input.fileBase, input.width, input.height, input.smallWidth, input.bytes, input.alt, top + 1, now());
    return getMedia(Number(result.lastInsertRowid))!;
  };
  const updateMediaAlt = (id: number, alt: string) => void db.prepare("UPDATE site_media SET alt = ? WHERE id = ?").run(alt, id);
  const deleteMedia = (id: number) => void db.prepare("DELETE FROM site_media WHERE id = ?").run(id);
  /** Nomes-base dos arquivos de um projeto (para apagar do disco antes de excluir o projeto). */
  const mediaBasesForProject = (projectId: number): string[] => listMedia(projectId).map(media => media.fileBase);
  /** Sobe ou desce uma imagem dentro do projeto (a primeira é a capa). Renumera 1..n numa transação. */
  const moveMedia = (id: number, direction: "up" | "down"): boolean =>
    transaction(db, () => {
      const media = getMedia(id);
      if (!media) return false;
      const rows = listMedia(media.projectId);
      const index = rows.findIndex(row => row.id === id);
      const neighbourIndex = direction === "up" ? index - 1 : index + 1;
      const neighbour = rows[neighbourIndex];
      if (!neighbour) return false;
      const ordered = [...rows];
      ordered[index] = neighbour;
      ordered[neighbourIndex] = rows[index]!;
      ordered.forEach((row, position) => {
        if (row.sortOrder !== position + 1) db.prepare("UPDATE site_media SET sort_order = ? WHERE id = ?").run(position + 1, row.id);
      });
      return true;
    });

  /* ===== Tema (Fase 5) ===== */
  const THEME_KEY = "theme";
  /**
   * Tema em vigor. É REVALIDADO a cada leitura (formato e contraste): um valor guardado que não passe (corrompido,
   * editado no banco à mão, ou reprovado por uma regra nova) nunca chega à página: volta o padrão e o problema é registrado.
   */
  const getTheme = (): { theme: Theme; custom: boolean; invalidStored: boolean } => {
    const row = db.prepare("SELECT value FROM site_settings WHERE key = ?").get(THEME_KEY) as { value: string } | undefined;
    if (!row) return { theme: DEFAULT_THEME, custom: false, invalidStored: false };
    try {
      const parsed = parseTheme(JSON.parse(row.value));
      if (parsed.ok && failedChecks(parsed.theme).length === 0) return { theme: parsed.theme, custom: true, invalidStored: false };
    } catch {
      // cai no aviso abaixo
    }
    console.error("[site] tema guardado inválido ou fora das regras de contraste: usando o padrão.");
    return { theme: DEFAULT_THEME, custom: false, invalidStored: true };
  };
  const saveTheme = (theme: Theme) =>
    void db.prepare("INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at")
      .run(THEME_KEY, JSON.stringify(theme), now());
  const resetTheme = () => void db.prepare("DELETE FROM site_settings WHERE key = ?").run(THEME_KEY);

  /* ===== Contatos ===== */
  type Lead = {
    id: number; name: string; email: string; whatsapp: string | null; message: string; status: LeadStatus; createdAt: number; updatedAt: number;
    /** Datas (ms) dos compromissos da Política: cópia no Telegram apagada, pedido de dados marcado e os lembretes já enviados. */
    telegramCopyDeletedAt: number | null; dataRequestAt: number | null; reminderCopySentAt: number | null; reminderRequestSentAt: number | null;
    /** Autorizou a cópia completa no Telegram? null = contato anterior à caixa (a cópia foi enviada). */
    telegramConsent: boolean | null;
  };
  const optNumber = (value: unknown): number | null => (value === null || value === undefined ? null : Number(value));
  const optBool = (value: unknown): boolean | null => (value === null || value === undefined ? null : Number(value) === 1);
  const toLead = (row: Row): Lead => ({
    telegramConsent: optBool(row.telegram_consent),
    id: row.id as number, name: row.name as string, email: row.email as string, whatsapp: (row.whatsapp as string | null) ?? null, message: row.message as string, status: row.status as LeadStatus, createdAt: row.created_at as number, updatedAt: row.updated_at as number,
    telegramCopyDeletedAt: optNumber(row.telegram_copy_deleted_at), dataRequestAt: optNumber(row.data_request_at), reminderCopySentAt: optNumber(row.reminder_copy_sent_at), reminderRequestSentAt: optNumber(row.reminder_request_sent_at),
  });

  /** Grava um contato. `created: false` quando é reenvio idêntico recente (nada é gravado). */
  const createLead = (input: { name: string; email: string; whatsapp?: string | null; message: string; telegramConsent?: boolean }, at = now()): { created: true; lead: Lead } | { created: false } => {
    const duplicate = db.prepare("SELECT id FROM site_leads WHERE email = ? AND message = ? AND created_at >= ?").get(input.email, input.message, at - LEAD_DUPLICATE_WINDOW_MS);
    if (duplicate) return { created: false };
    const result = db.prepare("INSERT INTO site_leads (name, email, whatsapp, message, telegram_consent, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'new', ?, ?)").run(input.name, input.email, input.whatsapp ?? null, input.message, input.telegramConsent === undefined ? null : Number(input.telegramConsent), at, at);
    return { created: true, lead: getLead(Number(result.lastInsertRowid))! };
  };
  const getLead = (id: number): Lead | null => {
    const row = db.prepare("SELECT * FROM site_leads WHERE id = ?").get(id) as Row | undefined;
    return row ? toLead(row) : null;
  };
  const listLeads = (filters: { status?: LeadStatus; beforeId?: number; limit?: number } = {}): Lead[] => {
    const where: string[] = [];
    const args: Array<string | number> = [];
    if (filters.status) { where.push("status = ?"); args.push(filters.status); }
    if (filters.beforeId) { where.push("id < ?"); args.push(filters.beforeId); }
    const limit = Math.min(filters.limit ?? 50, 200);
    return (db.prepare(`SELECT * FROM site_leads ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY id DESC LIMIT ${limit}`).all(...args) as Row[]).map(toLead);
  };
  const countLeadsByStatus = (): Record<LeadStatus, number> => {
    const counts = { new: 0, in_progress: 0, answered: 0, archived: 0 } as Record<LeadStatus, number>;
    for (const row of db.prepare("SELECT status, COUNT(*) AS n FROM site_leads GROUP BY status").all() as Array<{ status: LeadStatus; n: number }>) counts[row.status] = row.n;
    return counts;
  };
  /** Resumo do painel: contatos inteiros só nas colunas que a tela mostra (o conteúdo pessoal fica de fora da consulta). */
  const listLeadsForSummary = (): LeadSummary[] =>
    (db.prepare("SELECT id, name, status, created_at, telegram_copy_deleted_at, data_request_at, telegram_consent FROM site_leads ORDER BY id DESC").all() as Row[])
      .map(row => ({ id: row.id as number, name: row.name as string, status: row.status as LeadStatus, createdAt: row.created_at as number, telegramCopyDeletedAt: optNumber(row.telegram_copy_deleted_at), dataRequestAt: optNumber(row.data_request_at), telegramConsent: optBool(row.telegram_consent) }));
  const setLeadStatus = (id: number, status: LeadStatus) => void db.prepare("UPDATE site_leads SET status = ?, updated_at = ? WHERE id = ?").run(status, now(), id);
  const deleteLead = (id: number) => void db.prepare("DELETE FROM site_leads WHERE id = ?").run(id);
  /** Apaga os contatos com mais de 12 meses. Devolve quantos (nunca o conteúdo). */
  const purgeExpiredLeads = (at = now()): number => Number(db.prepare("DELETE FROM site_leads WHERE created_at < ?").run(at - LEAD_RETENTION_MS).changes);

  /* ===== Lembretes dos compromissos da Política (só datas e números; nunca o conteúdo do contato) ===== */
  /** O dono marcou "já apaguei" a cópia do contato no Telegram. Marcar de novo não muda a primeira data. */
  const markCopyDeleted = (id: number, at = now()) =>
    void db.prepare("UPDATE site_leads SET telegram_copy_deleted_at = COALESCE(telegram_copy_deleted_at, ?), updated_at = ? WHERE id = ?").run(at, at, id);
  /** Marca (ou desmarca, se foi engano) o contato como pedido de dados. Desmarcar também zera o lembrete já enviado. */
  const setDataRequest = (id: number, on: boolean, at = now()) => {
    if (on) db.prepare("UPDATE site_leads SET data_request_at = COALESCE(data_request_at, ?), updated_at = ? WHERE id = ?").run(at, at, id);
    else db.prepare("UPDATE site_leads SET data_request_at = NULL, reminder_request_sent_at = NULL, updated_at = ? WHERE id = ?").run(at, id);
  };
  /**
   * Contatos que já entraram na semana final dos 12 meses (a cópia no Telegram vence em 7 dias ou menos), ainda sem a
   * cópia marcada como apagada e sem lembrete enviado. Os que já passaram dos 12 meses ficam de fora: saem no expurgo.
   */
  const dueCopyReminders = (at = now()): Lead[] =>
    (db.prepare(
      "SELECT * FROM site_leads WHERE telegram_consent IS NOT 0 AND telegram_copy_deleted_at IS NULL AND reminder_copy_sent_at IS NULL AND created_at + ? <= ? AND created_at + ? > ? ORDER BY id",
    ).all(LEAD_RETENTION_MS - REMINDER_BEFORE_DAYS * DAY_MS, at, LEAD_RETENTION_MS, at) as Row[]).map(toLead);
  /**
   * Pedidos de dados marcados que chegaram ao dia 8 (uma semana antes dos 15 dias), ainda sem lembrete enviado e sem
   * resposta (status Respondido ou Arquivado conta como respondido). Marcado depois do dia 8: vale na próxima rodada.
   */
  const dueRequestReminders = (at = now()): Lead[] =>
    (db.prepare(
      "SELECT * FROM site_leads WHERE data_request_at IS NOT NULL AND reminder_request_sent_at IS NULL AND status NOT IN ('answered', 'archived') AND created_at + ? <= ? ORDER BY id",
    ).all((DATA_REQUEST_DAYS - REMINDER_BEFORE_DAYS) * DAY_MS, at) as Row[]).map(toLead);
  /** Só depois de o Telegram ACEITAR o aviso: se o envio falhar, o contato continua pendente e a próxima rodada tenta de novo. */
  const markReminderSent = (kind: "copy" | "request", ids: number[], at = now()) => {
    const column = kind === "copy" ? "reminder_copy_sent_at" : "reminder_request_sent_at"; // nome fixo, nunca vem de fora
    for (const id of ids) db.prepare(`UPDATE site_leads SET ${column} = ? WHERE id = ?`).run(at, id);
  };
  /** Contatos que o expurgo vai apagar agora, e se a cópia no Telegram já foi marcada como apagada (para o aviso do dia). */
  const expiringLeads = (at = now()): Array<{ id: number; createdAt: number; copyDeleted: boolean }> =>
    (db.prepare("SELECT id, created_at, telegram_copy_deleted_at, telegram_consent FROM site_leads WHERE created_at < ? ORDER BY id").all(at - LEAD_RETENTION_MS) as Row[])
      .map(row => ({ id: row.id as number, createdAt: row.created_at as number, copyDeleted: optBool(row.telegram_consent) === false || optNumber(row.telegram_copy_deleted_at) !== null }));

  /* ===== Visualizações (agregado, sem dado pessoal) ===== */
  /** Dia no fuso de Fortaleza (UTC-3, sem horário de verão): "AAAA-MM-DD". Mesma função do módulo de prazos. */
  const dayKey = dayKeyBR;
  /** Soma 1 à contagem do dia e da página. Só dia, caminho e contador; nada que identifique quem acessou. */
  const recordPageview = (path: string): void =>
    void db.prepare("INSERT INTO site_pageviews (day, path, views) VALUES (?, ?, 1) ON CONFLICT(day, path) DO UPDATE SET views = views + 1").run(dayKey(now()), path);
  /** Totais dos últimos `days` dias (incluindo hoje): por dia e por página. */
  const pageviewStats = (days: number) => {
    const since = dayKey(now() - (days - 1) * 24 * 60 * 60 * 1000);
    const byDay = db.prepare("SELECT day, SUM(views) AS views FROM site_pageviews WHERE day >= ? GROUP BY day ORDER BY day").all(since) as Array<{ day: string; views: number }>;
    const byPath = db.prepare("SELECT path, SUM(views) AS views FROM site_pageviews WHERE day >= ? GROUP BY path ORDER BY views DESC, path LIMIT 50").all(since) as Array<{ path: string; views: number }>;
    return { since, total: byDay.reduce((sum, row) => sum + Number(row.views), 0), byDay: byDay.map(r => ({ day: r.day, views: Number(r.views) })), byPath: byPath.map(r => ({ path: r.path, views: Number(r.views) })) };
  };
  /** Apaga contagens com mais de 24 meses. */
  const purgeOldPageviews = (at = now()): number => Number(db.prepare("DELETE FROM site_pageviews WHERE day < ?").run(dayKey(at - PAGEVIEW_RETENTION_MS)).changes);

  /* ===== Auditoria ===== */
  const audit = (entry: { actor: string; action: string; entityType?: string; entityId?: number; before?: unknown; after?: unknown }) =>
    void db.prepare("INSERT INTO audit_log (actor_email, action, entity_type, entity_id, before_json, after_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(entry.actor, entry.action, entry.entityType ?? null, entry.entityId ?? null, entry.before === undefined ? null : JSON.stringify(entry.before), entry.after === undefined ? null : JSON.stringify(entry.after), now());

  return {
    listAllProjects, listAllProjectsWithImages, listPublishedProjects, listPublishedForSitemap, getPublishedBySlug, getProject, createProject, updateProject, setProjectStatus, setProjectFeatured, deleteProject, moveProject, seedProjects,
    listMedia, getMedia, countMedia, addMedia, updateMediaAlt, deleteMedia, moveMedia, mediaBasesForProject,
    getTheme, saveTheme, resetTheme,
    createLead, getLead, listLeads, listLeadsForSummary, countLeadsByStatus, setLeadStatus, deleteLead, purgeExpiredLeads, markCopyDeleted, setDataRequest, dueCopyReminders, dueRequestReminders, markReminderSent, expiringLeads, recordPageview, pageviewStats, purgeOldPageviews, audit,
  };
}

export type Repo = ReturnType<typeof createRepo>;
