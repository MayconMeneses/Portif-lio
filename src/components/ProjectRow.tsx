import { Link } from "wouter";
import { StageBadge } from "./ProjectCard";
import type { Project } from "../lib/api";
import { projectRoute } from "../lib/routes";

/** Uma linha do índice: nome, o problema em uma frase, estado e duas ou três tecnologias em texto corrido. A linha toda é o link. */
export function ProjectRow({ project }: { project: Project }) {
  const tech = project.technologies.slice(0, 3).join(", ");
  return (
    <li className="relative border-b border-line py-6 hover:bg-white/[0.03]">
      <div className="grid gap-x-8 gap-y-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <h2 className="h3">
          <Link href={projectRoute(project)} className="underline-offset-4 after:absolute after:inset-0 hover:underline focus-visible:after:outline-3 focus-visible:after:outline-accent">{project.name}</Link>
        </h2>
        <div className="sm:text-right"><StageBadge stage={project.stage} /></div>
        <p className="max-w-[60ch] text-ink-soft sm:col-span-2">{project.tagline}</p>
        {tech && <p className="text-sm text-ink-soft sm:col-span-2"><span className="sr-only">Tecnologias: </span>{tech}</p>}
      </div>
    </li>
  );
}
