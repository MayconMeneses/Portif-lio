import { WithProjects } from "../components/Async";
import { ProjectRow } from "../components/ProjectRow";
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
      <div className="mt-10 max-w-3xl">
        <WithProjects>
          {projects => {
            const list = projects.filter(p => p.kind === kind);
            if (list.length === 0) return <p className="text-ink-soft">{copy.empty}</p>;
            return <ul className="border-t border-line">{list.map(p => <ProjectRow key={p.slug} project={p} />)}</ul>;
          }}
        </WithProjects>
      </div>
    </>
  );
}
