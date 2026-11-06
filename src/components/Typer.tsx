import { useEffect, useRef } from "react";

/**
 * Linha que digita os serviços, um por vez. Motivo: mostrar o que é feito sem uma lista longa
 * no topo. Demo pequena e contida: roda mesmo com movimento reduzido (decisão do dono: o
 * iPhone dele reporta "reduzir movimento" sem ele ter ligado). Para o leitor de tela, a lista
 * completa fica em texto (sr-only) e a camada animada é aria-hidden.
 */
export function Typer({ prefix, items }: { prefix: string; items: readonly string[] }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node || items.length === 0) return;
    let item = 0, chars = 0, deleting = false, hold = 0;
    let timer = 0;
    const step = () => {
      const word = items[item]!;
      if (!deleting) {
        chars++;
        if (chars >= word.length) { deleting = true; hold = 1400; }
      } else if (chars > 0) {
        chars--;
      } else {
        deleting = false;
        item = (item + 1) % items.length;
        hold = 280;
      }
      node.textContent = word.slice(0, chars);
      const delay = hold > 0 ? hold : deleting ? 28 : 62;
      hold = 0;
      timer = window.setTimeout(step, delay);
    };
    timer = window.setTimeout(step, 700);
    return () => window.clearTimeout(timer);
  }, [items]);

  return (
    <p className="lead mt-5 font-mono" style={{ minHeight: "2lh" }}>
      <span className="sr-only">{`${prefix} ${items.join(", ")}.`}</span>
      <span aria-hidden="true">
        <span className="text-ink-soft">{`> ${prefix} `}</span>
        <span ref={ref} className="text-ink" />
        <span className="caret" />
      </span>
    </p>
  );
}
