import type { Project } from "./api";

export const sectionOf = (kind: Project["kind"]) => (kind === "system" ? "sistemas" : "projetos");
export const projectRoute = (project: Project) => `/${sectionOf(project.kind)}/${project.slug}`;
