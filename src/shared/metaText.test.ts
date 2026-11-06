import { describe, expect, it } from "vitest";
import { detailDescription, META_DESCRIPTION_MAX } from "./metaText.js";

describe("detailDescription", () => {
  it("junta o subtítulo ao resumo e respeita o limite sem cortar palavra", () => {
    const tagline = "Sistema de pedidos e gestão para restaurantes";
    const summary = "O cliente monta o pedido no cardápio digital, o restaurante aceita no painel e a cozinha segue a fila por ordem de chegada. Reúne gestão de produtos.";
    const d = detailDescription(tagline, summary);
    expect(d.startsWith("Sistema de pedidos e gestão para restaurantes. O cliente")).toBe(true);
    expect(d.length).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
    expect(d.length).toBeGreaterThan(120);
    expect(d.endsWith("…")).toBe(true);
    expect(d).not.toMatch(/\s…$/);
  });

  it("texto curto fica inteiro, sem reticências, e subtítulo sem resumo vira só o subtítulo", () => {
    expect(detailDescription("Uma frase.", "Um resumo.")).toBe("Uma frase. Um resumo.");
    expect(detailDescription("Só a frase", "   ")).toBe("Só a frase");
  });
});
