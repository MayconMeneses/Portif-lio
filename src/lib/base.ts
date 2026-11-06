/**
 * Prefixo do site em tempo de execução, vindo do `base` do Vite (variável SITE_BASE no build): "/marca" (padrão)
 * ou "" quando o site mora na raiz do domínio. Todo endereço absoluto do front passa por aqui (nada de "/marca" escrito).
 */
export const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
/** "/img/x.png" -> "/marca/img/x.png" (ou "/img/x.png" na raiz). */
export const withBase = (path: string) => `${BASE}${path}`;
