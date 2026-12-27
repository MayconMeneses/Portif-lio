import type { CaseStudy } from "../data/caseStudies";

/**
 * Estudo de caso no layout atual do detalhe: ficha curta e seções empilhadas na mesma coluna do resumo (max-w-2xl),
 * com os mesmos estilos de título (h3) e texto (ink-soft) do resto da página.
 */
export function CaseStudyView({ study }: { study: CaseStudy }) {
  return (
    <div className="mt-10 max-w-2xl">
      <dl className="grid gap-x-6 gap-y-3 border-t border-line pt-4 text-sm sm:grid-cols-2">
        {study.facts.map(f => (
          <div key={f.label}><dt className="text-ink-soft">{f.label}</dt><dd className="mt-1 font-medium">{f.value}</dd></div>
        ))}
      </dl>
      {study.sections.map(section => (
        <section key={section.id} aria-labelledby={`cs-${section.id}`} className="mt-10">
          <h2 id={`cs-${section.id}`} className="h3">{section.title}</h2>
          <div className="mt-3 grid gap-3 leading-relaxed">
            {section.items.map((item, i) => (
              <p key={i}>{item.head && <strong className="font-medium">{item.head} </strong>}<span className="text-ink-soft">{item.text}</span></p>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
