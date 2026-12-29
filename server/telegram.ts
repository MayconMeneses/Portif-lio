import type { Config } from "./config.js";

export type SendOutcome = { sent: true } | { sent: false; reason: string };
export type Notifier = (text: string) => Promise<SendOutcome>;

/** `parse_mode: "HTML"` do Telegram: tudo que vem de um visitante anônimo passa por aqui antes. */
export function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Aviso de novo contato com o conteúdo completo. SÓ para quem marcou a autorização no formulário (2026-12-29).
 * Todo campo é escapado: um "<a href>" digitado pelo visitante não pode virar link clicável no Telegram.
 */
export function buildNewLeadMessage(params: { id: number; name: string; email: string; whatsapp?: string | null; message: string }): string {
  return [
    "📩 <b>Novo contato pelo site</b>",
    `Nome: <b>${escapeHtml(params.name)}</b>`,
    `E-mail: ${escapeHtml(params.email)}`,
    params.whatsapp?.trim() ? `WhatsApp: ${escapeHtml(params.whatsapp.trim())}` : null,
    "",
    escapeHtml(params.message),
    "",
    `Contato #${params.id}. Responda pelo e-mail ou WhatsApp acima e marque o status no painel do site.`,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

/** Aviso de quem NÃO autorizou a cópia: nenhum dado pessoal sai do servidor, só o número do contato e o endereço do painel. */
export function buildNewLeadNotice(params: { id: number; panelUrl: string }): string {
  return ["📩 <b>Novo contato pelo site</b>", `Contato #${params.id}. A pessoa não autorizou a cópia no Telegram.`, `Leia no painel: ${params.panelUrl}`].join("\n");
}

/** Envio ao Telegram do dono. Em branco = desligado (só registra). Nunca lança: falha de aviso não derruba nada. */
export function createNotifier(config: Pick<Config, "telegramBotToken" | "telegramChatId">): Notifier {
  return async text => {
    if (!config.telegramBotToken || !config.telegramChatId) {
      console.log(`[telegram] (não configurado) ${text.slice(0, 80).replace(/\n/g, " ")}`);
      return { sent: false, reason: "not-configured" };
    }
    try {
      const response = await fetch(`https://api.telegram.org/bot${config.telegramBotToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: config.telegramChatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
        // Sem limite, um Telegram que não responde deixaria o envio pendurado para sempre (e os lembretes/expurgo junto).
        // O erro de timeout cai no catch abaixo, como qualquer falha de rede.
        signal: AbortSignal.timeout(10_000),
      });
      // Registra só o MOTIVO (nunca o texto, que pode ter dado pessoal, nem o token): sem isto, um token revogado falha em silêncio.
      if (!response.ok) {
        console.warn(`[telegram] envio recusado: http-${response.status}`);
        return { sent: false, reason: `http-${response.status}` };
      }
      return { sent: true };
    } catch {
      console.warn("[telegram] envio falhou: network");
      return { sent: false, reason: "network" };
    }
  };
}
