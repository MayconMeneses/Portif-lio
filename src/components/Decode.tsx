import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "../lib/motion";

const GLYPHS = "01<>/\\{}[]#$%&*+=?";

/**
 * Título que se "decodifica" ao carregar: os caracteres embaralham e assentam da esquerda
 * para a direita. Motivo: contar que o texto é gerado por máquina, num gesto só (cerca de 0,9 s).
 * Acessibilidade: o leitor de tela lê o texto verdadeiro (sr-only); a camada animada é aria-hidden.
 * Movimento reduzido: o texto aparece pronto. Sem estado do React (escreve direto no nó).
 */
export function Decode({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node || prefersReducedMotion()) return;
    const total = 900;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / total);
      const settled = Math.floor(progress * text.length);
      let out = "";
      for (let i = 0; i < text.length; i++) {
        const ch = text[i]!;
        out += i < settled || ch === " " ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      }
      node.textContent = out;
      if (progress < 1) raf = requestAnimationFrame(tick);
      else node.textContent = text;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      node.textContent = text;
    };
  }, [text]);

  return (
    <>
      <span className="sr-only">{text}</span>
      <span ref={ref} aria-hidden="true">{text}</span>
    </>
  );
}
