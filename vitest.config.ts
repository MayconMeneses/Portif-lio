import { defineConfig } from "vitest/config";

// Testes do servidor do site: cada arquivo cria o PRÓPRIO banco em memória (sem banco compartilhado entre testes).
export default defineConfig({
  test: { environment: "node", include: ["server/**/*.test.ts", "src/shared/**/*.test.ts"] },
});
