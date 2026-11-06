/**
 * Endereços da vitrine (externalUrl e repoUrl) vão direto para <a href> no site público, então são a
 * superfície de XSS e de redirecionamento aberto desta fase. Aceita só:
 *  - `https:` absoluto, com host e sem usuário/senha embutidos;
 *  - caminho interno iniciado por UMA barra (`/comercial`), nunca `//host` (protocolo relativo) nem barra invertida.
 * Recusa `javascript:`, `data:`, `http:`, espaços e caracteres de controle.
 */
export function isSafeSiteUrl(value: string): boolean {
  if (value.length === 0 || value.length > 300) return false;
  // Rejeitar caracteres de controle é justamente o objetivo desta expressão.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f\s\\]/.test(value)) return false;
  if (value.startsWith("/")) return !value.startsWith("//");
  // `new URL("https:///host")` corrige as barras sozinho; aqui exige exatamente `https://` seguido do host.
  if (!/^https:\/\/[^/]/i.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.length > 0 && url.username === "" && url.password === "";
  } catch {
    return false;
  }
}

export const SITE_URL_MESSAGE = "Use um endereço que comece com https:// ou um caminho interno que comece com uma barra (/).";
