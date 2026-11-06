import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { detectImageKind, MAX_IMAGES_PER_PROJECT } from "./images.js";
import { startTestApp, type TestApp } from "./testUtil.js";

/**
 * Imagens dos projetos: validação pelos BYTES, regravação em WebP sem metadado, orientação aplicada,
 * entrega segura, rascunho nunca público, arquivos apagados junto. Fixtures geradas aqui pelo sharp
 * (nenhum binário no repositório).
 */
let t: TestApp;
let H: Record<string, string>;
let projectId: number;
beforeAll(async () => {
  t = await startTestApp();
  H = t.adminHeaders();
  t.repo.seedProjects();
  projectId = t.repo.createProject({ slug: "com-imagens", kind: "project", name: "Com imagens", tagline: "t", summary: "s", stage: "experimental", status: "draft", featured: false, externalUrl: null, repoUrl: null, technologies: [] }).id;
});
afterAll(async () => { await t.close(); });

const flat = (width: number, height: number) => ({ create: { width, height, channels: 3 as const, background: "#336699" } });
const png = (w = 1000, h = 600) => sharp(flat(w, h)).png().toBuffer();
const jpeg = (w = 1000, h = 600) => sharp(flat(w, h)).jpeg().toBuffer();
const webp = (w = 1000, h = 600) => sharp(flat(w, h)).webp().toBuffer();

const upload = (id: number, file: Buffer, alt = "Descrição de teste", headers = H) =>
  fetch(`${t.base}/marca/api/admin/projects/${id}/images`, { method: "POST", headers, body: JSON.stringify({ alt, data: file.toString("base64") }) });
const call = (method: string, p: string, body?: unknown, headers = H) =>
  fetch(`${t.base}/marca/api/admin${p}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
const filesOnDisk = () => (fs.existsSync(t.config.mediaDir) ? fs.readdirSync(t.config.mediaDir) : []);

describe("validação pelos bytes reais", () => {
  it("detecta só PNG, JPEG e WebP pelos primeiros bytes", async () => {
    expect(detectImageKind(await png())).toBe("png");
    expect(detectImageKind(await jpeg())).toBe("jpeg");
    expect(detectImageKind(await webp())).toBe("webp");
    for (const bad of [Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"), Buffer.from("GIF89a....."), Buffer.from("<html>"), Buffer.alloc(0), Buffer.from("RIFF0000WAVE")]) expect(detectImageKind(bad)).toBeNull();
  });

  it("aceita PNG, JPEG e WebP válidos, mesmo com nome ou tipo mentindo (o servidor nem lê o nome)", async () => {
    for (const make of [png, jpeg, webp]) {
      const res = await upload(projectId, await make());
      expect(res.status).toBe(201);
    }
    expect(t.repo.countMedia(projectId)).toBe(3);
  });

  it("recusa com 400 e mensagem clara: SVG, GIF, HTML com cabeçalho de PNG, JPEG truncado, vazio e lixo", async () => {
    const pngSignature = (await png()).subarray(0, 8);
    const bad: Array<[string, Buffer]> = [
      ["svg", Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>")],
      ["gif", Buffer.from("GIF89a" + "x".repeat(50))],
      ["html disfarçado de png", Buffer.concat([pngSignature, Buffer.from("<script>alert(1)</script>")])],
      ["jpeg truncado", (await jpeg()).subarray(0, 120)],
      ["lixo", Buffer.from("isto não é imagem nenhuma, só texto comum")],
    ];
    const before = t.repo.countMedia(projectId);
    const filesBefore = filesOnDisk().length;
    for (const [name, buffer] of bad) {
      const res = await upload(projectId, buffer);
      expect(res.status, name).toBe(400);
      expect(((await res.json()) as { error: string }).error.length, name).toBeGreaterThan(5);
    }
    expect(t.repo.countMedia(projectId)).toBe(before);
    expect(filesOnDisk().length).toBe(filesBefore); // nada gravado, nem arquivo órfão
  });

  it("recusa imagem acima de 24 megapixels e arquivo acima de 5 MB", async () => {
    const huge = await sharp(flat(6000, 5000)).png({ compressionLevel: 9 }).toBuffer(); // 30 MP, comprime pouco
    expect(huge.length).toBeLessThan(5 * 1024 * 1024);
    const resPixels = await upload(projectId, huge);
    expect(resPixels.status).toBe(400);
    expect(((await resPixels.json()) as { error: string }).error).toMatch(/pixels/i);
    const big = Buffer.concat([(await png()).subarray(0, 8), Buffer.alloc(5 * 1024 * 1024 + 10)]);
    expect((await upload(projectId, big)).status).toBe(400);
  });

  it("exige texto alternativo (acessibilidade) e respeita o teto de 8 imagens por item", async () => {
    const file = await png(300, 200);
    expect((await upload(projectId, file, "")).status).toBe(400);
    expect((await upload(projectId, file, "   ")).status).toBe(400);
    expect((await upload(projectId, file, "a".repeat(201))).status).toBe(400);
    const other = t.repo.createProject({ slug: "limite-imagens", kind: "project", name: "L", tagline: "t", summary: "s", stage: "experimental", status: "draft", featured: false, externalUrl: null, repoUrl: null, technologies: [] }).id;
    for (let i = 0; i < MAX_IMAGES_PER_PROJECT; i++) expect((await upload(other, file, `Imagem ${i}`)).status).toBe(201);
    const ninth = await upload(other, file, "Nona imagem");
    expect(ninth.status).toBe(400);
    expect(((await ninth.json()) as { error: string }).error).toContain(String(MAX_IMAGES_PER_PROJECT));
    for (const image of t.repo.listMedia(other)) await call("DELETE", `/projects/${other}/images/${image.id}`);
  });
});

describe("regravação: sem metadado, orientação aplicada, 2 larguras", () => {
  it("foto de celular: GPS e EXIF não vazam, a orientação é aplicada (largura e altura trocam) e o resultado é WebP", async () => {
    const original = await sharp(flat(400, 200))
      .jpeg()
      .withExif({ IFD0: { Copyright: "SEGREDO-NAO-PODE-VAZAR" }, IFD3: { GPSLatitudeRef: "S", GPSLatitude: "7/1 5/1 0/1", GPSLongitudeRef: "W", GPSLongitude: "39/1 3/1 0/1" } })
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const meta = await sharp(original).metadata();
    expect(meta.exif).toBeDefined(); // a entrada TEM EXIF e orientação 6
    expect(meta.orientation).toBe(6);
    expect(original.toString("latin1")).toContain("SEGREDO-NAO-PODE-VAZAR");

    const res = await upload(projectId, original, "Foto com localização");
    expect(res.status).toBe(201);
    const media = t.repo.getMedia(((await res.json()) as { id: number }).id)!;
    expect([media.width, media.height]).toEqual([200, 400]); // 400x200 girado 90 graus
    for (const target of [800, 1600]) {
      const file = path.join(t.config.mediaDir, `${media.fileBase}-${target}.webp`);
      const bytes = fs.readFileSync(file);
      expect(bytes.toString("latin1")).not.toContain("SEGREDO-NAO-PODE-VAZAR");
      const out = await sharp(bytes).metadata();
      expect(out.format).toBe("webp");
      expect(out.exif).toBeUndefined();
      expect(out.orientation === undefined || out.orientation === 1).toBe(true);
    }
  });

  it("imagem grande vira 800 e 1600 de largura; imagem pequena não é ampliada", async () => {
    const big = await upload(projectId, await png(3000, 2000), "Grande");
    const bigMedia = t.repo.getMedia(((await big.json()) as { id: number }).id)!;
    expect([bigMedia.smallWidth, bigMedia.width, bigMedia.height]).toEqual([800, 1600, 1067]);
    expect((await sharp(path.join(t.config.mediaDir, `${bigMedia.fileBase}-800.webp`)).metadata()).width).toBe(800);
    const small = await upload(projectId, await png(500, 300), "Pequena");
    const smallMedia = t.repo.getMedia(((await small.json()) as { id: number }).id)!;
    expect([smallMedia.smallWidth, smallMedia.width]).toEqual([500, 500]);
  });

  it("o nome do arquivo no disco é aleatório do servidor (32 hex), nunca o que veio do cliente", () => {
    for (const media of t.repo.listMedia(projectId)) expect(media.fileBase).toMatch(/^[0-9a-f]{32}$/);
    expect(filesOnDisk().every(name => /^[0-9a-f]{32}-(800|1600)\.webp$/.test(name))).toBe(true);
  });
});

describe("entrega em /marca/media", () => {
  it("serve o WebP com tipo certo, nosniff e cache longo", async () => {
    const media = t.repo.listMedia(projectId)[0]!;
    const res = await fetch(`${t.base}/marca/media/${media.fileBase}-800.webp`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/webp");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("cache-control")).toContain("immutable");
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("nada fora do padrão é entregue: .., banco, listagem, nome inexistente e arquivo que não é .webp dão 404 sem HTML", async () => {
    fs.writeFileSync(path.join(t.config.mediaDir, "segredo.txt"), "NAO-ENTREGAR");
    const paths = ["/marca/media/..%2f..%2fsite.db", "/marca/media/%2e%2e/%2e%2e/site.db", "/marca/media/", "/marca/media", "/marca/media/segredo.txt", `/marca/media/${"0".repeat(32)}-800.webp`, `/marca/media/${"0".repeat(32)}-999.webp`, "/marca/media/.env"];
    for (const p of paths) {
      const res = await fetch(t.base + p);
      expect(res.status, p).toBeGreaterThanOrEqual(400);
      const text = await res.text();
      expect(text, p).not.toContain("NAO-ENTREGAR");
      expect(res.headers.get("content-type") ?? "", p).not.toContain("text/html");
    }
  });
});

describe("rascunho nunca é público; publicado mostra a imagem", () => {
  it("a API pública não expõe imagem de rascunho; ao publicar aparece na lista e no detalhe; despublicar some", async () => {
    const publicOf = async () => ((await (await fetch(`${t.base}/marca/api/projects`)).json()) as { projects: Array<{ slug: string; images: Array<Record<string, unknown>> }> }).projects.find(p => p.slug === "com-imagens");
    expect(await publicOf()).toBeUndefined();
    expect(t.repo.getPublishedBySlug("com-imagens")).toBeNull();
    await call("POST", `/projects/${projectId}/status`, { status: "published" });
    const visible = (await publicOf())!;
    expect(visible.images.length).toBeGreaterThanOrEqual(3);
    // só os campos da lista branca (sem bytes, sem data, sem id interno)
    for (const image of visible.images) expect(Object.keys(image).sort()).toEqual(["alt", "base", "height", "smallWidth", "width"]);
    expect(t.repo.getPublishedBySlug("com-imagens")!.images.length).toBe(visible.images.length);
    await call("POST", `/projects/${projectId}/status`, { status: "draft" });
    expect(await publicOf()).toBeUndefined();
  });
});

describe("painel: editar texto, ordenar, excluir; proteção do envio", () => {
  it("lista com as imagens, edita o texto alternativo, move (a primeira é a capa) e audita sem o binário", async () => {
    const list = (await (await call("GET", "/projects")).json()) as { projects: Array<{ id: number; images: Array<{ id: number; alt: string }> }> };
    const images = list.projects.find(p => p.id === projectId)!.images;
    expect(images.length).toBeGreaterThanOrEqual(3);
    const [first, second] = images as [typeof images[number], typeof images[number]];
    expect((await call("PUT", `/projects/${projectId}/images/${second.id}`, { alt: "" })).status).toBe(400);
    expect((await call("PUT", `/projects/${projectId}/images/${second.id}`, { alt: "Novo texto alternativo" })).status).toBe(200);
    expect(t.repo.getMedia(second.id)!.alt).toBe("Novo texto alternativo");
    expect(await (await call("POST", `/projects/${projectId}/images/${second.id}/move`, { direction: "up" })).json()).toEqual({ moved: true });
    expect(t.repo.listMedia(projectId)[0]!.id).toBe(second.id);
    expect(await (await call("POST", `/projects/${projectId}/images/${second.id}/move`, { direction: "up" })).json()).toEqual({ moved: false });
    expect(await (await call("POST", `/projects/${projectId}/images/${first.id}/move`, { direction: "down" })).json()).toEqual({ moved: true });
    const audit = JSON.stringify(t.db.prepare("SELECT * FROM audit_log WHERE action LIKE 'site_media%'").all());
    expect(audit).toContain("site_media.added");
    expect(audit).toContain("site_media.alt_changed");
    expect(audit).not.toMatch(/\/9j\/|iVBOR|UklGR/); // início do base64 de JPEG, PNG e WebP
  });

  it("imagem de outro projeto ou inexistente dá 404 (não dá para mexer na imagem de um item pelo id de outro)", async () => {
    const other = t.repo.createProject({ slug: "outro-item", kind: "project", name: "O", tagline: "t", summary: "s", stage: "experimental", status: "draft", featured: false, externalUrl: null, repoUrl: null, technologies: [] }).id;
    const image = t.repo.listMedia(projectId)[0]!;
    expect((await call("DELETE", `/projects/${other}/images/${image.id}`)).status).toBe(404);
    expect((await call("DELETE", `/projects/${projectId}/images/999999`)).status).toBe(404);
    expect((await upload(999999, await png(100, 100))).status).toBe(404);
    expect(t.repo.getMedia(image.id)).not.toBeNull();
  });

  it("excluir uma imagem apaga a linha e os dois arquivos; excluir o projeto apaga todas as imagens do disco", async () => {
    const victim = t.repo.listMedia(projectId)[0]!;
    const files = [800, 1600].map(w => path.join(t.config.mediaDir, `${victim.fileBase}-${w}.webp`));
    expect(files.every(f => fs.existsSync(f))).toBe(true);
    expect((await call("DELETE", `/projects/${projectId}/images/${victim.id}`)).status).toBe(200);
    expect(files.some(f => fs.existsSync(f))).toBe(false);
    expect(t.repo.getMedia(victim.id)).toBeNull();

    const remaining = t.repo.listMedia(projectId).map(m => m.fileBase);
    expect(remaining.length).toBeGreaterThan(0);
    expect((await call("DELETE", `/projects/${projectId}`)).status).toBe(200);
    for (const base of remaining) for (const w of [800, 1600]) expect(fs.existsSync(path.join(t.config.mediaDir, `${base}-${w}.webp`)), `${base}-${w}`).toBe(false);
    expect(filesOnDisk().filter(name => name.endsWith(".webp"))).toEqual([]);
    expect((t.db.prepare("SELECT COUNT(*) AS n FROM site_media").get() as { n: number }).n).toBe(0);
  });

  it("sem sessão: 401 SEM ler o corpo grande; origem de outro site: 403; texto simples: 415", async () => {
    const id = t.repo.createProject({ slug: "protecao", kind: "project", name: "P", tagline: "t", summary: "s", stage: "experimental", status: "draft", featured: false, externalUrl: null, repoUrl: null, technologies: [] }).id;
    const body = JSON.stringify({ alt: "x", data: "A".repeat(6_000_000) });
    const anonymous = await fetch(`${t.base}/marca/api/admin/projects/${id}/images`, { method: "POST", headers: { "Content-Type": "application/json", Origin: t.base }, body });
    expect(anonymous.status).toBe(401);
    expect((await upload(id, await png(100, 100), "x", { ...H, Origin: "https://evil.example" })).status).toBe(403);
    expect((await upload(id, await png(100, 100), "x", { ...H, "Content-Type": "text/plain" })).status).toBe(415);
    expect(t.repo.countMedia(id)).toBe(0);
  });

  it("o limite de corpo grande vale SÓ no envio de imagem: qualquer outra rota continua em 64 kb (413)", async () => {
    const res = await fetch(`${t.base}/marca/api/admin/projects`, { method: "POST", headers: H, body: JSON.stringify({ slug: "x", summary: "s".repeat(200_000) }) });
    expect(res.status).toBe(413);
  });
});
