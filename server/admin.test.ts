import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startTestApp, type TestApp } from "./testUtil.js";

/** Painel: contatos e projetos (validação, XSS por URL, slug imutável, ordem, auditoria sem dados pessoais). */
let t: TestApp;
let H: Record<string, string>;
beforeAll(async () => {
  t = await startTestApp();
  H = t.adminHeaders();
});
afterAll(async () => { await t.close(); });

const call = (method: string, path: string, body?: unknown, headers = H) =>
  fetch(`${t.base}/marca/api/admin${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
const NEW = { slug: "novo-sistema", kind: "system", name: "Novo", tagline: "Uma frase", summary: "Um resumo.", stage: "em_desenvolvimento", externalUrl: "https://exemplo.com.br/x", repoUrl: null, technologies: ["TypeScript"] };
const auditActions = () => (t.db.prepare("SELECT action FROM audit_log WHERE action LIKE 'site_%' ORDER BY id").all() as Array<{ action: string }>).map(row => row.action);

describe("projetos: validação", () => {
  it("recusa endereço perigoso nos dois campos, na criação e na edição, sem gravar", async () => {
    for (const field of ["externalUrl", "repoUrl"])
      for (const url of ["javascript:alert(1)", "//evil.com", "/\\evil.com", "http://exemplo.com", "data:text/html,x", "https:///semhost"])
        expect((await call("POST", "/projects", { ...NEW, slug: "x-" + field, [field]: url })).status, `${field} ${url}`).toBe(400);
    expect(t.repo.listAllProjects().some(p => p.slug.startsWith("x-"))).toBe(false);
  });

  it("recusa slug inválido e textos acima do limite da coluna", async () => {
    const bad: Array<Record<string, unknown>> = [
      { slug: "Maiuscula" }, { slug: "com espaço" }, { slug: "-comeca" }, { slug: "termina-" }, { slug: "dois--hifens" }, { slug: "a".repeat(81) },
      { name: "n".repeat(121) }, { tagline: "t".repeat(201) }, { summary: "s".repeat(1201) }, { name: "   " }, { stage: "pronto" }, { kind: "servico" },
      { technologies: Array.from({ length: 13 }, (_, i) => `t${i}`) }, { technologies: ["x".repeat(41)] }, { extra: "campo desconhecido" },
    ];
    for (const patch of bad) expect((await call("POST", "/projects", { ...NEW, ...patch })).status, JSON.stringify(patch).slice(0, 50)).toBe(400);
  });

  it("cria como rascunho por padrão, sem destaque, remove tecnologia repetida; slug repetido dá 409", async () => {
    const res = await call("POST", "/projects", { ...NEW, technologies: ["React", "React", " Node.js "] });
    expect(res.status).toBe(201);
    const created = t.repo.getProject((await res.json() as { id: number }).id)!;
    expect(created).toMatchObject({ status: "draft", featured: false, technologies: ["React", "Node.js"] });
    expect((await call("POST", "/projects", NEW)).status).toBe(409);
  });

  it("slug e tipo NÃO mudam na edição: mandar qualquer um é recusado; a edição normal funciona", async () => {
    const id = t.repo.listAllProjects().find(p => p.slug === "novo-sistema")!.id;
    const fields = { name: "Editado", tagline: "x", summary: "x", stage: "finalizado", externalUrl: null, repoUrl: null, technologies: ["A"] };
    expect((await call("PUT", `/projects/${id}`, { ...fields, slug: "outro" })).status).toBe(400);
    expect((await call("PUT", `/projects/${id}`, { ...fields, kind: "project" })).status).toBe(400);
    expect((await call("PUT", `/projects/${id}`, { ...fields, externalUrl: "javascript:alert(1)" })).status).toBe(400);
    expect((await call("PUT", `/projects/${id}`, fields)).status).toBe(200);
    expect(t.repo.getProject(id)).toMatchObject({ slug: "novo-sistema", kind: "system", name: "Editado", stage: "finalizado", status: "draft" });
  });
});

describe("projetos: publicar, ordem e exclusão", () => {
  it("rascunho NÃO aparece no público; publicar mostra; despublicar some (lista e página)", async () => {
    const id = (await (await call("POST", "/projects", { ...NEW, slug: "ciclo-publico" })).json() as { id: number }).id;
    const publicSlugs = async () => ((await (await fetch(`${t.base}/marca/api/projects`)).json()) as { projects: Array<{ slug: string }> }).projects.map(p => p.slug);
    expect(await publicSlugs()).not.toContain("ciclo-publico");
    expect(t.repo.getPublishedBySlug("ciclo-publico")).toBeNull();
    await call("POST", `/projects/${id}/status`, { status: "published" });
    expect(await publicSlugs()).toContain("ciclo-publico");
    expect(t.repo.getPublishedBySlug("ciclo-publico")).not.toBeNull();
    await call("POST", `/projects/${id}/status`, { status: "draft" });
    expect(await publicSlugs()).not.toContain("ciclo-publico");
    expect((await call("GET", "/projects")).status).toBe(200);
    expect(t.repo.listAllProjects().map(p => p.slug)).toContain("ciclo-publico");
  });

  it("mover (subir E descer) muda a ordem pública, só dentro do mesmo grupo de destaque", async () => {
    const make = async (slug: string) => (await (await call("POST", "/projects", { ...NEW, slug })).json() as { id: number }).id;
    const [a, b, c] = [await make("ord-a"), await make("ord-b"), await make("ord-c")];
    for (const id of [a, b, c]) await call("POST", `/projects/${id}/status`, { status: "published" });
    const order = () => t.repo.listPublishedProjects().map(p => p.slug).filter(s => s.startsWith("ord-"));
    expect(order()).toEqual(["ord-a", "ord-b", "ord-c"]);
    await call("POST", `/projects/${c}/move`, { direction: "up" });
    expect(order()).toEqual(["ord-a", "ord-c", "ord-b"]);
    await call("POST", `/projects/${c}/move`, { direction: "up" });
    expect(order()).toEqual(["ord-c", "ord-a", "ord-b"]);
    // regressão: "descer" já virou no-op uma vez
    expect(await (await call("POST", `/projects/${a}/move`, { direction: "down" })).json()).toEqual({ moved: true });
    expect(order()).toEqual(["ord-c", "ord-b", "ord-a"]);
    await call("POST", `/projects/${c}/featured`, { featured: true });
    expect(order()[0]).toBe("ord-c");
    expect(await (await call("POST", `/projects/${c}/move`, { direction: "down" })).json()).toEqual({ moved: false });
    await call("POST", `/projects/${c}/featured`, { featured: false });
  });

  it("excluir remove do painel e do público; id inexistente dá 404 sem auditar", async () => {
    const id = (await (await call("POST", "/projects", { ...NEW, slug: "para-excluir" })).json() as { id: number }).id;
    const before = auditActions().length;
    expect((await call("DELETE", `/projects/${id}`)).status).toBe(200);
    expect(t.repo.getProject(id)).toBeNull();
    expect(auditActions().length).toBe(before + 1);
    const count = auditActions().length;
    for (const [method, path, body] of [["DELETE", "/projects/9999", undefined], ["PUT", "/projects/9999", { name: "x", tagline: "x", summary: "x", stage: "no_ar", externalUrl: null, repoUrl: null, technologies: [] }], ["POST", "/projects/9999/status", { status: "draft" }], ["POST", "/projects/9999/featured", { featured: true }], ["POST", "/projects/9999/move", { direction: "up" }]] as const) {
      expect((await call(method, path, body)).status, `${method} ${path}`).toBe(404);
    }
    expect(auditActions().length).toBe(count);
    expect((await call("DELETE", "/projects/abc")).status).toBe(400);
  });
});

describe("contatos no painel", () => {
  it("lista com contagem por status, muda status, exclui, e audita sem o conteúdo do contato", async () => {
    const lead = t.repo.createLead({ name: "Ana Privada", email: "ana.privada@exemplo.com", whatsapp: "88999990000", message: "Mensagem secreta do visitante aqui." });
    if (!lead.created) throw new Error("preparação");
    const list = (await (await call("GET", "/leads")).json()) as { leads: Array<{ id: number }>; counts: Record<string, number> };
    expect(list.leads.some(l => l.id === lead.lead.id)).toBe(true);
    expect(list.counts.new).toBeGreaterThanOrEqual(1);
    expect((await call("POST", `/leads/${lead.lead.id}/status`, { status: "apagado" })).status).toBe(400);
    expect((await call("POST", `/leads/${lead.lead.id}/status`, { status: "answered" })).status).toBe(200);
    expect(t.repo.getLead(lead.lead.id)!.status).toBe("answered");
    expect(((await (await call("GET", "/leads?status=answered")).json()) as { leads: unknown[] }).leads.length).toBeGreaterThanOrEqual(1);
    expect((await call("GET", "/leads?status=invalido")).status).toBe(400);
    expect((await call("DELETE", `/leads/${lead.lead.id}`)).status).toBe(200);
    expect(t.repo.getLead(lead.lead.id)).toBeNull();
    expect((await call("DELETE", `/leads/${lead.lead.id}`)).status).toBe(404);
    const log = JSON.stringify(t.db.prepare("SELECT * FROM audit_log WHERE action LIKE 'site_lead%'").all());
    expect(log).toContain("site_lead.status_changed");
    expect(log).not.toMatch(/ana\.privada|secreta|88999990000|Ana Privada/);
  });
});

describe("painel: proteção das ações", () => {
  it("ação que muda algo exige JSON e origem do próprio site (mesmo com sessão válida)", async () => {
    const id = t.repo.listAllProjects()[0]!.id;
    const forged = { ...H, Origin: "https://evil.example" };
    expect((await call("POST", `/projects/${id}/status`, { status: "draft" }, forged)).status).toBe(403);
    expect((await call("DELETE", `/projects/${id}`, undefined, forged)).status).toBe(403);
    const text = { ...H, "Content-Type": "text/plain" };
    expect((await call("POST", `/projects/${id}/status`, { status: "draft" }, text)).status).toBe(415);
    expect(t.repo.getProject(id)).not.toBeNull();
  });

  it("cada operação grava auditoria com antes e depois", () => {
    const actions = auditActions();
    for (const wanted of ["site_project.created", "site_project.updated", "site_project.status_changed", "site_project.featured_changed", "site_project.moved", "site_project.deleted"]) expect(actions).toContain(wanted);
  });
});
