-- Contagem de visualizações por página e por dia (Fase 6D, item 9). Só migration aditiva.
-- PRIVACIDADE: a tabela guarda apenas dia, caminho da página e um contador. Nenhum IP, user agent, cookie ou
-- identificador entra aqui, de propósito: é dado agregado, que não identifica ninguém.
CREATE TABLE site_pageviews (
  day TEXT NOT NULL CHECK (length(day) = 10),
  path TEXT NOT NULL CHECK (length(path) BETWEEN 1 AND 120),
  views INTEGER NOT NULL DEFAULT 0 CHECK (views >= 0),
  PRIMARY KEY (day, path)
);
