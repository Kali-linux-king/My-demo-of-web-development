-- myweb-portfolio orders (D1: myweb-portfolio-orders)
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  business_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  city_state TEXT,
  business_type TEXT,
  current_website TEXT,
  services TEXT,
  service_area TEXT,
  preferred_domain TEXT,
  demo_liked TEXT,
  notes TEXT,
  screenshot_key TEXT,
  screenshot_name TEXT,
  amount_cents INTEGER NOT NULL DEFAULT 24900,
  currency TEXT NOT NULL DEFAULT 'usd',
  status TEXT NOT NULL DEFAULT 'new',
  payment_status TEXT NOT NULL DEFAULT 'unpaid',
  polar_checkout_id TEXT,
  polar_order_id TEXT,
  ip_hash TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(email);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
