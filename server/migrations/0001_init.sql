-- Banco próprio do site MM System Creator (SQLite). Só migrations aditivas.
-- SQLite não impõe o tamanho de varchar: os CHECK abaixo são a segunda camada (a primeira é o zod da API).

CREATE TABLE site_projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE CHECK (length(slug) BETWEEN 1 AND 80),
  kind TEXT NOT NULL CHECK (kind IN ('system', 'project')),
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  tagline TEXT NOT NULL CHECK (length(tagline) BETWEEN 1 AND 200),
  summary TEXT NOT NULL CHECK (length(summary) BETWEEN 1 AND 1200),
  stage TEXT NOT NULL CHECK (stage IN ('no_ar', 'finalizado', 'em_desenvolvimento', 'experimental')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  external_url TEXT CHECK (external_url IS NULL OR length(external_url) <= 300),
  repo_url TEXT CHECK (repo_url IS NULL OR length(repo_url) <= 300),
  technologies TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Contatos do formulário. Dado pessoal: só o que o visitante digitou. SEM IP e SEM user agent.
CREATE TABLE site_leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  email TEXT NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
  whatsapp TEXT CHECK (whatsapp IS NULL OR length(whatsapp) <= 24),
  message TEXT NOT NULL CHECK (length(message) BETWEEN 1 AND 2000),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'answered', 'archived')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX site_leads_status_idx ON site_leads (status);
CREATE INDEX site_leads_created_idx ON site_leads (created_at);
CREATE INDEX site_leads_email_created_idx ON site_leads (email, created_at);

CREATE TABLE admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE CHECK (length(email) BETWEEN 3 AND 254),
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_login_at INTEGER
);

-- Sessões do painel: só o hash do token fica no banco; sair apaga a linha.
CREATE TABLE sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  admin_id INTEGER NOT NULL REFERENCES admins (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_expires_idx ON sessions (expires_at);

-- Auditoria: quem fez o quê. Contatos entram só com id e status, nunca com o conteúdo.
CREATE TABLE audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id INTEGER,
  before_json TEXT,
  after_json TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX audit_log_created_idx ON audit_log (created_at);
