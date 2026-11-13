import { Link } from "wouter";
import type { ReactNode } from "react";
import { ABOUT, COMPANY, SERVICE_ITEMS, SOCIAL_LINKS, STACK } from "../data/company";
import { CodeReel } from "../components/CodeReel";
import { PhotoFrame } from "../components/PhotoFrame";
import { StageBadge } from "../components/ProjectCard";
import { Reveal } from "../components/Reveal";
import { useProjects, type Project } from "../lib/api";
import { projectRoute } from "../lib/routes";
import { PAGE_META, usePageMeta } from "../lib/seo";

/** Seção editorial: título numa coluna estreita à esquerda, conteúdo numa coluna de leitura (até 40rem = 680 px). */
function Section({ id, title, className = "", children }: { id: string; title: string; className?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={`grid gap-x-12 gap-y-5 md:grid-cols-[10rem_minmax(0,1fr)] ${className}`}>
      <h2 id={id} className="h2 md:pt-1">{title}</h2>
      <div className="min-w-0 max-w-[40rem]">{children}</div>
    </section>
  );
}

function Services({ projects }: { projects: Project[] }) {
  return (
    <ul className="border-t border-line">
      {SERVICE_ITEMS.map(service => {
        const example = projects.find(project => project.slug === service.example);
        return (
          <li key={service.name} className="border-b border-line py-6">
            <h3 className="h3">{service.name}</h3>
            <p className="mt-2 text-ink-soft">{service.line}</p>
            {example && (
              <p className="mt-2 text-sm text-ink-soft">
                <Link href={projectRoute(example)} className="inline-flex min-h-11 items-center font-medium text-accent underline underline-offset-4">
                  Exemplo: {example.name}
                </Link>
                <span className="block">{service.exampleNote}</span>
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function ProjectList({ projects }: { projects: Project[] }) {
  if (projects.length === 0) return <p className="text-ink-soft">Nenhum projeto publicado ainda.</p>;
  return (
    <ul className="border-t border-line">
      {projects.map(project => (
        <li key={project.slug} className="relative border-b border-line py-5 hover:bg-white/[0.03]">
          <h3 className="h3">
            <Link href={projectRoute(project)} className="inline-flex min-h-11 items-center underline-offset-4 after:absolute after:inset-0 hover:underline focus-visible:after:outline-3 focus-visible:after:outline-accent">{project.name}</Link>
          </h3>
          <p className="mt-2 text-ink-soft">{project.tagline}</p>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-soft">
            <StageBadge stage={project.stage} />
            <span><span className="sr-only">Tecnologias: </span>{project.technologies.slice(0, 3).join(", ")}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  usePageMeta("/", PAGE_META["/"]);
  const state = useProjects();
  const projects = state.status === "ready" ? state.projects : [];
  return (
    <>
      <section aria-labelledby="titulo" className="hero">
        <div className="grid items-center gap-10 md:grid-cols-[minmax(0,1fr)_17rem] md:gap-16">
          <div>
            <h1 id="titulo" className="h1 max-w-[14ch]">Sistemas criados por {COMPANY.name}</h1>
            <p className="lead mt-6">
              Desenvolvo sistemas web de ponta a ponta: banco de dados, servidor, interface e cobrança. O Comandiva, sistema para restaurantes, já está no ar.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/sistemas" className="btn btn-primary">Ver sistemas</Link>
              <Link href="/projetos" className="btn btn-ghost">Ver projetos</Link>
            </div>
          </div>
          <div className="w-full max-w-[17rem] md:justify-self-end">
            <PhotoFrame />
          </div>
        </div>
      </section>

      <CodeReel />

      <Section id="fazemos" title="O que desenvolvo" className="mt-24">
        <Reveal><Services projects={projects} /></Reveal>
      </Section>

      <Section id="trabalhos" title="Sistemas e projetos" className="mt-32">
        {state.status === "loading" && <p role="status" className="text-ink-soft">Carregando…</p>}
        {state.status === "error" && (
          <div role="alert" className="rounded-m border border-line-strong p-6">
            <p className="font-medium">Não foi possível carregar a lista agora.</p>
            <p className="mt-1 text-ink-soft">Atualize a página em alguns instantes. Se continuar, tente mais tarde.</p>
          </div>
        )}
        {state.status === "ready" && <Reveal><ProjectList projects={projects} /></Reveal>}
      </Section>

      <Section id="tecnologias" title="Tecnologias" className="mt-20">
        <dl className="space-y-5">
          {STACK.map(block => (
            <div key={block.group}>
              <dt className="font-medium">{block.group}</dt>
              <dd className="mt-1 text-ink-soft">{block.items.join(", ")}.</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="quem" title="Quem desenvolve" className="mt-28">
        <p className="text-lg">
          <strong className="font-semibold">{COMPANY.name}</strong>, {ABOUT.role.toLowerCase()} em {COMPANY.place}.
        </p>
        <ul className="mt-4 space-y-3 text-ink-soft">
          {ABOUT.lines.map(line => <li key={line}>{line}</li>)}
        </ul>
        <div className="mt-8">
          <Link href="/contato" className="btn btn-primary">Falar comigo</Link>
        </div>
        <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-1">
          {SOCIAL_LINKS.map(link => (
            <li key={link.href}>
              <a href={link.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-medium text-accent underline underline-offset-4">
                {link.label}<span className="sr-only"> (abre em nova aba)</span>
              </a>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
