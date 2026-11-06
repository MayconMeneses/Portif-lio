/**
 * Meta descrição de uma página de detalhe. Módulo puro, compartilhado pelo servidor (HTML cru) e pelo front, para os
 * dois escreverem exatamente o mesmo texto. Parte do subtítulo e completa com o resumo, sem passar de ~155 caracteres
 * e sem cortar palavra no meio.
 */
export const META_DESCRIPTION_MAX = 155;

export function detailDescription(tagline: string, summary: string): string {
  const head = tagline.trim().replace(/[.\s]+$/, "");
  const full = summary.trim() ? `${head}. ${summary.trim().replace(/\s+/g, " ")}` : head;
  if (full.length <= META_DESCRIPTION_MAX) return full;
  const cut = full.slice(0, META_DESCRIPTION_MAX - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const safe = lastSpace > 80 ? cut.slice(0, lastSpace) : cut;
  return `${safe.replace(/[,;:\s]+$/, "")}…`;
}
