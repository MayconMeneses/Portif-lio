/**
 * Textos e regras da contratação (página /contratar e pré-preenchimento do contato). Módulo puro, compartilhado pelo
 * front e pelos testes, para a página e o formulário escreverem exatamente a mesma mensagem.
 */

/** Texto exato do botão que abre o site de venda do sistema (pedido do dono, 2026-11-08). */
export const SALES_CTA_LABEL = "Conhecer mais ou contratar";

/**
 * CTA do site de venda para um slug de sistema, ou null quando o sistema não tem site de venda
 * (aí a página mostra só a opção de contato, sem inventar link). O botão abre em nova aba.
 */
export function salesCtaFor(slug: string): { label: string; href: string } | null {
  const href = SALES_SITE_BY_SYSTEM[slug];
  return href ? { label: SALES_CTA_LABEL, href } : null;
}

/** Mensagem inicial do contato para um sistema. O usuário pode editar antes de enviar. */
export const hireMessage = (systemName: string) => `Olá! Tenho interesse em contratar o ${systemName}.`;

import { SALES_SITE_BY_SYSTEM } from "../data/company.js";

/** Rota de contato já com o sistema escolhido (o nome do sistema é resolvido lá a partir da lista publicada). */
export const contactRouteFor = (slug: string) => `/contato?sistema=${encodeURIComponent(slug)}`;

/**
 * Mensagem a pré-preencher no formulário de contato, ou null quando não deve preencher:
 * sem sistema na URL, slug que não é de sistema publicado ou mensagem já escrita pelo usuário.
 */
export function prefillMessage(currentMessage: string, slug: string | null, systems: { slug: string; name: string }[]): string | null {
  if (!slug) return null;
  const system = systems.find(item => item.slug === slug);
  if (!system || currentMessage.trim() !== "") return null;
  return hireMessage(system.name);
}
