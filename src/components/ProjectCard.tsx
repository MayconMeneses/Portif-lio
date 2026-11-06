import { Link } from "wouter";
import type { PointerEvent } from "react";
import { imageProps, STAGE_LABEL, type Project } from "../lib/api";
import { projectRoute } from "../lib/routes";

/** Estado sempre em texto (nunca só cor), com um ponto como apoio do estado real. */
export function StageBadge({ stage }: { stage: Project["stage"] }) {
  const live = stage === "no_ar" || stage === "finalizado";
  return (
    <span className="inline-flex items-center gap-2 text-sm font-medium text-ink-soft">
      <span aria-hidden="true" className="dot" style={{ background: live ? "var(--ok)" : "var(--warn)" }} />
      {STAGE_LABEL[stage]}
    </span>
  );
}

/** Borda que acende sob o cursor (feedback). Escreve variáveis CSS no cartão, sem re-renderizar. */
function trackPointer(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== "mouse") return;
  const rect = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`);
  event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`);
}

/** `heading`: nível real do título do cartão. Na listagem ele vem logo abaixo do h1 (h2); na home fica sob uma seção (h3). */
export function ProjectCard({ project, heading: Heading = "h3" }: { project: Project; heading?: "h2" | "h3" }) {
  return (
    // O cartão não tem padding: a imagem ocupa a largura inteira (sem conta de largura nem margem negativa) e o texto
    // fica num bloco interno com o espaçamento.
    <article className="spot flex flex-col rounded-m border border-line bg-bg-raised" onPointerMove={trackPointer}>
      {project.images[0] && (
        <img {...imageProps(project.images[0], "(min-width: 768px) 420px, 90vw")} loading="lazy" decoding="async" className="block w-full rounded-t-[9px] object-cover" style={{ aspectRatio: "16 / 9", height: "auto" }} />
      )}
      <div className="flex flex-1 flex-col gap-3 p-6">
        <StageBadge stage={project.stage} />
        <Heading className="h3">
          <Link href={projectRoute(project)} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">{project.name}</Link>
        </Heading>
        <p className="text-ink-soft">{project.tagline}</p>
        <ul className="mt-auto flex flex-wrap gap-2 pt-2" aria-label="Tecnologias">
          {project.technologies.slice(0, 5).map(tech => (
            <li key={tech} className="rounded-s border border-line px-2 py-0.5 font-mono text-sm text-ink-soft">{tech}</li>
          ))}
        </ul>
      </div>
    </article>
  );
}
