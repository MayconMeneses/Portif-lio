import { describe, expect, it } from "vitest";
import { SALES_SITE_BY_SYSTEM, SALES_SITE_URL } from "../data/company.js";
import { contactRouteFor, hireMessage, prefillMessage, SALES_CTA_LABEL, salesCtaFor } from "./contratar.js";

const SYSTEMS = [
  { slug: "comandiva", name: "Comandiva" },
  { slug: "agropulso", name: "AgroPulso" },
];

describe("hireMessage", () => {
  it("mensagem inicial neutra, com o nome do sistema e sem travessão", () => {
    expect(hireMessage("Comandiva")).toBe("Olá! Tenho interesse em contratar o Comandiva.");
    expect(hireMessage("AgroPulso")).not.toMatch(/[—–]/);
  });
});

describe("prefillMessage", () => {
  it("preenche quando o slug é de um sistema publicado e a mensagem está vazia", () => {
    expect(prefillMessage("", "agropulso", SYSTEMS)).toBe("Olá! Tenho interesse em contratar o AgroPulso.");
    expect(prefillMessage("   ", "comandiva", SYSTEMS)).toBe("Olá! Tenho interesse em contratar o Comandiva.");
  });

  it("não inventa: slug desconhecido, ausente ou mensagem já escrita não preenchem", () => {
    expect(prefillMessage("", "sistema-inexistente", SYSTEMS)).toBeNull();
    expect(prefillMessage("", null, SYSTEMS)).toBeNull();
    expect(prefillMessage("Já escrevi minha mensagem aqui.", "comandiva", SYSTEMS)).toBeNull();
  });
});

describe("contactRouteFor", () => {
  it("rota de contato com o sistema escolhido", () => {
    expect(contactRouteFor("comandiva")).toBe("/contato?sistema=comandiva");
    expect(contactRouteFor("a b")).toBe("/contato?sistema=a%20b");
  });
});

describe("site de venda", () => {
  it("o Comandiva tem site de venda; o AgroPulso não tem e nada é inventado", () => {
    expect(SALES_SITE_BY_SYSTEM["comandiva"]).toBe(SALES_SITE_URL);
    expect(SALES_SITE_BY_SYSTEM["agropulso"]).toBeUndefined();
    expect(SALES_SITE_URL).toMatch(/^https:\/\//);
    expect(SALES_SITE_URL).toContain("direto=1");
  });
});

describe("salesCtaFor (botão Conhecer mais ou contratar)", () => {
  it("no Comandiva, o botão usa o texto exato pedido pelo dono e aponta para o site de venda", () => {
    const cta = salesCtaFor("comandiva");
    expect(cta).not.toBeNull();
    expect(cta?.label).toBe("Conhecer mais ou contratar");
    expect(cta?.label).toBe(SALES_CTA_LABEL);
    expect(cta?.href).toBe(SALES_SITE_URL);
    expect(cta?.label).not.toMatch(/[—–]/);
  });

  it("no AgroPulso, não existe botão de site de venda (sem inventar link)", () => {
    expect(salesCtaFor("agropulso")).toBeNull();
  });

  it("slug desconhecido também não gera botão", () => {
    expect(salesCtaFor("sistema-inexistente")).toBeNull();
  });
});
