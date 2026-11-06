import { withBase } from "./base";

/**
 * Avisa o servidor que uma página foi aberta (contagem de visualizações, sem cookie e sem identificador).
 * Envia só o caminho da página. Falha em silêncio: a medição nunca atrapalha quem navega.
 */
export function sendHit(route: string): void {
  try {
    void fetch(withBase("/api/hit"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: route }),
      keepalive: true,
      credentials: "omit",
    }).catch(() => undefined);
  } catch {
    /* sem rede ou navegador antigo: ignora */
  }
}
