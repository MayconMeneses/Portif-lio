import { useEffect } from "react";
import { BASE } from "./base";

const FALLBACK_ORIGIN = "https://mmsystem.tech";

/**
 * Origem pública do site: a que o SERVIDOR já gravou na canônica do HTML inicial (SITE_ORIGIN do serviço). Assim o
 * front nunca diverge do servidor e o domínio não fica escrito em dois lugares. Sem canônica, usa o padrão.
 */
export function siteOrigin(): string {
  try {
    const href = document.head.querySelector('link[rel="canonical"]')?.getAttribute("href");
    return href ? new URL(href).origin : FALLBACK_ORIGIN;
  } catch {
    return FALLBACK_ORIGIN;
  }
}

/** Rota interna ("/", "/sistemas") para caminho público ("/marca" e "/marca/sistemas", ou "/" e "/sistemas" na raiz do domínio). */
export const publicPath = (route: string) => (route === "/" ? BASE || "/" : `${BASE}${route}`);
export const publicUrl = (route: string) => `${siteOrigin()}${publicPath(route)}`;

export type PageMeta = { title: string; description: string };

/** Título (até ~60 caracteres) e descrição (até ~155), únicos por página. */
export const PAGE_META: Record<string, PageMeta> = {
  "/": {
    title: "MM System Creator | Sistemas por Maycon Meneses",
    description: "Sistemas para restaurantes, produtores rurais e análise de dados, criados por Maycon Meneses em Croatá, Ceará.",
  },
  "/sistemas": {
    title: "Sistemas | MM System Creator",
    description: "Comandiva, para restaurantes, Tecnocel, para lojas de celular, e AgroPulso, caderno de campo digital para produtores rurais. Veja o que cada sistema faz.",
  },
  "/contato": {
    title: "Falar comigo | MM System Creator",
    description: "Conte o que você precisa para o seu sistema. Envie nome, e-mail e mensagem pelo formulário; respondo pelo contato informado.",
  },
  "/contratar": {
    title: "Contratar um sistema | MM System Creator",
    description: "Veja como contratar o Comandiva, o Tecnocel ou o AgroPulso: site de venda ou mensagem direta ao criador, Maycon Meneses.",
  },
  "/faq": {
    title: "Perguntas frequentes | MM System Creator",
    description: "Como pedir orçamento, estágio e venda dos sistemas, cobrança, prazo de resposta e atendimento remoto. Respostas diretas do autor.",
  },
  "/privacidade": {
    title: "Política de Privacidade | MM System Creator",
    description: "Quais dados o formulário de contato coleta, para que servem, onde ficam, por quanto tempo e como pedir a exclusão.",
  },
  "/termos": {
    title: "Termos de Uso do Site | MM System Creator",
    description: "Condições de uso do site da MM System Creator: informações dos projetos, links externos, propriedade e disponibilidade.",
  },
  "/projetos": {
    title: "Projetos | MM System Creator",
    description: "Projetos criados por Maycon Meneses, como o Dashboard Universal, que gera dashboards a partir de planilhas e dados geográficos.",
  },
};

function setMeta(selector: string, attr: string, value: string) {
  document.head.querySelector(selector)?.setAttribute(attr, value);
}

/** Atualiza título, descrição, canônica e compartilhamento. O servidor injeta o mesmo no HTML inicial. */
export function usePageMeta(route: string, meta: PageMeta | undefined) {
  useEffect(() => {
    if (!meta) {
      document.title = "Página não encontrada | MM System Creator";
      return;
    }
    const url = publicUrl(route);
    document.title = meta.title;
    setMeta('meta[name="description"]', "content", meta.description);
    setMeta('link[rel="canonical"]', "href", url);
    setMeta('meta[property="og:title"]', "content", meta.title);
    setMeta('meta[property="og:description"]', "content", meta.description);
    setMeta('meta[property="og:url"]', "content", url);
    setMeta('meta[name="twitter:title"]', "content", meta.title);
    setMeta('meta[name="twitter:description"]', "content", meta.description);
  }, [route, meta]);
}
