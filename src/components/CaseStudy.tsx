import type { ReactNode } from "react";
import type { CaseStudy } from "../data/caseStudies";

/** Ficha técnica lateral: estado, stack e links. Empilha acima do texto no celular. */
function Facts({ study, stage, repo }: { study: CaseStudy; stage: ReactNode; repo: ReactNode }) {
  return (
    <aside aria-label="Ficha técnica" className="md:order-2">
      <dl className="grid gap-x-6 gap-y-4 border-t border-line pt-4 text-sm sm:grid-cols-2 md:grid-cols-1">
        <div><dt className="text-ink-soft">Estado</dt><dd className="mt-1 font-medium">{stage}</dd></div>
        {study.facts.map(f => (
          <div key={f.label}><dt className="text-ink-soft">{f.label}</dt><dd className="mt-1 font-medium">{f.value}</dd></div>
        ))}
        {repo && <div><dt className="text-ink-soft">Código</dt><dd className="mt-1 font-medium">{repo}</dd></div>}
      </dl>
    </aside>
  );
}

/** Estudo de caso: coluna de leitura de até 640px, seções curtas, ficha técnica ao lado no desktop. */
export function CaseStudyView({ study, stage, repo }: { study: CaseStudy; stage: ReactNode; repo: ReactNode }) {
  return (
    <div className="mt-14 grid gap-10 md:grid-cols-[minmax(0,640px)_15rem] md:justify-between md:gap-16">
      <Facts study={study} stage={stage} repo={repo} />
      <div className="md:order-1">
        {study.sections.map((section, index) => (
          <section key={section.id} aria-labelledby={`cs-${section.id}`} className={index === 0 ? "" : "mt-12"}>
            <h2 id={`cs-${section.id}`} className="h3">{section.title}</h2>
            <div className="mt-4 grid gap-4 leading-[1.7]">
              {section.items.map((item, i) => (
                <p key={i}>{item.head && <strong className="font-medium text-ink">{item.head} </strong>}<span className="text-ink-soft">{item.text}</span></p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
