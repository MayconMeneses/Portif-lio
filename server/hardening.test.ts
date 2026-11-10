import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { runBackup } from "./backup.js";
import { MAX_IMAGES_PER_PROJECT } from "./images.js";
import { parseSiteBase } from "../src/shared/base.js";
import { createNotifier } from "./telegram.js";
import { migrate, openDb } from "./db.js";
import { startTestApp, type TestApp } from "./testUtil.js";

/** Endurecimento: erro em rota async, redirecionamento aberto, login, Telegram com tempo limite, corrida de imagens e backup falho. Nada aqui fala com o Telegram real. */
let t: TestApp;
let H: Record<string, string>;
let projectId: number;
beforeAll(async () => {
  t = await startTestApp();
  H = t.adminHeaders();
  projectId = t.repo.createProject({ slug: "endurece", kind: "project", name: "E", tagline: "t", summary: "s", stage: "experimental", status: "draft", featured: false, externalUrl: null, repoUrl: null, technologies: [] }).id;
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => { await t.close(); });

const png = () => sharp({ create: { width: 900, height: 500, channels: 3, background: "#336699" } }).png().toBuffer();
const upload = async () => fetch(`${t.base}/marca/api/admin/projects/${projectId}/images`, { method: "POST", headers: H, body: JSON.stringify({ alt: "teste", data: (await png()).toString("base64") }) });
const files = () => (fs.existsSync(t.config.mediaDir) ? fs.readdirSync(t.config.mediaDir) : []);

describe("erro em rota async", () => {
  it("falha ao gravar a imagem vira 500 limpo, sem rejeição solta e sem sobrar arquivo", async () => {
    const rejections: unknown[] = [];
    const onRejection = (reason: unknown) => rejections.push(reason);
    process.on("unhandledRejection", onRejection);
    vi.spyOn(t.repo, "addMedia").mockImplementation(() => { throw new Error("falha simulada"); });
    const res = await upload();
    await new Promise(resolve => setTimeout(resolve, 50));
    process.off("unhandledRejection", onRejection);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Erro interno." });
    expect(rejections).toEqual([]);
    expect(files()).toEqual([]);
    expect((await fetch(`${t.base}/marca/api/nao-existe`)).status).toBe(404); // o servidor segue respondendo
  });
  it("falha inesperada no contato também responde 500 limpo", async () => {
    vi.spyOn(t.repo, "createLead").mockImplementation(() => { throw new Error("falha simulada"); });
    const res = await fetch(`${t.base}/marca/api/contact`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Ana", email: "ana@exemplo.test", message: "Mensagem de teste longa o bastante." }) });
    expect(res.status).toBe(500);
  });
});

describe("limite de imagens com corrida", () => {
  it("se o limite estourou durante o processamento, apaga os arquivos e responde 400", async () => {
    // 1ª contagem (checagem inicial) vê espaço; a recontagem, logo antes de gravar, já vê o limite cheio.
    vi.spyOn(t.repo, "countMedia").mockReturnValueOnce(0).mockReturnValue(MAX_IMAGES_PER_PROJECT);
    const addSpy = vi.spyOn(t.repo, "addMedia");
    const res = await upload();
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe(`Máximo de ${MAX_IMAGES_PER_PROJECT} imagens por item.`);
    expect(addSpy).not.toHaveBeenCalled();
    expect(files()).toEqual([]);
  });
});

describe("login", () => {
  it("falhas vindas de outro IP não travam o login do dono, mas o mesmo IP continua limitado", () => {
    t.auth.createAdmin("dono2@exemplo.test", "senha-de-teste-longa-2");
    for (let i = 0; i < 8; i++) t.auth.login("203.0.113.9", "dono2@exemplo.test", "errada");
    expect(t.auth.login("198.51.100.4", "dono2@exemplo.test", "senha-de-teste-longa-2").ok).toBe(true);
    const blocked = t.auth.login("203.0.113.9", "dono2@exemplo.test", "senha-de-teste-longa-2");
    expect(blocked.ok).toBe(false);
    expect(!blocked.ok && blocked.status).toBe(429);
  });
});

describe("Telegram com tempo limite", () => {
  it("envia com AbortSignal e trata o estouro do tempo como falha de rede, sem lançar", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new DOMException("tempo esgotado", "TimeoutError"));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      const outcome = await createNotifier({ telegramBotToken: "token-falso", telegramChatId: "chat-falso" })("oi");
      expect(outcome).toEqual({ sent: false, reason: "network" });
      expect((fetchMock.mock.calls[0]![1] as RequestInit).signal).toBeInstanceOf(AbortSignal);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("backup que falha", () => {
  it("não deixa pasta datada para trás", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bkp-falho-"));
    try {
      const db = openDb(":memory:");
      migrate(db);
      db.close(); // banco fechado: o backup do banco falha
      expect(() => runBackup(db, dir, path.join(dir, "media"))).toThrow();
      expect(fs.readdirSync(path.join(dir, "backups"))).toEqual([]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("redirecionamento de barra final", () => {
  let root: TestApp;
  let dist: string;
  beforeAll(async () => {
    dist = fs.mkdtempSync(path.join(os.tmpdir(), "redir-dist-"));
    fs.mkdirSync(path.join(dist, "assets"));
    fs.writeFileSync(path.join(dist, "index.html"), '<!doctype html><html><head><title>x</title></head><body><script src="/assets/a.js"></script></body></html>');
    fs.writeFileSync(path.join(dist, "admin.html"), "<html></html>");
    root = await startTestApp({ distDir: dist, base: parseSiteBase("/"), origin: "https://www.mmsystem.tech" });
  });
  afterAll(async () => { await root.close(); fs.rmSync(dist, { recursive: true, force: true }); });
  it("barras repetidas no início nunca viram Location começando com //", async () => {
    for (const p of ["//evil.example/", "///evil.example/", "//evil.example/x/?a=1"]) {
      const res = await fetch(root.base + p, { redirect: "manual" });
      expect(res.status, p).toBe(301);
      const location = res.headers.get("location")!;
      expect(location.startsWith("//"), location).toBe(false);
      expect(location.startsWith("/evil.example"), location).toBe(true);
    }
  });
});
