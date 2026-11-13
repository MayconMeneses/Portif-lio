import { Link } from "wouter";
import { WithProjects } from "../components/Async";
import { CaseStudyView } from "../components/CaseStudy";
import { StageBadge } from "../components/ProjectCard";
import { CASE_STUDIES } from "../data/caseStudies";
import { sectionOf } from "../lib/routes";
import { contactRouteFor, salesCtaFor } from "../shared/contratar";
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
  const salesCta = project.kind === "system" ? salesCtaFor(project.slug) : null;
  const study = CASE_STUDIES[project.slug];
  const repo = project.repoUrl ? <a className="inline-flex min-h-11 items-center underline underline-offset-4" {...linkProps(project.repoUrl)}>GitHub<span className="sr-only"> (abre em nova aba)</span></a> : null;
  return (
    <article>
      <p className="text-sm text-ink-soft">
        <Link href={`/${section}`} className="inline-flex min-h-11 items-center underline underline-offset-4">{sectionLabel}</Link> / {project.name}
      </p>
      <h1 className="h1 mt-2">{project.name}</h1>
      <p className="lead mt-3">{project.tagline}</p>
      <div className="mt-4"><StageBadge stage={project.stage} /></div>
      <p className="mt-8 max-w-[640px] text-lg">{project.summary}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        {/* Ação primária do detalhe de sistema: o site de venda, quando existe. "Abrir" e o contato ficam secundários
            para não haver três botões primários competindo na mesma tela. */}
        {salesCta && (
          <a className="btn btn-primary" href={salesCta.href} target="_blank" rel="noopener noreferrer">
            {salesCta.label}<span className="sr-only"> (abre em nova aba)</span>
          </a>
        )}
        {project.externalUrl && <a className={salesCta ? "btn btn-ghost" : "btn btn-primary"} {...linkProps(project.externalUrl)}>Abrir {project.name}</a>}
        {/* Caminho de contato em todo detalhe de projeto; sem site de venda nem "Abrir", ele vira a ação principal
            da página. Em sistema (já escolhido nesta página), o contato chega com a mensagem inicial preenchida. */}
        <Link href={project.kind === "system" ? contactRouteFor(project.slug) : "/contato"} className={salesCta || project.externalUrl ? "btn btn-ghost" : "btn btn-primary"}>Falar sobre o {project.name}</Link>
        {project.repoUrl && (
          <a className="btn btn-ghost" {...linkProps(project.repoUrl)}>Ver código no GitHub<span className="sr-only"> (abre em nova aba)</span></a>
        )}
      </div>
      {project.images.length > 0 && (
        <ul className="mt-12 grid max-w-4xl gap-6" aria-label="Imagens do projeto">
          {project.images.map((image, index) => (
            <li key={image.base}>
              <img {...imageProps(image, "(min-width: 1024px) 896px, 94vw")} loading={index === 0 ? "eager" : "lazy"} decoding="async" className="w-full rounded-m border border-line" />
            </li>
          ))}
        </ul>
      )}
      {study ? (
        <CaseStudyView study={study} stage={<StageBadge stage={project.stage} />} repo={repo} />
      ) : (
        <>
          <h2 className="h3 mt-12">Tecnologias</h2>
          <p className="mt-3 max-w-[640px] text-ink-soft">{project.technologies.join(", ")}</p>
        </>
      )}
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
