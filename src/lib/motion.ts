/** Preferência de movimento do sistema. Leitura única; quem anima decide o que fazer com ela. */
export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
