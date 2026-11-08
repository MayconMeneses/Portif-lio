import { Link } from "wouter";
import { WithProjects } from "../components/Async";
import { StageBadge } from "../components/ProjectCard";
import { SALES_SITE_BY_SYSTEM } from "../data/company";
import { PAGE_META, usePageMeta } from "../lib/seo";
import { contactRouteFor } from "../shared/contratar";

function SystemCard({ slug, name, tagline, stage }: { slug: string; name: string; tagline: string; stage: "no_ar" | "finalizado" | "em_desenvolvimento" | "experimental" }) {
  const salesUrl = SALES_SITE_BY_SYSTEM[slug];
  return (
    <li className="rounded-m border border-line p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="h3">{name}</h2>
        <StageBadge stage={stage} />
      </div>
      <p className="mt-1 text-ink-soft">{tagline}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        {salesUrl && (
          <a className="btn btn-primary" href={salesUrl} target="_blank" rel="noopener noreferrer">
            Conhecer e contratar<span className="sr-only"> (abre em nova aba)</span>
          </a>
        )}
        <Link className={salesUrl ? "btn btn-ghost" : "btn btn-primary"} href={contactRouteFor(slug)}>
          Mandar mensagem ao criador
        </Link>
      </div>
    </li>
  );
}

/** Escolha do sistema e, para cada um, as formas de contratar. Os dados vêm da lista publicada (API do site). */
export default function Contratar() {
  usePageMeta("/contratar", PAGE_META["/contratar"]);
  return (
    <section aria-labelledby="titulo" className="max-w-2xl">
      <h1 id="titulo" className="h1">Contratar um sistema</h1>
      <p className="lead mt-4">Escolha um sistema e veja as formas de contratar: pelo site de venda, quando existe, ou mandando uma mensagem direta para mim.</p>
      <WithProjects>
        {projects => {
          const systems = projects.filter(project => project.kind === "system");
          return systems.length === 0 ? (
            <p role="status" className="mt-10 text-ink-soft">Nenhum sistema disponível para contratar agora.</p>
          ) : (
            <ul className="mt-10 grid gap-4" aria-label="Sistemas disponíveis">
              {systems.map(system => (
                <SystemCard key={system.slug} slug={system.slug} name={system.name} tagline={system.tagline} stage={system.stage} />
              ))}
            </ul>
          );
        }}
      </WithProjects>
    </section>
  );
}
