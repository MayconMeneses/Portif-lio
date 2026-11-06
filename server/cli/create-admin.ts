import path from "node:path";
import readline from "node:readline";
import { createAuth, MIN_PASSWORD_LENGTH } from "../auth.js";
import { loadConfig } from "../config.js";
import { migrate, openDb } from "../db.js";
import { createRateLimiter } from "../rateLimit.js";

/**
 * Cria (ou troca a senha de) a conta do painel do site. Nunca cria nada no boot do servidor.
 * E-mail: SITE_ADMIN_EMAIL. Senha: SITE_ADMIN_PASSWORD ou, se ausente, uma linha lida da entrada padrão.
 * A senha nunca é impressa. Não reutilize a senha do Painel Master.
 *   npm run site:create-admin
 */
async function readSecret(): Promise<string> {
  if (process.env.SITE_ADMIN_PASSWORD) return process.env.SITE_ADMIN_PASSWORD;
  const rl = readline.createInterface({ input: process.stdin });
  return new Promise(resolve => rl.once("line", line => (rl.close(), resolve(line))));
}

const email = (process.env.SITE_ADMIN_EMAIL ?? "").trim().toLowerCase();
if (!email.includes("@")) {
  console.error("Defina SITE_ADMIN_EMAIL com um e-mail válido.");
  process.exit(1);
}
const password = await readSecret();
if (password.length < MIN_PASSWORD_LENGTH) {
  console.error(`A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
  process.exit(1);
}
const config = loadConfig();
const db = openDb(path.join(config.dataDir, "site.db"));
migrate(db);
const auth = createAuth({ db, config, limiter: createRateLimiter() });
const existing = db.prepare("SELECT id FROM admins WHERE email = ?").get(email);
if (existing) {
  const { hashPassword } = await import("../auth.js");
  db.prepare("UPDATE admins SET password_hash = ? WHERE email = ?").run(hashPassword(password), email);
  db.prepare("DELETE FROM sessions WHERE admin_id = ?").run((existing as { id: number }).id); // troca de senha derruba as sessões
  console.log(`Senha de ${email} atualizada; sessões anteriores encerradas.`);
} else {
  auth.createAdmin(email, password);
  console.log(`Conta criada: ${email}`);
}
process.exit(0);
