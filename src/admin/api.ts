import { withBase } from "../lib/base";
/**
 * Cliente da API do painel (/marca/api/admin). Sessão por cookie próprio (HttpOnly, definido pelo servidor).
 * Toda ação que muda algo vai como JSON com a origem do próprio site (o servidor confere os dois).
 */
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function request<T>(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
  const res = await fetch(withBase(`/api/admin${path}`), {
    method,
    credentials: "same-origin",
    headers: { Accept: "application/json", ...(method !== "GET" ? { "Content-Type": "application/json" } : {}) },
    body: body === undefined ? (method === "GET" ? undefined : "{}") : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(res.status, data.error ?? "Não foi possível concluir a ação.");
  return data as T;
}

export type Lead = {
  id: number; name: string; email: string; whatsapp: string | null; message: string; status: LeadStatus; createdAt: number;
  /** Compromissos da Política: quando a cópia no Telegram foi marcada como apagada e quando o contato foi marcado como pedido de dados (ms, ou null). */
  telegramCopyDeletedAt: number | null; dataRequestAt: number | null;
  /** Autorizou a cópia no Telegram? null = contato anterior à caixa de autorização. */
  telegramConsent: boolean | null;
};
export type LeadStatus = "new" | "in_progress" | "answered" | "archived";
/** Resumo inicial do painel (GET /resumo): contatos novos, prazos da semana e visitas dos últimos 7 dias. */
export type ResumoDeadline = { kind: "copy" | "data_request"; leadId: number; name: string; deadline: number; overdue: boolean };
export type Resumo = {
  generatedAt: number;
  newLeads: { count: number; items: Array<{ id: number; name: string; createdAt: number }> };
  deadlines: ResumoDeadline[];
  visits: { since: string; total: number; byDay: Array<{ day: string; views: number }>; topPages: Array<{ path: string; views: number }> };
};
export type Kind = "system" | "project";
export type Stage = "no_ar" | "finalizado" | "em_desenvolvimento" | "experimental";
export type AdminProject = {
  id: number; slug: string; kind: Kind; name: string; tagline: string; summary: string; stage: Stage; status: "draft" | "published";
  featured: boolean; externalUrl: string | null; repoUrl: string | null; technologies: string[]; images: AdminImage[];
};
export type AdminImage = { id: number; base: string; width: number; height: number; smallWidth: number; bytes: number; alt: string };
