/**
 * Prazos dos compromissos da Política de Privacidade. Módulo puro, compartilhado pelo servidor (lembretes) e pelo painel
 * (o que aparece na tela), para os dois contarem a mesma coisa.
 *
 * - Cópia do contato no Telegram: apagada em até 12 meses (o mesmo prazo em que o contato sai do banco).
 * - Pedido de dados (acesso, correção, exclusão...): resposta em até 15 dias (regra que o dono adota; não é parecer jurídico).
 * - Lembrete: 1 semana antes de cada prazo.
 */
export const DAY_MS = 24 * 60 * 60 * 1000;
export const RETENTION_DAYS = 365;
export const DATA_REQUEST_DAYS = 15;
export const REMINDER_BEFORE_DAYS = 7;

/** Quando o contato (e, pela regra do dono, a cópia no Telegram) completa 12 meses. */
export const copyDeadline = (createdAt: number): number => createdAt + RETENTION_DAYS * DAY_MS;
/** Quando vence a resposta a um pedido de dados: 15 dias depois de o contato chegar (é o formulário que marca o recebimento). */
export const dataRequestDeadline = (createdAt: number): number => createdAt + DATA_REQUEST_DAYS * DAY_MS;
/** Quando começa a valer o lembrete (7 dias antes do prazo). */
export const reminderStart = (deadline: number): number => deadline - REMINDER_BEFORE_DAYS * DAY_MS;

/** Chave do dia "AAAA-MM-DD" no fuso de Fortaleza (UTC-3, sem horário de verão). */
export function dayKeyBR(ms: number): string {
  return new Date(ms - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Dia "dd/mm/aaaa" no fuso de Fortaleza (UTC-3, sem horário de verão). */
export function formatDayBR(ms: number): string {
  const [year, month, day] = new Date(ms - 3 * 60 * 60 * 1000).toISOString().slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}
