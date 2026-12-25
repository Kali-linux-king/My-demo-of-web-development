-- myweb-portfolio client onboarding (D1: myweb-portfolio-orders)
CREATE TABLE IF NOT EXISTS onboarding (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL,
  email TEXT NOT NULL,
  github_username TEXT,
  cloudflare_email TEXT,
  domain_name TEXT,
  domain_status TEXT,
  logo_key TEXT,
  logo_name TEXT,
  notes TEXT,
  ip_hash TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_onboarding_reference ON onboarding(reference);
CREATE INDEX IF NOT EXISTS idx_onboarding_email ON onboarding(email);
