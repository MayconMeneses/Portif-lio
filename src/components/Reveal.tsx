import { useEffect, useRef, type CSSProperties, type ElementType, type ReactNode } from "react";

/**
 * Entrada na rolagem: o bloco aparece subindo uns pixels quando entra na tela (hierarquia:
 * o olho recebe uma coisa por vez). IntersectionObserver, sem ouvinte de scroll. A classe
 * .reveal só esconde se o JavaScript rodou (html.js), então sem script o conteúdo fica visível.
 * Movimento reduzido: o CSS mostra tudo na hora.
 */
export function Reveal({ as: Tag = "div", delay = 0, className = "", children }: { as?: ElementType; delay?: number; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          node.classList.add("in");
          observer.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={`reveal ${className}`} style={{ "--d": `${delay}ms` } as CSSProperties}>
      {children}
    </Tag>
  );
}
