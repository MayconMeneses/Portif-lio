import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { createApp, type Deps } from "./app.js";
import { loadConfig, type Config } from "./config.js";
import { migrate, openDb } from "./db.js";
import { createRateLimiter } from "./rateLimit.js";
import type { SendOutcome } from "./telegram.js";

/**
 * Ambiente de teste: cada arquivo cria o PRÓPRIO banco em memória (nada de banco compartilhado), um relógio
 * controlável, um notificador falso e o app real ouvindo numa porta livre.
 */
export async function startTestApp(overrides: Partial<Config> = {}) {
  // Pasta temporária própria: o banco é em memória, mas as imagens vão para o disco (e são apagadas ao fechar).
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "site-teste-"));
  const config = { ...loadConfig({}), distDir: "/nao-existe", dataDir: tmp, mediaDir: path.join(tmp, "media"), ...overrides };
  const db = openDb(":memory:");
  migrate(db);
  const clock = { t: 1_800_000_000_000 };
  const now = () => clock.t;
  const sent: string[] = [];
  let notifyImpl: (text: string) => Promise<SendOutcome> = async text => (sent.push(text), { sent: true });
  const deps: Deps = { config, db, notify: text => notifyImpl(text), limiter: createRateLimiter(now), now };
  const { app, repo, auth } = createApp(deps);
  const server = await new Promise<import("node:http").Server>(resolve => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  /** Cria um admin e uma sessão; devolve os cabeçalhos prontos para chamar o painel. */
  function adminHeaders(email = "dono@exemplo.test", password = "senha-de-teste-longa-1") {
    if (!db.prepare("SELECT id FROM admins WHERE email = ?").get(email)) auth.createAdmin(email, password);
    const admin = auth.authenticate(email, password)!;
    const { token } = auth.createSession(admin.id);
    return { Cookie: `mm_site_session=${token}`, "Content-Type": "application/json", Origin: base };
  }
  return {
    base, db, repo, auth, clock, sent, config,
    setNotify(fn: (text: string) => Promise<SendOutcome>) { notifyImpl = fn; },
    adminHeaders,
    async close() { await new Promise<void>(resolve => server.close(() => resolve())); db.close(); fs.rmSync(tmp, { recursive: true, force: true }); },
  };
}
export type TestApp = Awaited<ReturnType<typeof startTestApp>>;
