import { withBase } from "../lib/base";
import { useRef, useState, type FormEvent } from "react";
import { ApiError, request, type AdminProject } from "./api";
import { Button, ConfirmDialog, Field, inputClass, Notice } from "./ui";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_IMAGES = 8;
const ACCEPT = "image/png,image/jpeg,image/webp";

/** Lê o arquivo como base64 (sem o prefixo "data:...;base64,"). O servidor decide o tipo pelos bytes, não pelo nome. */
function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
    reader.readAsDataURL(file);
  });
}

const kb = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`);

/**
 * Imagens de um item: enviar (PNG, JPG ou WebP até 5 MB), texto alternativo OBRIGATÓRIO, ordem (a primeira é a
 * capa) e exclusão. O servidor regrava cada imagem em WebP sem metadado; aqui só se confere o óbvio.
 */
export default function Images({ project, onChanged }: { project: AdminProject; onChanged: () => void | Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [toDelete, setToDelete] = useState<AdminProject["images"][number] | null>(null);
  const [editing, setEditing] = useState<{ id: number; alt: string } | null>(null);
  const images = project.images;

  async function run(action: () => Promise<unknown>, okText?: string, then?: () => void) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      if (okText) setMessage({ kind: "ok", text: okText });
      then?.();
      await onChanged();
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Não foi possível concluir a ação." });
    } finally {
      setBusy(false);
    }
  }

  function pick(selected: File | null) {
    setMessage(null);
    if (selected && selected.size > MAX_BYTES) {
      setFile(null);
      if (input.current) input.current.value = "";
      setMessage({ kind: "error", text: `A imagem tem ${kb(selected.size)} e o máximo é 5 MB. Reduza o tamanho e escolha de novo.` });
      return;
    }
    setFile(selected);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!file || busy) return;
    if (!alt.trim()) return void setMessage({ kind: "error", text: "Descreva a imagem no texto alternativo: ele é lido por quem usa leitor de tela." });
    void run(async () => request("POST", `/projects/${project.id}/images`, { alt: alt.trim(), data: await toBase64(file) }), "Imagem enviada.", () => {
      setFile(null);
      setAlt("");
      if (input.current) input.current.value = "";
    });
  }

  return (
    <section aria-labelledby="imagens-titulo" className="mt-5 grid gap-4 rounded-m border border-line bg-bg-raised p-5">
      <h2 id="imagens-titulo" className="h3">Imagens de {project.name}</h2>
      <p className="text-sm text-ink-soft">PNG, JPG ou WebP, até 5 MB (no máximo {MAX_IMAGES}). O servidor regrava cada imagem em WebP, em dois tamanhos, e remove a localização e os dados da câmera. A <strong>primeira</strong> é a capa do cartão.</p>
      {message && <Notice kind={message.kind}>{message.text}</Notice>}

      {images.length === 0 && <p className="text-sm text-ink-soft">Nenhuma imagem ainda.</p>}
      <ul className="grid gap-3">
        {images.map((image, index) => (
          <li key={image.id} className="grid gap-3 rounded-m border border-line p-3 sm:grid-cols-[9rem_1fr]">
            <img src={withBase(`/media/${image.base}-800.webp`)} width={image.smallWidth} height={Math.round((image.height * image.smallWidth) / image.width)} alt={image.alt} className="w-full rounded-s border border-line object-cover" />
            <div className="grid gap-2">
              <p className="text-xs text-ink-soft">{index === 0 ? "Capa · " : ""}{image.width}×{image.height} px · {kb(image.bytes)} no servidor</p>
              {editing?.id === image.id ? (
                <div className="flex flex-wrap gap-2">
                  <input aria-label="Texto alternativo" className={`${inputClass} flex-1`} value={editing.alt} maxLength={200} onChange={e => setEditing({ id: image.id, alt: e.target.value })} />
                  <Button variant="primary" disabled={busy} onClick={() => void run(() => request("PUT", `/projects/${project.id}/images/${image.id}`, { alt: editing.alt }), "Texto alternativo salvo.", () => setEditing(null))}>Salvar</Button>
                  <Button disabled={busy} onClick={() => setEditing(null)}>Cancelar</Button>
                </div>
              ) : (
                <p className="text-sm"><span className="text-ink-soft">Texto alternativo: </span>{image.alt}</p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button disabled={busy} onClick={() => setEditing({ id: image.id, alt: image.alt })}>Editar texto</Button>
                <Button variant="ghost" aria-label={`Subir imagem ${index + 1}`} disabled={busy || index === 0} onClick={() => void run(() => request("POST", `/projects/${project.id}/images/${image.id}/move`, { direction: "up" }))}>Subir</Button>
                <Button variant="ghost" aria-label={`Descer imagem ${index + 1}`} disabled={busy || index === images.length - 1} onClick={() => void run(() => request("POST", `/projects/${project.id}/images/${image.id}/move`, { direction: "down" }))}>Descer</Button>
                <Button variant="ghost" className="ml-auto text-[#fda29b]" disabled={busy} onClick={() => setToDelete(image)}>Excluir</Button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {images.length < MAX_IMAGES ? (
        <form onSubmit={submit} className="grid gap-3 border-t border-line pt-4">
          <Field label="Arquivo da imagem" hint="PNG, JPG ou WebP. HEIC (iPhone), GIF e SVG não são aceitos: converta para JPG ou PNG.">
            <input ref={input} type="file" accept={ACCEPT} className="block w-full text-sm" onChange={e => pick(e.target.files?.[0] ?? null)} />
          </Field>
          <Field label="Texto alternativo (obrigatório)" hint={`Descreva o que a imagem mostra, em uma frase. ${alt.length} de 200 caracteres.`}>
            <input className={inputClass} value={alt} maxLength={200} onChange={e => setAlt(e.target.value)} />
          </Field>
          <div><Button type="submit" variant="primary" disabled={busy || !file}>{busy ? "Enviando…" : "Enviar imagem"}</Button></div>
        </form>
      ) : (
        <p className="border-t border-line pt-4 text-sm text-ink-soft">Este item já tem {MAX_IMAGES} imagens. Exclua uma para enviar outra.</p>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Excluir esta imagem?"
        description="A imagem é apagada do servidor para sempre. Não dá para desfazer."
        confirmLabel="Excluir"
        pending={busy}
        onConfirm={() => { if (toDelete) void run(() => request("DELETE", `/projects/${project.id}/images/${toDelete.id}`), "Imagem excluída.", () => setToDelete(null)); }}
        onCancel={() => setToDelete(null)}
      />
    </section>
  );
}
