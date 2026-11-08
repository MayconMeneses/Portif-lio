import { Link } from "wouter";
import { WithProjects } from "../components/Async";
import { StageBadge } from "../components/ProjectCard";
import { sectionOf } from "../lib/routes";
import { contactRouteFor } from "../shared/contratar";
import { detailDescription } from "../shared/metaText";
import { usePageMeta } from "../lib/seo";
import { imageProps, type Project } from "../lib/api";
import NotFound from "./NotFound";

/** Caminho interno do Master (ex.: /comercial) abre na mesma aba; endereço externo, em nova aba. */
function linkProps(url: string) {
  return url.startsWith("/") ? { href: url } : { href: url, target: "_blank", rel: "noopener noreferrer" };
}

function Body({ project }: { project: Project }) {
  const section = sectionOf(project.kind);
  usePageMeta(`/${section}/${project.slug}`, { title: `${project.name} | MM System Creator`, description: detailDescription(project.tagline, project.summary) });
  const sectionLabel = project.kind === "system" ? "Sistemas" : "Projetos";
  return (
    <article>
      <p className="text-sm text-ink-soft">
        <Link href={`/${section}`} className="underline underline-offset-4">{sectionLabel}</Link> / {project.name}
      </p>
      <h1 className="h1 mt-4">{project.name}</h1>
      <p className="lead mt-3">{project.tagline}</p>
      <div className="mt-4"><StageBadge stage={project.stage} /></div>
      <p className="mt-8 max-w-2xl text-lg">{project.summary}</p>
      {project.images.length > 0 && (
        <ul className="mt-10 grid gap-4 sm:grid-cols-2" aria-label="Imagens do projeto">
          {project.images.map((image, index) => (
            <li key={image.base}>
              <img {...imageProps(image, "(min-width: 768px) 480px, 90vw")} loading={index === 0 ? "eager" : "lazy"} decoding="async" className="w-full rounded-m border border-line" />
            </li>
          ))}
        </ul>
      )}
      <h2 className="h3 mt-10">Tecnologias</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {project.technologies.map(t => <li key={t} className="rounded-s border border-line px-2.5 py-1 text-ink-soft">{t}</li>)}
      </ul>
      <div className="mt-10 flex flex-wrap gap-3">
        {project.externalUrl && <a className="btn btn-primary" {...linkProps(project.externalUrl)}>Abrir {project.name}</a>}
        {/* Caminho de contato em todo detalhe de projeto; sem "Abrir", ele vira a ação principal da página.
            Em sistema (já escolhido nesta página), o contato chega com a mensagem inicial preenchida. */}
        <Link href={project.kind === "system" ? contactRouteFor(project.slug) : "/contato"} className={project.externalUrl ? "btn btn-ghost" : "btn btn-primary"}>Falar sobre o {project.name}</Link>
        {project.repoUrl && (
          <a className="btn btn-ghost" {...linkProps(project.repoUrl)}>Ver código no GitHub<span className="sr-only"> (abre em nova aba)</span></a>
        )}
      </div>
    </article>
  );
}

export default function Detail({ kind, slug }: { kind: Project["kind"]; slug: string }) {
  return (
    <WithProjects>
      {projects => {
        const project = projects.find(p => p.slug === slug && p.kind === kind);
        return project ? <Body project={project} /> : <NotFound />;
      }}
    </WithProjects>
  );
}
