import type { ReactNode } from "react";
import { useProjects, type Project } from "../lib/api";

/** Desenha carregando, erro e pronto. O erro diz o que fazer. */
export function WithProjects({ children }: { children: (projects: Project[]) => ReactNode }) {
  const state = useProjects();
  if (state.status === "loading") return <p role="status" className="text-ink-soft">Carregando…</p>;
  if (state.status === "error") {
    return (
      <div role="alert" className="rounded-m border border-line-strong p-6">
        <p className="font-medium">Não foi possível carregar a lista agora.</p>
        <p className="mt-1 text-ink-soft">Atualize a página em alguns instantes. Se continuar, tente mais tarde.</p>
      </div>
    );
  }
  return <>{children(state.projects)}</>;
}
