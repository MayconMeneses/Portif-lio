-- Lembretes dos compromissos da Política (Fase 6D). Só migration aditiva: 4 colunas novas, todas opcionais, em site_leads.
-- Nenhuma delas guarda dado pessoal: são só datas (milissegundos) de ações do dono e de avisos enviados.
--   telegram_copy_deleted_at : quando o dono marcou "já apaguei" a cópia do contato no Telegram.
--   reminder_copy_sent_at    : quando o lembrete de 7 dias antes dos 12 meses foi ENVIADO com sucesso.
--   data_request_at          : quando o dono marcou o contato como "pedido de dados" (prazo de 15 dias a partir do recebimento).
--   reminder_request_sent_at : quando o lembrete do pedido de dados (dia 8) foi ENVIADO com sucesso.
ALTER TABLE site_leads ADD COLUMN telegram_copy_deleted_at INTEGER;
ALTER TABLE site_leads ADD COLUMN reminder_copy_sent_at INTEGER;
ALTER TABLE site_leads ADD COLUMN data_request_at INTEGER;
ALTER TABLE site_leads ADD COLUMN reminder_request_sent_at INTEGER;
