import { withBase } from "./base";
/**
 * Envio do formulário de contato para `POST /marca/api/contact` (serviço do site). As regras abaixo espelham as do
 * servidor (que é quem vale): o navegador só poupa uma viagem e mostra o erro ao lado do campo.
 */
export type ContactInput = { name: string; email: string; whatsapp: string; message: string; website: string };
export type FieldErrors = Partial<Record<"name" | "email" | "whatsapp" | "message", string>>;
export type ContactResult =
  | { ok: true }
  | { ok: false; reason: "validation"; fields: FieldErrors }
  | { ok: false; reason: "rate_limited" }
  | { ok: false; reason: "unavailable" };

const ENDPOINT = withBase("/api/contact");

export function validateContact(input: ContactInput): FieldErrors {
  const errors: FieldErrors = {};
  const name = input.name.trim();
  const email = input.email.trim();
  const whatsapp = input.whatsapp.trim();
  const message = input.message.trim();
  if (name.length < 2) errors.name = "Informe seu nome (pelo menos 2 letras).";
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254) errors.email = "Informe um e-mail válido, como nome@exemplo.com.";
  if (whatsapp && (!/^[0-9+()\-\s]+$/.test(whatsapp) || whatsapp.length > 24)) errors.whatsapp = "Use só números, espaço, parênteses, + e hífen (até 24 caracteres).";
  if (message.length < 10) errors.message = "Escreva pelo menos 10 caracteres.";
  else if (message.length > 2000) errors.message = "A mensagem passa de 2000 caracteres. Resuma um pouco.";
  return errors;
}

/** `telegramConsent`: a pessoa marcou a caixa? Sem marcar, o contato é gravado do mesmo jeito e nenhum dado vai ao Telegram. */
export async function submitContact(input: ContactInput, telegramConsent: boolean): Promise<ContactResult> {
  const fields = validateContact(input);
  if (Object.keys(fields).length > 0) return { ok: false, reason: "validation", fields };
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        name: input.name.trim(),
        email: input.email.trim(),
        whatsapp: input.whatsapp.trim(),
        message: input.message.trim(),
        website: input.website,
        telegramConsent,
      }),
    });
    if (res.ok) return { ok: true };
    if (res.status === 429) return { ok: false, reason: "rate_limited" };
    if (res.status === 400) return { ok: false, reason: "validation", fields: { message: "Confira os campos e tente de novo." } };
    return { ok: false, reason: "unavailable" };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}
