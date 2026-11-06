/**
 * Prefixo de endereço do site (Fase 6-0). Módulo PURO compartilhado: o Vite (build), o servidor (execução) e os testes
 * leem o valor pela MESMA função, para nunca divergirem.
 *
 *  - ausente ou vazio  -> "/marca" (padrão: tudo o que já foi testado continua igual)
 *  - "/"               -> raiz do domínio (valor interno: "")
 *  - "/palavra"        -> esse prefixo
 * "/" e não "" para a raiz: no PowerShell antigo, definir uma variável como '' a APAGA, e o site voltaria a /marca sem avisar.
 */
export const DEFAULT_SITE_BASE = "/marca";

/** Devolve o prefixo SEM barra final ("/marca" ou "" para a raiz). Valor inválido lança erro (o serviço não sobe). */
export function parseSiteBase(value: string | undefined | null): string {
  const raw = (value ?? "").trim();
  if (raw === "") return DEFAULT_SITE_BASE;
  if (raw === "/") return "";
  if (!/^\/[a-z0-9-]+$/.test(raw)) {
    throw new Error(`SITE_BASE inválido: use "/" (raiz) ou um prefixo como "/marca" (letras minúsculas, números e hífen, sem barra no fim).`);
  }
  return raw;
}

/** Valor para o `base` do Vite (sempre com barra no fim). */
export const viteBase = (base: string) => `${base}/`;
