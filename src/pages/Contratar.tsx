import { Link } from "wouter";
import { WithProjects } from "../components/Async";
import { StageBadge } from "../components/ProjectCard";
import { PAGE_META, usePageMeta } from "../lib/seo";
import { contactRouteFor, salesCtaFor } from "../shared/contratar";

function SystemCard({ slug, name, tagline, stage }: { slug: string; name: string; tagline: string; stage: "no_ar" | "finalizado" | "em_desenvolvimento" | "experimental" }) {
  const salesCta = salesCtaFor(slug);
  return (
    // Uma linha por sistema: texto à esquerda, ações à direita. No celular, os botões descem e ocupam a largura do cartão.
    <li className="flex flex-col gap-5 rounded-m border border-line bg-bg-raised p-6 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-col gap-2">
        <StageBadge stage={stage} />
        <h2 className="h3">{name}</h2>
        <p className="text-ink-soft">{tagline}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row lg:shrink-0">
        {salesCta && (
          <a className="btn btn-primary" href={salesCta.href} target="_blank" rel="noopener noreferrer">
            {salesCta.label}<span className="sr-only"> (abre em nova aba)</span>
          </a>
        )}
        <Link className={salesCta ? "btn btn-ghost" : "btn btn-primary"} href={contactRouteFor(slug)}>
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
    <section aria-labelledby="titulo">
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
