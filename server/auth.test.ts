import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword, MIN_PASSWORD_LENGTH, verifyPassword } from "./auth.js";
import { startTestApp, type TestApp } from "./testUtil.js";

/** Login do painel (exposto na internet): senha, limite, sessão, cookie, origem e JSON obrigatórios. */
let t: TestApp;
const EMAIL = "dono@exemplo.test";
const PASSWORD = "senha-de-teste-longa-1";
beforeAll(async () => {
  t = await startTestApp();
  t.auth.createAdmin(EMAIL, PASSWORD);
});
afterAll(async () => { await t.close(); });

const login = (body: unknown, headers: Record<string, string> = {}) =>
  fetch(`${t.base}/marca/api/admin/login`, { method: "POST", headers: { "Content-Type": "application/json", Origin: t.base, ...headers }, body: JSON.stringify(body) });
const cookieOf = (res: Response) => /mm_site_session=([0-9a-f]{64})/.exec(res.headers.get("set-cookie") ?? "")?.[1];

describe("senha", () => {
  it("scrypt com sal aleatório: o mesmo texto gera hashes diferentes e só a senha certa confere", () => {
    const a = hashPassword("outra-senha-longa-123");
    expect(a).not.toBe(hashPassword("outra-senha-longa-123"));
    expect(a.startsWith("scrypt$")).toBe(true);
    expect(verifyPassword("outra-senha-longa-123", a)).toBe(true);
    expect(verifyPassword("outra-senha-longa-124", a)).toBe(false);
    expect(verifyPassword("x", "formato-invalido")).toBe(false);
  });
  it("recusa criar conta com senha curta", () => {
    expect(() => t.auth.createAdmin("curta@exemplo.test", "x".repeat(MIN_PASSWORD_LENGTH - 1))).toThrow();
  });
  it("a senha nunca fica em texto no banco", () => {
    const row = t.db.prepare("SELECT password_hash FROM admins WHERE email = ?").get(EMAIL) as { password_hash: string };
    expect(row.password_hash).not.toContain(PASSWORD);
  });
});

describe("login", () => {
  it("senha certa: 200, cookie próprio HttpOnly, SameSite=Strict e Path=/marca; só o HASH do token vai ao banco", async () => {
    const res = await login({ email: EMAIL, password: PASSWORD });
    expect(res.status).toBe(200);
    const setCookie = res.headers.get("set-cookie")!;
    expect(setCookie).toMatch(/^mm_site_session=[0-9a-f]{64}; Path=\/marca; Max-Age=\d+; HttpOnly; SameSite=Strict/);
    const token = cookieOf(res)!;
    const stored = t.db.prepare("SELECT token_hash FROM sessions").all() as Array<{ token_hash: string }>;
    expect(stored.some(row => row.token_hash === token)).toBe(false);
    expect(stored.length).toBeGreaterThan(0);
  });

  it("erro único e genérico: e-mail inexistente e senha errada respondem igual", async () => {
    const wrong = await login({ email: EMAIL, password: "senha-errada-qualquer" });
    const unknown = await login({ email: "ninguem@exemplo.test", password: PASSWORD });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(await wrong.json()).toEqual(await unknown.json());
    expect(wrong.headers.get("set-cookie")).toBeNull();
  });

  it("limite por e-mail: depois de 6 tentativas vem 429, mesmo com a senha certa", async () => {
    const other = await startTestApp();
    other.auth.createAdmin(EMAIL, PASSWORD);
    const attempt = (password: string) => fetch(`${other.base}/marca/api/admin/login`, { method: "POST", headers: { "Content-Type": "application/json", Origin: other.base }, body: JSON.stringify({ email: EMAIL, password }) });
    for (let i = 0; i < 6; i++) expect((await attempt("errada-numero-" + i)).status).toBe(401);
    expect((await attempt(PASSWORD)).status).toBe(429);
    other.clock.t += 16 * 60 * 1000;
    expect((await attempt(PASSWORD)).status).toBe(200);
    await other.close();
  });

  it("exige JSON e origem igual ao host (formulário de outro site é barrado)", async () => {
    expect((await fetch(`${t.base}/marca/api/admin/login`, { method: "POST", headers: { "Content-Type": "text/plain", Origin: t.base }, body: JSON.stringify({ email: EMAIL, password: PASSWORD }) })).status).toBe(415);
    expect((await login({ email: EMAIL, password: PASSWORD }, { Origin: "https://evil.example" })).status).toBe(403);
    expect((await login({ email: EMAIL, password: PASSWORD }, { Origin: "nao-e-url" })).status).toBe(403);
  });
});

describe("sessão", () => {
  it("sem cookie: 401; com cookie válido: acessa; sair apaga a sessão e o mesmo cookie deixa de valer", async () => {
    expect((await fetch(`${t.base}/marca/api/admin/me`)).status).toBe(401);
    const token = cookieOf(await login({ email: EMAIL, password: PASSWORD }))!;
    const headers = { Cookie: `mm_site_session=${token}`, "Content-Type": "application/json", Origin: t.base };
    expect(await (await fetch(`${t.base}/marca/api/admin/me`, { headers })).json()).toEqual({ admin: { email: EMAIL } });
    const out = await fetch(`${t.base}/marca/api/admin/logout`, { method: "POST", headers });
    expect(out.status).toBe(200);
    expect(out.headers.get("set-cookie")).toContain("Max-Age=0");
    expect((await fetch(`${t.base}/marca/api/admin/me`, { headers })).status).toBe(401);
  });

  it("sessão expirada não vale; token inventado ou com formato errado não vale", async () => {
    const token = cookieOf(await login({ email: EMAIL, password: PASSWORD }))!;
    const get = (value: string) => fetch(`${t.base}/marca/api/admin/me`, { headers: { Cookie: `mm_site_session=${value}` } });
    expect((await get(token)).status).toBe(200);
    t.clock.t += t.config.sessionTtlMs + 1000;
    expect((await get(token)).status).toBe(401);
    expect((await get("0".repeat(64))).status).toBe(401);
    expect((await get("../../etc/passwd")).status).toBe(401);
  });

  it("o cookie do Painel Master (platform_session) é ignorado: só o cookie próprio autentica", async () => {
    const token = cookieOf(await login({ email: EMAIL, password: PASSWORD }))!;
    const res = await fetch(`${t.base}/marca/api/admin/me`, { headers: { Cookie: `platform_session=${token}` } });
    expect(res.status).toBe(401);
  });

  it("toda rota do painel exige sessão", async () => {
    for (const [method, path] of [["GET", "/admin/leads"], ["GET", "/admin/projects"], ["POST", "/admin/projects"], ["PUT", "/admin/projects/1"], ["DELETE", "/admin/projects/1"], ["DELETE", "/admin/leads/1"], ["POST", "/admin/leads/1/status"]] as const) {
      const res = await fetch(`${t.base}/marca/api${path}`, { method, headers: { "Content-Type": "application/json", Origin: t.base }, body: method === "GET" ? undefined : "{}" });
      expect(res.status, `${method} ${path}`).toBe(401);
    }
  });
});
