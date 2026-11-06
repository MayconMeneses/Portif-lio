import { withBase } from "./base";
import { useEffect, useState } from "react";

export type Project = {
  slug: string;
  kind: "system" | "project";
  name: string;
  tagline: string;
  summary: string;
  stage: "no_ar" | "finalizado" | "em_desenvolvimento" | "experimental";
  featured: boolean;
  externalUrl: string | null;
  repoUrl: string | null;
  technologies: string[];
  images: ProjectImage[];
};
export type ProjectImage = { base: string; width: number; height: number; smallWidth: number; alt: string };

/** Atributos de uma <img> responsiva: duas larguras (srcset), proporção real (width/height) e texto alternativo. */
export function imageProps(image: ProjectImage, sizes: string) {
  return {
    src: withBase(`/media/${image.base}-800.webp`),
    srcSet: `${withBase(`/media/${image.base}-800.webp`)} ${image.smallWidth}w, ${withBase(`/media/${image.base}-1600.webp`)} ${image.width}w`,
    sizes,
    width: image.width,
    height: image.height,
    alt: image.alt,
  };
}

export const STAGE_LABEL: Record<Project["stage"], string> = {
  no_ar: "No ar",
  finalizado: "Finalizado",
  em_desenvolvimento: "Em desenvolvimento",
  experimental: "Experimental",
};

type State = { status: "loading" } | { status: "error" } | { status: "ready"; projects: Project[] };

/** Lê a lista publicada no serviço do site (/marca/api/projects). Uma chamada serve todas as páginas. */
export function useProjects(): State {
  const [state, setState] = useState<State>({ status: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    fetch(withBase("/api/projects"), { signal: controller.signal, headers: { Accept: "application/json" } })
      .then(async res => {
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as { projects?: Project[] };
        const projects = body.projects;
        if (!Array.isArray(projects)) throw new Error("formato");
        setState({ status: "ready", projects });
      })
      .catch(error => {
        if ((error as Error).name !== "AbortError") setState({ status: "error" });
      });
    return () => controller.abort();
  }, []);
  return state;
}
