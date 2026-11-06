-- Configurações editáveis do site (Fase 5: tema). Chave e valor em JSON. Só migration aditiva.
-- "Restaurar padrão" APAGA a linha (não copia os padrões para ela): mudanças futuras nos padrões continuam valendo.
CREATE TABLE site_settings (
  key TEXT PRIMARY KEY CHECK (length(key) BETWEEN 1 AND 40),
  value TEXT NOT NULL CHECK (length(value) <= 2000),
  updated_at INTEGER NOT NULL
);
