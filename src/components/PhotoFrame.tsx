import { withBase } from "../lib/base";
import { useRef, type PointerEvent } from "react";
import { COMPANY } from "../data/company";
import { prefersReducedMotion } from "../lib/motion";

/**
 * Foto do dono num "visor": cantos de enquadramento e uma varredura de luz que passa uma vez
 * quando a página abre (identificação). Inclinação leve acompanhando o cursor (feedback), feita
 * com variáveis CSS escritas direto no elemento, sem estado do React. Só em ponteiro de mouse.
 */
export function PhotoFrame() {
  const ref = useRef<HTMLDivElement>(null);

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const node = ref.current;
    if (!node || event.pointerType !== "mouse" || prefersReducedMotion()) return;
    const rect = node.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    node.style.setProperty("--ry", `${x * 7}deg`);
    node.style.setProperty("--rx", `${-y * 7}deg`);
  };
  const onLeave = () => {
    ref.current?.style.setProperty("--ry", "0deg");
    ref.current?.style.setProperty("--rx", "0deg");
  };

  return (
    <div ref={ref} className="photo-frame" onPointerMove={onMove} onPointerLeave={onLeave}>
      <img
        src={withBase("/img/maycon-720.webp")}
        srcSet={`${withBase("/img/maycon-480.webp")} 480w, ${withBase("/img/maycon-720.webp")} 720w`}
        sizes="(min-width: 768px) 360px, 80vw"
        width={720}
        height={900}
        alt={`${COMPANY.name}, de terno azul-marinho e braços cruzados, em frente a um monitor com código`}
        fetchPriority="high"
      />
      <span className="photo-scan" aria-hidden="true" />
      <i className="corner tl" aria-hidden="true" />
      <i className="corner tr" aria-hidden="true" />
      <i className="corner bl" aria-hidden="true" />
      <i className="corner br" aria-hidden="true" />
    </div>
  );
}
