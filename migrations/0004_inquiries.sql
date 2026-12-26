-- myweb-portfolio project inquiries (D1: myweb-portfolio-orders)
-- Submissions from the /contact/ inquiry form via POST /api/inquiry.
CREATE TABLE IF NOT EXISTS inquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  business_name TEXT,
  email TEXT,
  phone TEXT,
  industry TEXT,
  existing_website TEXT,
  website_type TEXT,
  description TEXT,
  budget_range TEXT,
  ip_hash TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_inquiries_email ON inquiries(email);
CREATE INDEX IF NOT EXISTS idx_inquiries_created ON inquiries(created_at);
