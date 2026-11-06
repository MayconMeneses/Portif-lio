import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode, type Ref } from "react";

/** Peças visuais do painel (usam os tokens do site: um vocabulário só de raios, bordas e cores). */
type Variant = "primary" | "outline" | "ghost" | "danger";
const VARIANT: Record<Variant, string> = {
  primary: "bg-accent-strong text-white hover:brightness-90 border-transparent",
  outline: "border-line-strong text-ink hover:border-ink bg-transparent",
  ghost: "border-transparent text-ink-soft hover:text-ink",
  danger: "border-transparent bg-[#b42318] text-white hover:bg-[#d92d20]",
};

export function Button({ variant = "outline", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; ref?: Ref<HTMLButtonElement> }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center justify-center rounded-m border px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT[variant]} ${className}`}
      {...props}
    />
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="font-semibold text-ink">{label}</span>
      <span className="mt-1.5 block">{children}</span>
      {hint && <span className="mt-1 block text-xs text-ink-soft">{hint}</span>}
    </label>
  );
}

export const inputClass = "field !min-h-11";

/** Janela de confirmação acessível: foco entra no botão de cancelar, Esc fecha, fundo não fecha por engano. */
export function ConfirmDialog({ open, title, description, confirmLabel, pending, onConfirm, onCancel }: { open: boolean; title: string; description: string; confirmLabel: string; pending?: boolean; onConfirm: () => void; onCancel: () => void }) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    cancel.current?.focus();
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onCancel();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
      <div role="alertdialog" aria-modal="true" aria-labelledby="dialogo-titulo" aria-describedby="dialogo-texto" className="w-full max-w-md rounded-m border border-line-strong bg-bg p-6">
        <h2 id="dialogo-titulo" className="h3">{title}</h2>
        <p id="dialogo-texto" className="mt-3 text-sm text-ink-soft">{description}</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button ref={cancel} onClick={onCancel} disabled={pending}>Cancelar</Button>
          <Button variant="danger" onClick={onConfirm} disabled={pending}>{pending ? "Aplicando…" : confirmLabel}</Button>
        </div>
      </div>
    </div>
  );
}

export function Notice({ kind, children }: { kind: "ok" | "error"; children: ReactNode }) {
  return (
    <p role={kind === "error" ? "alert" : "status"} className={`mt-4 rounded-m border px-4 py-3 text-sm ${kind === "error" ? "border-[#f97066] text-[#fda29b]" : "border-line-strong text-ink"}`}>
      {children}
    </p>
  );
}
