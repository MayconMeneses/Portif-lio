import type { ReactNode } from "react";
import { PAGE_META, usePageMeta } from "../../lib/seo";

/** Mudou o texto de uma das páginas? Atualize a data (e a versão, se a mudança for relevante). */
const UPDATED = "29 de dezembro de 2026";
const VERSION = "2.0";

export type Item = { id: string; title: string; body: ReactNode };

/** Página de documento: título, data, índice por âncoras e seções numeradas. */
export function DocPage({ route, title, intro, items }: { route: "/privacidade" | "/termos"; title: string; intro: ReactNode; items: Item[] }) {
  usePageMeta(route, PAGE_META[route]);
  return (
    <article className="doc max-w-2xl">
      <h1 className="h1">{title}</h1>
      <p className="mt-3 text-sm text-ink-soft">Última atualização: {UPDATED}. Versão {VERSION}.</p>
      <p className="mt-4">{intro}</p>

      <nav aria-label="Neste documento" className="mt-6 rounded-m border border-line-strong p-4">
        <p className="text-sm font-medium">Neste documento</p>
        <ol className="mt-2 list-decimal pl-5 text-sm">
          {items.map(item => (
            <li key={item.id}><a href={`#${item.id}`} className="inline-block py-1 underline underline-offset-4">{item.title}</a></li>
          ))}
        </ol>
      </nav>

      {items.map((item, index) => (
        <section key={item.id} aria-labelledby={item.id}>
          <h2 id={item.id} style={{ scrollMarginTop: "6rem" }}>{index + 1}. {item.title}</h2>
          {item.body}
        </section>
      ))}
    </article>
  );
}
