import { describe, expect, it } from "vitest";
import { isSafeSiteUrl } from "./siteUrl.js";

describe("isSafeSiteUrl: só https absoluto ou caminho interno com uma barra", () => {
  it("aceita endereços seguros", () => {
    for (const ok of ["https://exemplo.com", "https://agropulso.mmsystem.tech", "https://github.com/MayconMeneses/Comandiva", "/comercial", "/marca/sistemas/x?a=1#b"]) expect(isSafeSiteUrl(ok), ok).toBe(true);
  });
  it("recusa tudo que abre brecha de XSS ou redirecionamento", () => {
    const bad = [
      "javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,<script>1</script>", "vbscript:x", "http://exemplo.com", "ftp://x.com", "file:///c:/x",
      "//evil.com", "///evil.com", "/\\evil.com", "\\\\evil.com", "https://user:senha@exemplo.com", "https:///semhost", "https://exemplo.com/a b", "exemplo.com", "",
      " https://exemplo.com", "https://exemplo.com\n", "/ok\tx", "https://" + "a".repeat(300),
    ];
    for (const url of bad) expect(isSafeSiteUrl(url), JSON.stringify(url)).toBe(false);
  });
});
