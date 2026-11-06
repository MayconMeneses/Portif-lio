-- Imagens dos projetos (Fase 4). Os arquivos ficam em disco (volume do serviço); aqui só os metadados.
-- Só migration aditiva. O arquivo é sempre regravado pelo servidor (WebP em 2 larguras) com nome aleatório.
CREATE TABLE site_media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES site_projects (id) ON DELETE CASCADE,
  file_base TEXT NOT NULL UNIQUE CHECK (length(file_base) = 32),
  width INTEGER NOT NULL CHECK (width > 0),
  height INTEGER NOT NULL CHECK (height > 0),
  small_width INTEGER NOT NULL CHECK (small_width > 0),
  bytes INTEGER NOT NULL CHECK (bytes > 0),
  alt TEXT NOT NULL CHECK (length(alt) BETWEEN 1 AND 200),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX site_media_project_idx ON site_media (project_id, sort_order);
