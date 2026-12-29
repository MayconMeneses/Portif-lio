-- Autorização do visitante para a cópia completa do contato ir ao Telegram (fora do Brasil). Só migration aditiva.
--   NULL : contato anterior à caixa de autorização (a cópia completa foi enviada).
--   0    : não autorizou: o Telegram recebeu só um aviso, sem dado pessoal. Não há cópia para apagar.
--   1    : autorizou ao enviar o formulário (a data é a do próprio contato, created_at).
ALTER TABLE site_leads ADD COLUMN telegram_consent INTEGER CHECK (telegram_consent IS NULL OR telegram_consent IN (0, 1));
