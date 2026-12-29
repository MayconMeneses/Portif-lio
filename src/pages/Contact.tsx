import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearch } from "wouter";
import { submitContact, validateContact, type ContactInput, type FieldErrors } from "../lib/contact";
import { useProjects } from "../lib/api";
import { PAGE_META, usePageMeta } from "../lib/seo";
import { prefillMessage } from "../shared/contratar";

const EMPTY: ContactInput = { name: "", email: "", whatsapp: "", message: "", website: "" };

type Status = "idle" | "sending" | "sent" | "error";

/** Rótulo acima, ajuda opcional, erro abaixo, ligados por aria-describedby. Nada de placeholder como rótulo. */
function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="lbl">{label}</label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="mt-1.5 text-sm text-ink-soft">{hint}</p>}
      {error && <p id={`${id}-erro`} className="mt-1.5 text-sm font-medium text-[#ffb4a8]">{error}</p>}
    </div>
  );
}

export default function Contact() {
  usePageMeta("/contato", PAGE_META["/contato"]);
  const base = useId();
  const [values, setValues] = useState<ContactInput>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<Status>("idle");
  const [problem, setProblem] = useState("");
  // Começa sempre desmarcada: autorização só vale se a pessoa agir.
  const [telegramConsent, setTelegramConsent] = useState(false);

  // Chegada pela página /contratar: ?sistema=<slug> preenche a mensagem inicial (o usuário pode editar).
  const systemSlug = new URLSearchParams(useSearch()).get("sistema");
  const projects = useProjects();
  const [prefilled, setPrefilled] = useState(false);
  useEffect(() => {
    if (prefilled || projects.status !== "ready") return;
    const message = prefillMessage(values.message, systemSlug, projects.projects);
    if (message) {
      setValues(current => ({ ...current, message }));
      setPrefilled(true);
    }
  }, [prefilled, projects, systemSlug, values.message]);

  const set = (key: keyof ContactInput) => (event: { target: { value: string } }) => setValues(current => ({ ...current, [key]: event.target.value }));
  const ids = { name: `${base}-nome`, email: `${base}-email`, whatsapp: `${base}-whatsapp`, message: `${base}-mensagem` };
  const describe = (key: keyof FieldErrors, hint?: boolean) => (errors[key] ? `${ids[key]}-erro` : hint ? `${ids[key]}-hint` : undefined);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (status === "sending") return;
    const found = validateContact(values);
    setErrors(found);
    setProblem("");
    if (Object.keys(found).length > 0) {
      document.getElementById(ids[Object.keys(found)[0] as keyof FieldErrors])?.focus();
      return;
    }
    setStatus("sending");
    const result = await submitContact(values, telegramConsent);
    if (result.ok) {
      setStatus("sent");
      setValues(EMPTY);
      setTelegramConsent(false);
      return;
    }
    setStatus("error");
    if (result.reason === "validation") setErrors(result.fields);
    setProblem(
      result.reason === "rate_limited"
        ? "Muitos envios em pouco tempo. Aguarde alguns minutos e tente de novo."
        : result.reason === "validation"
          ? "Confira os campos destacados e tente de novo."
          : "Não foi possível enviar agora. Seus dados continuam na tela: tente de novo em instantes.",
    );
  }

  if (status === "sent") {
    return (
      <section aria-labelledby="titulo" className="max-w-2xl">
        <h1 id="titulo" className="h1">Mensagem enviada</h1>
        <p role="status" className="lead mt-4">Recebi o seu contato. Vou responder pelo e-mail ou pelo WhatsApp que você informou.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className="btn btn-primary">Voltar ao início</Link>
          <Link href="/projetos" className="btn btn-ghost">Ver projetos</Link>
        </div>
      </section>
    );
  }

  const sending = status === "sending";
  return (
    <section aria-labelledby="titulo" className="max-w-2xl">
      <h1 id="titulo" className="h1">Falar comigo</h1>
      <p className="lead mt-4">Conte o que você precisa. Respondo pelo e-mail ou pelo WhatsApp que você informar.</p>

      <form onSubmit={onSubmit} noValidate className="mt-10 grid gap-6">
        {problem && <p role="alert" className="rounded-m border border-line-strong p-4 font-medium">{problem}</p>}

        <Field id={ids.name} label="Nome" error={errors.name}>
          <input id={ids.name} name="name" className="field" autoComplete="name" maxLength={120} required value={values.name} onChange={set("name")} aria-invalid={!!errors.name} aria-describedby={describe("name")} />
        </Field>
        <Field id={ids.email} label="E-mail" error={errors.email}>
          <input id={ids.email} name="email" type="email" className="field" autoComplete="email" maxLength={254} required value={values.email} onChange={set("email")} aria-invalid={!!errors.email} aria-describedby={describe("email")} />
        </Field>
        <Field id={ids.whatsapp} label="WhatsApp (opcional)" hint="Se preferir ser respondido por lá." error={errors.whatsapp}>
          <input id={ids.whatsapp} name="whatsapp" type="tel" inputMode="tel" className="field" autoComplete="tel" maxLength={24} value={values.whatsapp} onChange={set("whatsapp")} aria-invalid={!!errors.whatsapp} aria-describedby={describe("whatsapp", true)} />
        </Field>
        <Field id={ids.message} label="Mensagem" hint={`${values.message.trim().length} de 2000 caracteres`} error={errors.message}>
          <textarea id={ids.message} name="message" className="field" maxLength={2000} required value={values.message} onChange={set("message")} aria-invalid={!!errors.message} aria-describedby={describe("message", true)} />
        </Field>

        {/* Campo-isca: fora da tela, fora da ordem de tabulação e escondido de leitor de tela. Pessoa não vê; robô costuma preencher. */}
        <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
          <label>Não preencha este campo<input name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={set("website")} /></label>
        </div>

        <div className="rounded-m border border-line-strong p-4 text-sm">
          <label htmlFor={`${base}-telegram`} className="flex cursor-pointer items-start gap-3">
            <input id={`${base}-telegram`} type="checkbox" className="mt-0.5 size-6 shrink-0 accent-accent-strong" checked={telegramConsent} onChange={event => setTelegramConsent(event.target.checked)} aria-describedby={`${base}-telegram-hint`} />
            <span><strong>Opcional:</strong> autorizo o envio de uma cópia deste contato (nome, e-mail, WhatsApp e mensagem) ao Telegram de Maycon Meneses. O Telegram é uma empresa estrangeira e pode guardar esses dados fora do Brasil.</span>
          </label>
          <p id={`${base}-telegram-hint`} className="mt-2 pl-9 text-ink-soft">Sem marcar, sua mensagem chega do mesmo jeito, pelo painel do site. Você pode retirar a autorização quando quiser.</p>
        </div>

        <p className="text-sm text-ink-soft">
          Uso estes dados para responder a você. Veja a <Link href="/privacidade" className="underline underline-offset-4">Política de Privacidade</Link>. Não envie senhas, documentos nem dados sensíveis. Formulário para maiores de 18 anos.
        </p>
        <div>
          <button type="submit" className="btn btn-primary" disabled={sending} aria-busy={sending}>
            {sending ? "Enviando…" : "Enviar mensagem"}
          </button>
        </div>
      </form>
    </section>
  );
}
