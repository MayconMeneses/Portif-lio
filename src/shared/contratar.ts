/**
 * Textos e regras da contratação (página /contratar e pré-preenchimento do contato). Módulo puro, compartilhado pelo
 * front e pelos testes, para a página e o formulário escreverem exatamente a mesma mensagem.
 */

/** Mensagem inicial do contato para um sistema. O usuário pode editar antes de enviar. */
export const hireMessage = (systemName: string) => `Olá! Tenho interesse em contratar o ${systemName}.`;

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
