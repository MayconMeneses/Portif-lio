import { Link } from "wouter";
import { ABOUT, COMPANY, SERVICE_ITEMS, SERVICES, SOCIAL_LINKS, STACK } from "../data/company";
import { CircuitField } from "../components/CircuitField";
import { CodeReel } from "../components/CodeReel";
import { Decode } from "../components/Decode";
import { PhotoFrame } from "../components/PhotoFrame";
import { ProjectCard } from "../components/ProjectCard";
import { Reveal } from "../components/Reveal";
import { Typer } from "../components/Typer";
import { useProjects, type Project } from "../lib/api";
import { projectRoute } from "../lib/routes";
import { PAGE_META, usePageMeta } from "../lib/seo";

// Minúsculas porque a frase é "Desenvolvo ..." (referência estável: o efeito do Typer não reinicia).
const TYPED_SERVICES = SERVICES.map(service => service.toLowerCase());

function Services({ projects }: { projects: Project[] }) {
  return (
    <ul className="mt-8 grid gap-4 sm:grid-cols-2">
      {SERVICE_ITEMS.map((service, i) => {
        const example = projects.find(project => project.slug === service.example);
        return (
          <Reveal as="li" key={service.name} delay={i * 90} className="service flex flex-col gap-3 rounded-m border border-line px-6 py-6">
            <h3 className="h3">{service.name}</h3>
            <p className="text-ink-soft">{service.line}</p>
            {example && (
              <p className="mt-auto border-t border-line pt-4 text-sm text-ink-soft">
                <Link href={projectRoute(example)} className="inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4">
                  Exemplo: {example.name}
                </Link>
                <span className="block">{service.exampleNote}</span>
              </p>
            )}
          </Reveal>
        );
      })}
    </ul>
  );
}

function Projects({ projects }: { projects: Project[] }) {
  const featured = projects.find(p => p.featured) ?? projects[0];
  const rest = projects.filter(p => p !== featured);
  if (!featured) return <p className="text-ink-soft">Nenhum projeto publicado ainda.</p>;
  return (
    <div className="mt-8 grid gap-6 md:grid-cols-2">
      <Reveal delay={60} className="md:col-span-2">
        <div className="grid gap-6 md:grid-cols-[1.1fr_1fr]">
          <ProjectCard project={featured} />
          <div className="flex flex-col justify-center gap-4">
            <p className="text-lg text-ink-soft">{featured.summary}</p>
            <Link href={projectRoute(featured)} className="btn btn-ghost self-start">Saiba mais sobre {featured.name}</Link>
          </div>
        </div>
      </Reveal>
      {rest.map((project, i) => (
        <Reveal key={project.slug} delay={120 + i * 90}><ProjectCard project={project} /></Reveal>
      ))}
    </div>
  );
}

export default function Home() {
  usePageMeta("/", PAGE_META["/"]);
  const state = useProjects();
  const projects = state.status === "ready" ? state.projects : [];
  return (
    <>
      <section aria-labelledby="titulo" className="hero relative isolate">
        <CircuitField className="absolute inset-0 -z-10 h-full w-full" />
        <div className="grid items-center gap-10 md:grid-cols-[1.15fr_0.85fr]">
          <div>
            <p className="eyebrow">{COMPANY.brand}</p>
            <h1 id="titulo" className="h1 mt-3 max-w-3xl">
              <Decode text={`Sistemas criados por ${COMPANY.name}`} />
            </h1>
            <Typer prefix="Desenvolvo" items={TYPED_SERVICES} />
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/sistemas" className="btn btn-primary">Ver sistemas</Link>
              <Link href="/projetos" className="btn btn-ghost">Ver projetos</Link>
            </div>
          </div>
          <div className="mx-auto w-full max-w-[22rem] md:max-w-none md:justify-self-end">
            <PhotoFrame />
          </div>
        </div>
      </section>

      <CodeReel />

      <section aria-labelledby="fazemos" className="mt-28">
        <Reveal>
          <h2 id="fazemos" className="h2">O que desenvolvo</h2>
        </Reveal>
        <Services projects={projects} />
      </section>

      <section aria-labelledby="trabalhos" className="mt-28">
        <Reveal>
          <h2 id="trabalhos" className="h2">Sistemas e projetos</h2>
        </Reveal>
        {state.status === "loading" && <p role="status" className="mt-6 text-ink-soft">Carregando…</p>}
        {state.status === "error" && (
          <div role="alert" className="mt-6 rounded-m border border-line-strong p-6">
            <p className="font-medium">Não foi possível carregar a lista agora.</p>
            <p className="mt-1 text-ink-soft">Atualize a página em alguns instantes. Se continuar, tente mais tarde.</p>
          </div>
        )}
        {state.status === "ready" && <Projects projects={projects} />}
      </section>

      <section aria-labelledby="tecnologias" className="mt-28">
        <Reveal>
          <h2 id="tecnologias" className="h2">Tecnologias que uso</h2>
        </Reveal>
        <div className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {STACK.map((block, i) => (
            <Reveal key={block.group} delay={i * 80} className="border-t border-line pt-5">
              <h3 className="h3">{block.group}</h3>
              <ul className="mt-4 flex flex-wrap gap-2">
                {block.items.map(item => (
                  <li key={item} className="rounded-s border border-line px-2.5 py-1 font-mono text-sm text-ink-soft">{item}</li>
                ))}
              </ul>
            </Reveal>
          ))}
        </div>
      </section>

      <section aria-labelledby="quem" className="mt-28">
        <Reveal>
          <h2 id="quem" className="h2">Quem desenvolve</h2>
        </Reveal>
        <Reveal delay={80} className="mt-8 max-w-2xl">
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
                <a href={link.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">
                  {link.label}<span className="sr-only"> (abre em nova aba)</span>
                </a>
              </li>
            ))}
          </ul>
        </Reveal>
      </section>
    </>
  );
}
