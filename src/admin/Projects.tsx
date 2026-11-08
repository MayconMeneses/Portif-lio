import { BASE, withBase } from "../lib/base";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError, request, type AdminProject, type Kind, type Stage } from "./api";
import Images from "./Images";
import { Button, ConfirmDialog, Field, inputClass, Notice } from "./ui";

type Draft = {
  id: number | null; slug: string; kind: Kind; name: string; tagline: string; summary: string; stage: Stage;
  externalUrl: string; repoUrl: string; technologies: string; status: "draft" | "published"; featured: boolean;
};

const STAGES: Record<Stage, string> = { no_ar: "No ar", finalizado: "Finalizado", em_desenvolvimento: "Em desenvolvimento", experimental: "Experimental" };
const KINDS: Record<Kind, string> = { system: "Sistema", project: "Projeto" };
const EMPTY: Draft = { id: null, slug: "", kind: "system", name: "", tagline: "", summary: "", stage: "em_desenvolvimento", externalUrl: "", repoUrl: "", technologies: "", status: "draft", featured: false };

const slugify = (text: string) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
const publicPath = (item: AdminProject) => withBase(`/${item.kind === "system" ? "sistemas" : "projetos"}/${item.slug}`);
const toList = (text: string) => text.split(",").map(part => part.trim()).filter(Boolean);

export default function Projects() {
  const [items, setItems] = useState<AdminProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [toDelete, setToDelete] = useState<AdminProject | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setItems((await request<{ projects: AdminProject[] }>("GET", "/projects")).projects);
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof ApiError ? e.message : "Não foi possível carregar." });
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  /** Executa uma ação, mostra o resultado e recarrega a lista. */
  async function run(action: () => Promise<unknown>, okText: string, then?: () => void) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ kind: "ok", text: okText });
      then?.();
      await load();
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof ApiError ? e.message : "Não foi possível concluir a ação." });
    } finally {
      setBusy(false);
    }
  }

  const edit = (item: AdminProject) => {
    setMessage(null);
    setSlugTouched(true);
    setDraft({ id: item.id, slug: item.slug, kind: item.kind, name: item.name, tagline: item.tagline, summary: item.summary, stage: item.stage, externalUrl: item.externalUrl ?? "", repoUrl: item.repoUrl ?? "", technologies: item.technologies.join(", "), status: item.status, featured: item.featured });
  };
  const patch = (changes: Partial<Draft>) => setDraft(current => (current ? { ...current, ...changes } : current));

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!draft || busy) return;
    const common = { name: draft.name, tagline: draft.tagline, summary: draft.summary, stage: draft.stage, externalUrl: draft.externalUrl.trim() || null, repoUrl: draft.repoUrl.trim() || null, technologies: toList(draft.technologies) };
    if (draft.id === null) void run(() => request("POST", "/projects", { ...common, slug: draft.slug, kind: draft.kind, status: draft.status, featured: draft.featured }), "Item criado.", () => setDraft(null));
    else void run(() => request("PUT", `/projects/${draft.id}`, common), "Alterações salvas.", () => setDraft(null));
  }

  const selectClass = "field !min-h-11";
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="h2">Vitrine do site</h1>
          <p className="mt-2 max-w-xl text-sm text-ink-soft">Sistemas e projetos que aparecem no site. Só os <strong>publicados</strong> ficam visíveis ao público; rascunhos ficam só aqui.</p>
        </div>
        <Button variant="primary" disabled={draft !== null} onClick={() => { setMessage(null); setSlugTouched(false); setDraft({ ...EMPTY }); }}>Novo item</Button>
      </div>

      {message && <Notice kind={message.kind}>{message.text}</Notice>}

      {draft && (
        <form onSubmit={onSubmit} className="mt-5 grid gap-4 rounded-m border border-line bg-bg-raised p-5">
          <h2 className="h3">{draft.id === null ? "Novo item" : `Editar: ${draft.name}`}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tipo" hint="Depois de criado, o tipo não muda (faz parte do endereço público). Para trocar, crie de novo e exclua este.">
              <select className={selectClass} value={draft.kind} disabled={draft.id !== null} onChange={e => patch({ kind: e.target.value as Kind })}>
                {(Object.keys(KINDS) as Kind[]).map(kind => <option key={kind} value={kind}>{KINDS[kind]}</option>)}
              </select>
            </Field>
            <Field label="Endereço (slug)" hint={`Aparece na URL: ${BASE}/${draft.kind === "system" ? "sistemas" : "projetos"}/${draft.slug || "…"}. Só letras minúsculas, números e hífen. Não muda depois.`}>
              <input className={inputClass} value={draft.slug} disabled={draft.id !== null} required maxLength={80} onChange={e => { setSlugTouched(true); patch({ slug: e.target.value }); }} />
            </Field>
          </div>
          <Field label="Nome">
            <input className={inputClass} value={draft.name} required maxLength={120} onChange={e => patch(slugTouched || draft.id !== null ? { name: e.target.value } : { name: e.target.value, slug: slugify(e.target.value) })} />
          </Field>
          <Field label="Frase curta" hint={`${draft.tagline.length} de 200 caracteres`}>
            <input className={inputClass} value={draft.tagline} required maxLength={200} onChange={e => patch({ tagline: e.target.value })} />
          </Field>
          <Field label="Resumo" hint={`${draft.summary.length} de 1200 caracteres. Só fatos verdadeiros: nada de número de clientes ou depoimento inventado.`}>
            <textarea className="field" value={draft.summary} required maxLength={1200} onChange={e => patch({ summary: e.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Estágio">
              <select className={selectClass} value={draft.stage} onChange={e => patch({ stage: e.target.value as Stage })}>
                {(Object.keys(STAGES) as Stage[]).map(stage => <option key={stage} value={stage}>{STAGES[stage]}</option>)}
              </select>
            </Field>
            <Field label="Tecnologias" hint="Separe por vírgula (até 12)."><input className={inputClass} value={draft.technologies} onChange={e => patch({ technologies: e.target.value })} /></Field>
            <Field label="Endereço do produto (opcional)" hint="https://... ou um caminho interno que comece com uma barra."><input className={inputClass} value={draft.externalUrl} maxLength={300} onChange={e => patch({ externalUrl: e.target.value })} /></Field>
            <Field label="Repositório (opcional)" hint="https://github.com/..."><input className={inputClass} value={draft.repoUrl} maxLength={300} onChange={e => patch({ repoUrl: e.target.value })} /></Field>
          </div>
          {draft.id === null && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Situação inicial">
                <select className={selectClass} value={draft.status} onChange={e => patch({ status: e.target.value as "draft" | "published" })}>
                  <option value="draft">Rascunho (não aparece no site)</option>
                  <option value="published">Publicado (aparece no site)</option>
                </select>
              </Field>
              <label className="flex min-h-11 items-center gap-2 pt-6 text-sm"><input type="checkbox" checked={draft.featured} onChange={e => patch({ featured: e.target.checked })} /> Destacar na página inicial</label>
            </div>
          )}
          <div className="flex gap-2">
            <Button type="submit" variant="primary" disabled={busy}>{busy ? "Salvando…" : "Salvar"}</Button>
            <Button onClick={() => setDraft(null)} disabled={busy}>Cancelar</Button>
          </div>
        </form>
      )}

      {draft && draft.id !== null && (() => {
        const current = items.find(item => item.id === draft.id);
        return current ? <Images project={current} onChanged={load} /> : null;
      })()}

      <div className="mt-5 grid gap-3">
        {loading && <p className="text-sm text-ink-soft">Carregando…</p>}
        {!loading && items.length === 0 && <p className="rounded-m border border-line p-6 text-sm text-ink-soft">Nenhum item ainda. Use "Novo item" para cadastrar o primeiro.</p>}
        {items.map((item, index) => {
          const published = item.status === "published";
          return (
            <article key={item.id} className="rounded-m border border-line bg-bg-raised p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">{item.name}</h2>
                  <p className="mt-0.5 text-xs text-ink-soft">{KINDS[item.kind]} · {STAGES[item.stage]} · <code>{item.slug}</code>{item.featured ? " · Em destaque" : ""}</p>
                </div>
                <span className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${published ? "border-[#4ade80] text-[#4ade80]" : "border-[#fbbf24] text-[#fbbf24]"}`}>
                  {published ? "Publicado" : "Rascunho (oculto no site)"}
                </span>
              </div>
              <p className="mt-2 text-sm">{item.tagline}</p>
              {published && <a href={publicPath(item)} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 items-center text-xs font-semibold text-accent underline underline-offset-2">Ver no site (abre em nova aba)</a>}
              <div className="mt-2 flex flex-wrap gap-2">
                <Button onClick={() => edit(item)} disabled={busy}>Editar</Button>
                <Button disabled={busy} onClick={() => void run(() => request("POST", `/projects/${item.id}/status`, { status: published ? "draft" : "published" }), published ? "Despublicado: saiu do site." : "Publicado: já aparece no site.")}>{published ? "Despublicar" : "Publicar"}</Button>
                <Button disabled={busy} onClick={() => void run(() => request("POST", `/projects/${item.id}/featured`, { featured: !item.featured }), item.featured ? "Destaque removido." : "Marcado como destaque.")}>{item.featured ? "Remover destaque" : "Destacar"}</Button>
                <Button variant="ghost" aria-label={`Subir ${item.name}`} disabled={busy || index === 0} onClick={() => void run(() => request("POST", `/projects/${item.id}/move`, { direction: "up" }), "Ordem atualizada.")}>Subir</Button>
                <Button variant="ghost" aria-label={`Descer ${item.name}`} disabled={busy || index === items.length - 1} onClick={() => void run(() => request("POST", `/projects/${item.id}/move`, { direction: "down" }), "Ordem atualizada.")}>Descer</Button>
                <Button variant="ghost" className="ml-auto text-[#fda29b]" disabled={busy} onClick={() => setToDelete(item)}>Excluir</Button>
              </div>
            </article>
          );
        })}
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        title="Excluir este item?"
        description={toDelete ? `"${toDelete.name}" será apagado para sempre${toDelete.status === "published" ? " e sai do site na hora" : ""}. Não dá para desfazer. Se quiser só tirar do ar, use "Despublicar".` : ""}
        confirmLabel="Excluir"
        pending={busy}
        onConfirm={() => { if (toDelete) void run(() => request("DELETE", `/projects/${toDelete.id}`), `"${toDelete.name}" foi excluído.`, () => setToDelete(null)); }}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
