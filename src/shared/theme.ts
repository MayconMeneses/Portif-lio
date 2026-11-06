/**
 * Tema do site e conta de contraste (WCAG 2.2 AA). Módulo PURO e compartilhado: o servidor usa para validar e gravar
 * (é ele que decide); o painel usa a MESMA conta para mostrar o resultado ao vivo. Não importa nada de fora.
 *
 * O que o dono edita: cor de destaque, cor do botão e as 3 cores do degradê da página. O que fica travado:
 *  - o topo da página (#211f20): é o fundo do PNG do logo; qualquer outra cor cria uma caixa em volta dele;
 *  - o texto principal e o secundário: a legibilidade não é editável.
 */
export type Theme = {
  /** Texto de destaque: links, título pequeno, foco, barra de progresso. */
  accent: string;
  /** Fundo do botão principal (o texto sobre ele é sempre branco). */
  accentStrong: string;
  gradientMid: string;
  gradientDeep: string;
  gradientEnd: string;
};
export const THEME_KEYS = ["accent", "accentStrong", "gradientMid", "gradientDeep", "gradientEnd"] as const satisfies ReadonlyArray<keyof Theme>;

export const DEFAULT_THEME: Theme = {
  accent: "#5aaeff",
  accentStrong: "#0a63d8",
  gradientMid: "#0f1d40",
  gradientDeep: "#163468",
  gradientEnd: "#0c1530",
};

/** Cores fixas da página (não editáveis). */
export const FIXED = { top: "#211f20", ink: "#f4f1ee", inkSoft: "#b9b3af", white: "#ffffff", card: { hex: "#0b1226", alpha: 0.62 } } as const;

export const THEME_LABELS: Record<keyof Theme, string> = {
  accent: "Cor de destaque (links e textos pequenos)",
  accentStrong: "Cor do botão principal (texto branco por cima)",
  gradientMid: "Degradê: meio da página",
  gradientDeep: "Degradê: parte de baixo",
  gradientEnd: "Degradê: fim da página",
};

/* ----- cor ----- */
const HEX = /^#[0-9a-f]{6}$/;

/** Aceita só `#rrggbb` (maiúsculas viram minúsculas). Qualquer outra coisa, inclusive `#fff`, nome de cor ou CSS, é recusada. */
export function normalizeHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const lower = value.trim().toLowerCase();
  return HEX.test(lower) ? lower : null;
}

type Rgb = [number, number, number];
const toRgb = (hex: string): Rgb => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const toHex = (rgb: Rgb) => `#${rgb.map(channel => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, "0")).join("")}`;

/** Luminância relativa (WCAG). */
export function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map(channel => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste (WCAG), de 1 a 21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** `fg` com opacidade `alpha` por cima de `bg`. */
export function blend(fg: string, alpha: number, bg: string): string {
  const [f, b] = [toRgb(fg), toRgb(bg)];
  return toHex(f.map((channel, i) => channel * alpha + b[i]! * (1 - alpha)) as Rgb);
}

/** Cor do botão ao apontar: escurece 12% (o `color-mix(in srgb, <cor>, black 12%)` do CSS faz a mesma conta). */
export function buttonHover(accentStrong: string): string {
  return toHex(toRgb(accentStrong).map(channel => channel * 0.88) as Rgb);
}

/* ----- validação ----- */
export type ParsedTheme = { ok: true; theme: Theme } | { ok: false; error: string };

/** Entrada desconhecida (JSON do painel ou valor guardado) -> tema válido em formato, ou o motivo. Não confere contraste. */
export function parseTheme(input: unknown): ParsedTheme {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return { ok: false, error: "Tema inválido." };
  const record = input as Record<string, unknown>;
  const extra = Object.keys(record).filter(key => !(THEME_KEYS as readonly string[]).includes(key));
  if (extra.length > 0) return { ok: false, error: `Campo desconhecido: ${extra[0]}.` };
  const theme = {} as Theme;
  for (const key of THEME_KEYS) {
    const hex = normalizeHex(record[key]);
    if (!hex) return { ok: false, error: `${THEME_LABELS[key]}: use uma cor no formato #rrggbb (por exemplo #5aaeff).` };
    theme[key] = hex;
  }
  return { ok: true, theme };
}

/* ----- contraste ----- */
export type Check = { group: string; label: string; fg: string; bg: string; ratio: number; min: number; pass: boolean };

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Todas as combinações que importam. Texto: 4,5:1 (AA). Anel de foco: 3:1. Para texto claro sobre degradê escuro
 * basta conferir as paradas do degradê: a luminância entre duas paradas nunca passa da mais clara delas.
 */
export function checkTheme(theme: Theme): Check[] {
  const stops: Array<[string, string]> = [["topo da página", FIXED.top], ["meio", theme.gradientMid], ["parte de baixo", theme.gradientDeep], ["fim", theme.gradientEnd]];
  const surfaces: Array<[string, string]> = [];
  for (const [name, color] of stops) surfaces.push([`fundo, ${name}`, color], [`cartão sobre o fundo, ${name}`, blend(FIXED.card.hex, FIXED.card.alpha, color)]);
  const checks: Check[] = [];
  const add = (group: string, label: string, fg: string, bg: string, min: number) => {
    const ratio = round2(contrast(fg, bg));
    checks.push({ group, label, fg, bg, ratio, min, pass: ratio >= min });
  };
  for (const [name, bg] of surfaces) add("Texto principal", name, FIXED.ink, bg, 4.5);
  for (const [name, bg] of surfaces) add("Texto secundário", name, FIXED.inkSoft, bg, 4.5);
  for (const [name, bg] of surfaces) add("Cor de destaque (links)", name, theme.accent, bg, 4.5);
  add("Botão principal", "texto branco sobre a cor do botão", FIXED.white, theme.accentStrong, 4.5);
  add("Botão principal", "texto branco sobre o botão ao apontar (mais escuro)", FIXED.white, buttonHover(theme.accentStrong), 4.5);
  for (const [name, bg] of stops) add("Anel de foco (teclado)", name, theme.accent, bg, 3);
  return checks;
}

export const failedChecks = (theme: Theme) => checkTheme(theme).filter(check => !check.pass);

/**
 * CSS do tema, montado SÓ a partir das 5 cores já validadas (nunca texto livre): é o que impede injeção de CSS.
 * Lança se alguma cor não estiver no formato.
 */
export function buildThemeCss(theme: Theme): string {
  const parsed = parseTheme(theme);
  if (!parsed.ok) throw new Error(parsed.error);
  const t = parsed.theme;
  return `:root{--accent:${t.accent};--accent-strong:${t.accentStrong};--grad-mid:${t.gradientMid};--grad-deep:${t.gradientDeep};--grad-end:${t.gradientEnd}}`;
}

export const isDefaultTheme = (theme: Theme) => THEME_KEYS.every(key => theme[key] === DEFAULT_THEME[key]);

/** Insere o `<style id="site-theme">` antes de `</head>`. Sem `</head>` devolve o HTML como veio. */
export function injectThemeStyle(html: string, theme: Theme): string {
  const style = `<style id="site-theme">${buildThemeCss(theme)}</style>`;
  return html.includes("</head>") ? html.replace("</head>", () => `${style}</head>`) : html;
}
