import { WithProjects } from "../components/Async";
import { ProjectCard } from "../components/ProjectCard";
import { Reveal } from "../components/Reveal";
import { PAGE_META, usePageMeta } from "../lib/seo";
import type { Project } from "../lib/api";

const COPY = {
  system: { route: "/sistemas", title: "Sistemas", empty: "Nenhum sistema publicado ainda." },
  project: { route: "/projetos", title: "Projetos", empty: "Nenhum projeto publicado ainda." },
} as const;

export default function Listing({ kind }: { kind: Project["kind"] }) {
  const copy = COPY[kind];
  usePageMeta(copy.route, PAGE_META[copy.route]);
  return (
    <>
      <h1 className="h1">{copy.title}</h1>
      <div className="mt-10">
        <WithProjects>
          {projects => {
            const list = projects.filter(p => p.kind === kind);
            if (list.length === 0) return <p className="text-ink-soft">{copy.empty}</p>;
            return <div className="grid gap-6 sm:grid-cols-2">{list.map((p, i) => <Reveal key={p.slug} delay={i * 90}><ProjectCard project={p} heading="h2" /></Reveal>)}</div>;
          }}
        </WithProjects>
      </div>
    </>
  );
}
