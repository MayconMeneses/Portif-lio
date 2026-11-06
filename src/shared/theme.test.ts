import { describe, expect, it } from "vitest";
import { blend, buildThemeCss, buttonHover, checkTheme, contrast, DEFAULT_THEME, failedChecks, injectThemeStyle, isDefaultTheme, luminance, normalizeHex, parseTheme, THEME_KEYS } from "./theme.js";

describe("conta de contraste (valores conhecidos do WCAG)", () => {
  it("branco sobre preto é 21; cor igual é 1; #777 sobre branco é cerca de 4,48 (abaixo do AA)", () => {
    expect(contrast("#ffffff", "#000000")).toBeCloseTo(21, 5);
    expect(contrast("#336699", "#336699")).toBeCloseTo(1, 5);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
    expect(contrast("#767676", "#ffffff")).toBeGreaterThanOrEqual(4.5); // o cinza mais claro que ainda passa
    expect(contrast("#ffffff", "#000000")).toBe(contrast("#000000", "#ffffff")); // simétrica
  });
  it("luminância dos extremos e mistura com opacidade", () => {
    expect(luminance("#000000")).toBe(0);
    expect(luminance("#ffffff")).toBeCloseTo(1, 5);
    expect(blend("#ffffff", 0.5, "#000000")).toBe("#808080");
    expect(blend("#ff0000", 1, "#0000ff")).toBe("#ff0000");
    expect(blend("#ff0000", 0, "#0000ff")).toBe("#0000ff");
  });
  it("o hover do botão escurece 12% (a mesma conta do color-mix do CSS)", () => {
    // 10*0,88=8,8->9 (09); 99*0,88=87,1->87 (57); 216*0,88=190,1->190 (be)
    expect(buttonHover("#0a63d8")).toBe("#0957be");
    expect(luminance(buttonHover("#0a63d8"))).toBeLessThan(luminance("#0a63d8"));
  });
});

describe("o tema padrão passa nas PRÓPRIAS regras (senão 'Restaurar padrão' seria recusado)", () => {
  it("nenhuma combinação do tema padrão falha", () => {
    expect(failedChecks(DEFAULT_THEME)).toEqual([]);
    expect(checkTheme(DEFAULT_THEME).length).toBeGreaterThan(25);
    expect(isDefaultTheme(DEFAULT_THEME)).toBe(true);
  });
  it("cada combinação traz grupo, razão e mínimo (4,5 para texto, 3 para o foco)", () => {
    for (const check of checkTheme(DEFAULT_THEME)) {
      expect(check.min).toBe(check.group.startsWith("Anel de foco") ? 3 : 4.5);
      expect(check.ratio).toBeGreaterThanOrEqual(check.min);
    }
  });
});

describe("combinações ruins são pegas e nomeadas", () => {
  it("destaque escuro demais falha em texto e no foco, e diz quais fundos", () => {
    const fails = failedChecks({ ...DEFAULT_THEME, accent: "#1a3a8f" });
    expect(fails.length).toBeGreaterThan(0);
    expect(fails.every(f => f.group === "Cor de destaque (links)" || f.group === "Anel de foco (teclado)")).toBe(true);
    expect(fails.some(f => f.label.includes("meio"))).toBe(true);
  });
  it("botão claro demais falha com texto branco (normal e ao apontar)", () => {
    const fails = failedChecks({ ...DEFAULT_THEME, accentStrong: "#7ec8ff" });
    expect(fails.map(f => f.group)).toContain("Botão principal");
  });
  it("degradê claro demais derruba o texto principal e o secundário", () => {
    const fails = failedChecks({ ...DEFAULT_THEME, gradientMid: "#e0e8ff" });
    expect(fails.some(f => f.group === "Texto principal")).toBe(true);
    expect(fails.some(f => f.group === "Texto secundário")).toBe(true);
  });
});

describe("só #rrggbb entra (nada de injeção de CSS)", () => {
  it("normaliza maiúsculas e recusa todo o resto", () => {
    expect(normalizeHex("#5AAEFF")).toBe("#5aaeff");
    expect(normalizeHex("  #5aaeff ")).toBe("#5aaeff");
    for (const bad of ["#fff", "red", "rgb(0,0,0)", "url(x)", "", "5aaeff", "#5aaeffff", "#gggggg", "#fff;}body{display:none}", "#5aaeff;}", "#5a\naeff", "var(--x)", null, undefined, 123, {}]) {
      expect(normalizeHex(bad), String(bad)).toBeNull();
    }
  });
  it("parseTheme exige as 5 cores, recusa campo desconhecido e entrada que não é objeto", () => {
    expect(parseTheme(DEFAULT_THEME)).toEqual({ ok: true, theme: DEFAULT_THEME });
    expect(parseTheme({ ...DEFAULT_THEME, accent: "#5AAEFF" })).toEqual({ ok: true, theme: DEFAULT_THEME });
    for (const key of THEME_KEYS) expect(parseTheme({ ...DEFAULT_THEME, [key]: "red" }).ok, key).toBe(false);
    expect(parseTheme({ ...DEFAULT_THEME, extra: "#ffffff" }).ok).toBe(false);
    expect(parseTheme({ accent: "#ffffff" }).ok).toBe(false);
    for (const bad of [null, "texto", 7, [], undefined]) expect(parseTheme(bad).ok).toBe(false);
  });
  it("o CSS gerado só contém as cores validadas e lança se alguma não for #rrggbb", () => {
    const css = buildThemeCss({ ...DEFAULT_THEME, accent: "#ff8a00" });
    expect(css).toBe(":root{--accent:#ff8a00;--accent-strong:#0a63d8;--grad-mid:#0f1d40;--grad-deep:#163468;--grad-end:#0c1530}");
    expect(() => buildThemeCss({ ...DEFAULT_THEME, accent: "#fff;}body{display:none" })).toThrow();
  });
  it("injectThemeStyle põe o <style> antes de </head> e não toca num HTML sem </head>", () => {
    const html = injectThemeStyle("<html><head><title>x</title></head><body></body></html>", DEFAULT_THEME);
    expect(html).toContain('<style id="site-theme">:root{--accent:#5aaeff');
    expect(html.indexOf("site-theme")).toBeLessThan(html.indexOf("</head>"));
    expect(injectThemeStyle("<p>sem cabeça</p>", DEFAULT_THEME)).toBe("<p>sem cabeça</p>");
  });
});
