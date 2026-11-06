import { useEffect, useRef, type CSSProperties } from "react";
import { CircuitField } from "./CircuitField";

/**
 * Cena guiada pela rolagem: um notebook surge ao longe, se aproxima, a câmera entra na tela e o
 * código é digitado linha a linha. Motivo (storytelling): levar a atenção para o código, que é o
 * que o desenvolvedor entrega, e deixar quem visita controlar o ritmo.
 *
 * O trecho é REAL: recorte de Master/drizzle/schema/siteEvents.ts, do repositório público do
 * Comandiva (as linhas de código são as originais; os comentários foram resumidos).
 *
 * Como anima: CSS puro. Onde há `animation-timeline` (Chrome, Edge, Safari 26+) a rolagem comanda a
 * câmera e a digitação (sem ouvinte de scroll). Onde não há, a mesma sequência toca uma vez, por
 * tempo, quando a cena entra na tela. Com movimento reduzido: sem aproximação; só a digitação,
 * contida, toca uma vez (mesma decisão do site comercial para o iPhone do dono).
 */
const CODE = [
  "// Medição própria do site: contador agregado.",
  "// Nenhuma linha identifica ninguém (sem IP nem cookie).",
  "export const siteEvents = mysqlTable(",
  '  "site_events",',
  "  {",
  '    id: int("id").autoincrement().primaryKey(),',
  '    day: varchar("day", { length: 10 }).notNull(),',
  '    path: varchar("path", { length: 120 }).notNull(),',
  '    event: varchar("event", { length: 32 }).notNull(),',
  '    count: int("count").notNull().default(0),',
  "  },",
] as const;

const REPO = "https://github.com/MayconMeneses/Comandiva";
const FILE = "siteEvents.ts";

type Token = { text: string; kind: "comment" | "string" | "keyword" | "fn" | "number" | "plain" };

/** Colorização mínima (comentário, texto, palavra-chave, função, número). Sem biblioteca. */
function tokenize(line: string): Token[] {
  const tokens: Token[] = [];
  const re = /(\/\/.*$)|("(?:[^"\\]|\\.)*")|\b(export|const|import|from|new|return)\b|\b(\d+)\b|\b([A-Za-z_]\w*)(?=\()/g;
  let last = 0;
  for (const match of line.matchAll(re)) {
    const at = match.index ?? 0;
    if (at > last) tokens.push({ text: line.slice(last, at), kind: "plain" });
    const kind = match[1] ? "comment" : match[2] ? "string" : match[3] ? "keyword" : match[4] ? "number" : "fn";
    tokens.push({ text: match[0], kind });
    last = at + match[0].length;
  }
  if (last < line.length) tokens.push({ text: line.slice(last), kind: "plain" });
  return tokens;
}

export function CodeReel() {
  const ref = useRef<HTMLElement>(null);

  // Só para o caminho por tempo (sem animation-timeline) e para movimento reduzido: marca a entrada na tela.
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
      { threshold: 0.35 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const total = CODE.length;
  return (
    <section ref={ref} className="cine" aria-labelledby="cine-titulo">
      <h2 id="cine-titulo" className="sr-only">Código do Comandiva, em TypeScript</h2>
      <pre className="sr-only">{CODE.join("\n")}</pre>
      {/* Cena decorativa: `inert` tira do foco e da árvore de acessibilidade (o código real está no <pre> acima, para leitor de tela). */}
      <div className="cine-stage" aria-hidden="true" inert>
        <CircuitField className="cine-bg" still />
        <div className="cine-cam">
          <div className="laptop">
            <div className="lid">
              <div className="screen">
                <div className="tab"><span>{FILE}</span></div>
                <div className="code" style={{ "--max": Math.max(...CODE.map(line => line.length)) } as CSSProperties}>
                  {CODE.map((line, i) => {
                    // Cada linha digita numa faixa própria da cena (de 55% a 97%).
                    const s = 0.55 + (i / total) * 0.42;
                    const e = s + (0.42 / total) * 0.9;
                    const style = { "--n": line.length, "--s": s.toFixed(3), "--e": e.toFixed(3), "--i": i } as CSSProperties;
                    return (
                      <span className="ln" key={i} style={style}>
                        <span className="t">
                          {tokenize(line).map((token, k) => (
                            <span key={k} className={`k-${token.kind}`}>{token.text}</span>
                          ))}
                        </span>
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="base" />
          </div>
        </div>
        <div className="cine-cap">
          <p>Código real do Comandiva, em TypeScript.</p>
          <a className="btn btn-ghost" href={REPO} target="_blank" rel="noopener noreferrer">
            Ver o repositório no GitHub<span className="sr-only"> (abre em nova aba)</span>
          </a>
        </div>
      </div>
    </section>
  );
}
