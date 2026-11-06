import path from "node:path";
import { parseSiteBase } from "../src/shared/base.js";

/**
 * Configuração do serviço do site MM System Creator. Tudo vem de variáveis de ambiente; nada de segredo
 * fica no código. Este serviço é independente do Painel Master: banco, login, Telegram e volume próprios.
 */
export type Config = {
  port: number;
  production: boolean;
  /** Pasta do volume: o arquivo do banco e (Fase 4) as imagens ficam aqui dentro. */
  dataDir: string;
  /** Imagens dos projetos (WebP regravado pelo servidor), dentro do mesmo volume do banco. */
  mediaDir: string;
  /** Build do front (pasta `dist` do Vite): site público e painel. */
  distDir: string;
  trustProxy: boolean;
  /** Origens extras aceitas nas ações do painel (o mesmo host da requisição sempre é aceito). */
  allowedOrigins: string[];
  sessionTtlMs: number;
  telegramBotToken: string;
  telegramChatId: string;
  commit: string;
  /** Prefixo do site: "/marca" (padrão) ou "" quando o site mora na raiz do domínio (SITE_BASE="/"). Sem barra no fim. */
  base: string;
  /** Origem pública usada em canônicas e Open Graph. VEM SÓ DA CONFIGURAÇÃO, nunca do cabeçalho Host da requisição. */
  origin: string;
  /** Libera a indexação por buscadores (SITE_INDEXABLE=true). Desligado por padrão: o site sai com noindex e robots.txt bloqueando tudo. */
  indexable: boolean;
};

const ORIGIN_PATTERN = /^https?:\/\/[a-z0-9.-]+(:\d+)?$/;

const num = (value: string | undefined, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

function parseOrigin(value: string | undefined, base: string): string {
  const raw = (value ?? "").trim().replace(/\/+$/, "");
  // Na raiz do domínio a origem NÃO tem padrão: o padrão (mmsystem.tech) é o do Painel Master e faria toda canônica
  // apontar para um endereço onde essas páginas não existem. Esquecer a variável derruba o boot, em vez de errar em silêncio.
  if (raw === "" && base === "") throw new Error('SITE_ORIGIN é obrigatório quando SITE_BASE="/" (ex.: https://www.mmsystem.tech).');
  if (raw === "") return "https://mmsystem.tech";
  if (!ORIGIN_PATTERN.test(raw)) throw new Error('SITE_ORIGIN inválido: use algo como "https://www.mmsystem.tech" (sem caminho).');
  return raw;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const production = env.NODE_ENV === "production";
  const base = parseSiteBase(env.SITE_BASE);
  return {
    port: num(env.PORT, 4414),
    production,
    dataDir: path.resolve(env.SITE_DATA_DIR || "data"),
    mediaDir: path.resolve(env.SITE_MEDIA_DIR || path.join(env.SITE_DATA_DIR || "data", "media")),
    distDir: path.resolve(env.SITE_DIST_DIR || "dist"),
    trustProxy: env.TRUST_PROXY === "true",
    allowedOrigins: (env.SITE_ALLOWED_ORIGINS ?? "").split(",").map(item => item.trim()).filter(Boolean),
    sessionTtlMs: num(env.SITE_SESSION_HOURS, 12) * 60 * 60 * 1000,
    telegramBotToken: env.SITE_TELEGRAM_BOT_TOKEN ?? "",
    telegramChatId: env.SITE_TELEGRAM_CHAT_ID ?? "",
    commit: env.GIT_COMMIT || "unknown",
    base,
    origin: parseOrigin(env.SITE_ORIGIN, base),
    indexable: env.SITE_INDEXABLE === "true",
  };
}
