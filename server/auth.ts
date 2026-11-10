import crypto from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import type { Config } from "./config.js";
import type { Db } from "./db.js";
import type { RateLimiter } from "./rateLimit.js";

/**
 * Login do painel do site. Este login fica exposto na internet: senha com scrypt, comparação em tempo
 * constante, uma mensagem única de erro, limite por IP e por e-mail, sessão aleatória guardada só como
 * hash (revogável), cookie próprio com Path=<prefixo do site> (/marca, ou / na raiz do domínio) e sem atributo Domain. O cookie
 * `platform_session` do Painel Master também pode chegar aqui e NUNCA é lido.
 */
export const SESSION_COOKIE = "mm_site_session";
export const MIN_PASSWORD_LENGTH = 12;

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 } as const;
const sha256 = (value: string) => crypto.createHash("sha256").update(value).digest("hex");

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
  return ["scrypt", SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString("base64"), hash.toString("base64")].join("$");
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, n, r, p, saltB64, hashB64] = stored.split("$");
  if (scheme !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = crypto.scryptSync(password, Buffer.from(saltB64, "base64"), expected.length, { N: Number(n), r: Number(r), p: Number(p) });
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

// Hash de uma senha qualquer, para gastar o mesmo tempo quando o e-mail não existe (não revela quais e-mails existem).
const DUMMY_HASH = hashPassword("senha-que-nunca-sera-valida");

export type Admin = { id: number; email: string };

export type Auth = ReturnType<typeof createAuth>;

export function createAuth(deps: { db: Db; config: Pick<Config, "production" | "sessionTtlMs" | "allowedOrigins" | "base">; limiter: RateLimiter; now?: () => number }) {
  const { db, config, limiter } = deps;
  const now = deps.now ?? Date.now;

  function createAdmin(email: string, password: string) {
    if (password.length < MIN_PASSWORD_LENGTH) throw new Error(`A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
    db.prepare("INSERT INTO admins (email, password_hash, created_at) VALUES (?, ?, ?)").run(email.trim().toLowerCase(), hashPassword(password), now());
  }

  /** Confere e-mail e senha. Devolve o admin ou null (mesma resposta para e-mail inexistente e senha errada). */
  function authenticate(email: string, password: string): Admin | null {
    const row = db.prepare("SELECT id, email, password_hash FROM admins WHERE email = ?").get(email.trim().toLowerCase()) as { id: number; email: string; password_hash: string } | undefined;
    const ok = verifyPassword(password, row?.password_hash ?? DUMMY_HASH);
    return row && ok ? { id: row.id, email: row.email } : null;
  }

  function createSession(adminId: number): { token: string; expiresAt: number } {
    const t = now();
    db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(t);
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = t + config.sessionTtlMs;
    db.prepare("INSERT INTO sessions (token_hash, admin_id, created_at, expires_at) VALUES (?, ?, ?, ?)").run(sha256(token), adminId, t, expiresAt);
    db.prepare("UPDATE admins SET last_login_at = ? WHERE id = ?").run(t, adminId);
    return { token, expiresAt };
  }

  function adminFromToken(token: string | undefined): Admin | null {
    if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
    const row = db
      .prepare("SELECT a.id AS id, a.email AS email FROM sessions s JOIN admins a ON a.id = s.admin_id WHERE s.token_hash = ? AND s.expires_at > ?")
      .get(sha256(token), now()) as Admin | undefined;
    return row ?? null;
  }

  function destroySession(token: string | undefined) {
    if (token) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
  }

  /** Só o cookie PRÓPRIO do painel; qualquer outro (inclusive o do Painel Master) é ignorado. */
  function readSessionToken(req: Request): string | undefined {
    const header = req.headers.cookie;
    if (!header) return undefined;
    for (const part of header.split(";")) {
      const index = part.indexOf("=");
      if (index > 0 && part.slice(0, index).trim() === SESSION_COOKIE) return part.slice(index + 1).trim();
    }
    return undefined;
  }

  function setSessionCookie(res: Response, token: string, expiresAt: number) {
    const maxAge = Math.max(0, Math.floor((expiresAt - now()) / 1000));
    res.append("Set-Cookie", `${SESSION_COOKIE}=${token}; Path=${config.base || "/"}; Max-Age=${maxAge}; HttpOnly; SameSite=Strict${config.production ? "; Secure" : ""}`);
  }
  function clearSessionCookie(res: Response) {
    res.append("Set-Cookie", `${SESSION_COOKIE}=; Path=${config.base || "/"}; Max-Age=0; HttpOnly; SameSite=Strict${config.production ? "; Secure" : ""}`);
  }

  /**
   * Proteção contra requisição forjada em ações que mudam algo: exige Content-Type JSON (um formulário de
   * outro site não consegue enviar JSON sem preflight) e Origin igual ao host da requisição (ou liberado).
   */
  function sameOriginJson(req: Request, res: Response, next: NextFunction) {
    if (req.method !== "GET" && req.method !== "HEAD") {
      const type = (req.headers["content-type"] ?? "").toLowerCase();
      if (req.method !== "DELETE" && !type.startsWith("application/json")) return void res.status(415).json({ error: "Envie JSON." });
      const origin = req.headers.origin;
      if (origin) {
        let host = "";
        try {
          host = new URL(origin).host;
        } catch {
          return void res.status(403).json({ error: "Origem inválida." });
        }
        if (host !== req.headers.host && !config.allowedOrigins.includes(origin)) return void res.status(403).json({ error: "Origem não permitida." });
      } else if (config.production) {
        return void res.status(403).json({ error: "Origem ausente." });
      }
    }
    next();
  }

  function requireAdmin(req: Request, res: Response, next: NextFunction) {
    const admin = adminFromToken(readSessionToken(req));
    if (!admin) return void res.status(401).json({ error: "Faça login." });
    res.locals.admin = admin;
    next();
  }

  const LOGIN_IP = { windowMs: 15 * 60 * 1000, maxAttempts: 20 };
  const LOGIN_EMAIL = { windowMs: 15 * 60 * 1000, maxAttempts: 6 };

  /** Passo completo do login; devolve o resultado para a rota responder. */
  function login(ip: string, email: string, password: string): { ok: true; admin: Admin; token: string; expiresAt: number } | { ok: false; status: 401 | 429; retryAfterSeconds?: number } {
    const normalized = email.trim().toLowerCase();
    const byIp = limiter.check(`login-ip:${ip}`, LOGIN_IP);
    // Chave IP+e-mail: falhas de estranhos, de outros IPs, não travam o login do dono. O limite por IP segue valendo.
    const emailKey = `login-email:${ip}:${normalized}`;
    const byEmail = limiter.check(emailKey, LOGIN_EMAIL);
    if (!byIp.allowed || !byEmail.allowed) return { ok: false, status: 429, retryAfterSeconds: Math.max(byIp.retryAfterSeconds ?? 0, byEmail.retryAfterSeconds ?? 0) };
    const admin = authenticate(normalized, password);
    if (!admin) return { ok: false, status: 401 };
    limiter.clear(emailKey);
    const session = createSession(admin.id);
    return { ok: true, admin, ...session };
  }

  return { createAdmin, authenticate, createSession, adminFromToken, destroySession, readSessionToken, setSessionCookie, clearSessionCookie, sameOriginJson, requireAdmin, login };
}
