import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "../lib/motion";

/**
 * Circuito do logo, vivo. Trilhas em 0 e 45 graus ligam nós de uma malha irregular e pequenos
 * sinais correm por elas. Motivo: mostrar que o sistema está ligado e responder ao cursor.
 *
 * Desempenho: um único canvas, sem estado do React (tudo imperativo), DPR limitado a 2,
 * pausa fora da tela e com a aba escondida. Com movimento reduzido, desenha um quadro estático.
 * Cor única (o azul de ação); sinais em azul claro.
 */
type Node = { x: number; y: number; glow: number };
type Edge = { a: number; b: number; mid: { x: number; y: number }; len: number };
type Signal = { edge: number; t: number; speed: number; dir: 1 | -1 };

const CELL = 96;

function buildGraph(w: number, h: number) {
  const cols = Math.max(2, Math.ceil(w / CELL) + 1);
  const rows = Math.max(2, Math.ceil(h / CELL) + 1);
  const nodes: Node[] = [];
  // Pseudoaleatório fixo por posição: o desenho é estável entre recargas e redimensionamentos.
  const rnd = (i: number, j: number, k: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++)
      nodes.push({ x: i * CELL + (rnd(i, j, 1) - 0.5) * CELL * 0.55, y: j * CELL + (rnd(i, j, 2) - 0.5) * CELL * 0.55, glow: 0 });
  const edges: Edge[] = [];
  const link = (a: number, b: number) => {
    const A = nodes[a]!, B = nodes[b]!;
    const dx = B.x - A.x, dy = B.y - A.y;
    // Cotovelo a 45 graus, como nas trilhas do logo: anda na diagonal e termina reto.
    const diag = Math.min(Math.abs(dx), Math.abs(dy));
    const mid = { x: A.x + Math.sign(dx) * diag, y: A.y + Math.sign(dy) * diag };
    const len = Math.hypot(mid.x - A.x, mid.y - A.y) + Math.hypot(B.x - mid.x, B.y - mid.y);
    edges.push({ a, b, mid, len });
  };
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const id = j * cols + i;
      if (i + 1 < cols && rnd(i, j, 3) < 0.55) link(id, id + 1);
      if (j + 1 < rows && rnd(i, j, 4) < 0.5) link(id, id + cols);
      if (i + 1 < cols && j + 1 < rows && rnd(i, j, 5) < 0.18) link(id, id + cols + 1);
    }
  return { nodes, edges };
}

function pointAt(edge: Edge, nodes: Node[], t: number) {
  const A = nodes[edge.a]!, B = nodes[edge.b]!;
  const d1 = Math.hypot(edge.mid.x - A.x, edge.mid.y - A.y);
  const dist = t * edge.len;
  if (dist <= d1) {
    const k = d1 === 0 ? 0 : dist / d1;
    return { x: A.x + (edge.mid.x - A.x) * k, y: A.y + (edge.mid.y - A.y) * k };
  }
  const d2 = edge.len - d1;
  const k = d2 === 0 ? 1 : (dist - d1) / d2;
  return { x: edge.mid.x + (B.x - edge.mid.x) * k, y: edge.mid.y + (B.y - edge.mid.y) * k };
}

/** `still`: desenha um quadro só e não anima (para fundos que ficam atrás de uma cena guiada pela rolagem). */
/** Lê --accent do tema em uso e devolve "r, g, b" (traço) e uma versão clara para a "cabeça" dos sinais. */
function readAccent(): { line: string; head: string } {
  const hex = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
  const channels = /^#[0-9a-f]{6}$/i.test(hex) ? [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) : [90, 174, 255];
  const head = channels.map(c => Math.round(c + (255 - c) * 0.65));
  return { line: channels.join(", "), head: head.join(", ") };
}

export function CircuitField({ className, still = false }: { className?: string; still?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = still || prefersReducedMotion();
    const { line: LINE, head: HEAD } = readAccent();
    let w = 0, h = 0, dpr = 1;
    let graph = buildGraph(1, 1);
    let signals: Signal[] = [];
    let pointer: { x: number; y: number } | null = null;
    let raf = 0, last = 0, visible = true, running = false;

    const spawn = (edgeIndex?: number) => {
      if (graph.edges.length === 0) return;
      const edge = edgeIndex ?? Math.floor(Math.random() * graph.edges.length);
      signals.push({ edge, t: 0, speed: 70 + Math.random() * 90, dir: Math.random() < 0.5 ? 1 : -1 });
      if (signals.length > 40) signals.shift();
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width));
      h = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      graph = buildGraph(w, h);
      signals = [];
      const target = Math.min(22, Math.round((w * h) / 26000));
      for (let i = 0; i < target; i++) {
        spawn();
        signals[signals.length - 1]!.t = Math.random();
      }
      draw(0);
    };

    const draw = (dt: number) => {
      ctx.clearRect(0, 0, w, h);
      const { nodes, edges } = graph;
      // Realce dos nós perto do cursor (feedback), com decaimento.
      for (const n of nodes) {
        const near = pointer ? Math.max(0, 1 - Math.hypot(n.x - pointer.x, n.y - pointer.y) / 150) : 0;
        n.glow = Math.max(near, n.glow - dt * 1.6);
      }
      ctx.lineWidth = 1.5;
      for (const e of edges) {
        const A = nodes[e.a]!, B = nodes[e.b]!;
        const g = Math.max(A.glow, B.glow);
        ctx.strokeStyle = `rgba(${LINE}, ${0.14 + g * 0.5})`;
        ctx.beginPath();
        ctx.moveTo(A.x, A.y);
        ctx.lineTo(e.mid.x, e.mid.y);
        ctx.lineTo(B.x, B.y);
        ctx.stroke();
      }
      for (const n of nodes) {
        if (n.glow < 0.02 && ((n.x * 7 + n.y * 13) | 0) % 3 !== 0) continue; // só parte dos nós tem "pino"
        ctx.strokeStyle = `rgba(${LINE}, ${0.3 + n.glow * 0.6})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 3 + n.glow * 2, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Sinais: cabeça clara e cauda que some.
      for (let i = signals.length - 1; i >= 0; i--) {
        const s = signals[i]!;
        const edge = edges[s.edge]!;
        s.t += (dt * s.speed * s.dir) / edge.len;
        if (s.t > 1 || s.t < 0) {
          const arrive = s.t > 1 ? edge.b : edge.a;
          signals.splice(i, 1);
          // Continua por uma trilha ligada ao nó de chegada, ou nasce outro sinal em outro ponto.
          const next = edges.findIndex((ed, idx) => idx !== s.edge && (ed.a === arrive || ed.b === arrive) && Math.random() < 0.5);
          if (next >= 0) {
            signals.push({ edge: next, t: edges[next]!.a === arrive ? 0 : 1, speed: s.speed, dir: edges[next]!.a === arrive ? 1 : -1 });
          } else spawn();
          continue;
        }
        for (let k = 0; k < 7; k++) {
          const p = pointAt(edge, nodes, Math.min(1, Math.max(0, s.t - s.dir * k * (9 / edge.len))));
          ctx.fillStyle = `rgba(${HEAD}, ${(1 - k / 7) * 0.9})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.4 - k * 0.25, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const frame = (now: number) => {
      raf = 0;
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      draw(dt);
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (running || reduced || !visible || document.hidden) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    const onMove = (ev: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer = { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
      if (Math.random() < 0.08) spawn();
    };
    const onLeave = () => { pointer = null; };
    const onVisibility = () => (document.hidden ? stop() : start());

    const observer = new IntersectionObserver(entries => {
      visible = entries[0]?.isIntersecting ?? true;
      if (visible) start(); else stop();
    });
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    observer.observe(canvas);
    resize();
    start();
    window.addEventListener("pointermove", onMove, { passive: true });
    canvas.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      observer.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [still]);

  return <canvas ref={ref} aria-hidden="true" className={className} />;
}
