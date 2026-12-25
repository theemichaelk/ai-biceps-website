-- TSBR Growth OS Enterprise v3 — Cloudflare D1 Relational Schema (ACID Primary Store)
-- Keeps TSBR Vector Brain strictly for semantic search, RAG, SOPs, and parsed client intelligence.

CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  business_name TEXT NOT NULL,
  contact_name TEXT DEFAULT '',
  email TEXT NOT NULL,
  metro TEXT DEFAULT 'Houston',
  vertical TEXT DEFAULT 'Commercial B2B',
  plan_id TEXT NOT NULL,
  billing_interval TEXT DEFAULT 'monthly',
  status TEXT DEFAULT 'active',
  billing_status TEXT DEFAULT 'pending-payment',
  branches INTEGER DEFAULT 1,
  custom_monthly_rate REAL DEFAULT 0,
  tenant_namespace TEXT NOT NULL,
  portal_token TEXT NOT NULL UNIQUE,
  custom_grants_json TEXT DEFAULT '[]',
  custom_revokes_json TEXT DEFAULT '[]',
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_portal_token ON subscriptions(portal_token);
CREATE INDEX IF NOT EXISTS idx_subscriptions_email ON subscriptions(email);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);

CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY,
  subscription_id TEXT DEFAULT '',
  business_name TEXT NOT NULL,
  email TEXT NOT NULL,
  metro TEXT DEFAULT 'Houston',
  plan_id TEXT NOT NULL,
  plan_name TEXT DEFAULT '',
  billing_interval TEXT DEFAULT 'monthly',
  amount_dollars REAL NOT NULL,
  amount_cents INTEGER NOT NULL,
  setup_fee REAL DEFAULT 0,
  discount REAL DEFAULT 0,
  status TEXT DEFAULT 'open',
  payment_method TEXT DEFAULT 'hosted-checkout',
  stripe_session_id TEXT DEFAULT '',
  stripe_payment_intent TEXT DEFAULT '',
  receipt_id TEXT DEFAULT '',
  due_date TEXT DEFAULT '',
  paid_at TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_invoices_sub_id ON invoices(subscription_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
CREATE INDEX IF NOT EXISTS idx_invoices_stripe_session ON invoices(stripe_session_id);

CREATE TABLE IF NOT EXISTS webhooks (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  provider TEXT DEFAULT 'custom',
  target_url TEXT DEFAULT '',
  events_json TEXT DEFAULT '[]',
  signing_secret_hash TEXT DEFAULT '',
  status TEXT DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS social_connections (
  channel_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT DEFAULT '',
  connected INTEGER DEFAULT 0,
  connection_mode TEXT DEFAULT 'unconnected',
  handle_or_url TEXT DEFAULT '',
  account_id TEXT DEFAULT '',
  webhook_url TEXT DEFAULT '',
  token_masked TEXT DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  actor_role TEXT DEFAULT 'system',
  actor_id TEXT DEFAULT '',
  target_type TEXT DEFAULT '',
  target_id TEXT DEFAULT '',
  status TEXT DEFAULT 'ok',
  http_status INTEGER DEFAULT 200,
  latency_ms INTEGER DEFAULT 0,
  summary TEXT DEFAULT '',
  meta_json TEXT DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_event_type ON audit_logs(event_type);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  hits INTEGER NOT NULL DEFAULT 1,
  window_start INTEGER NOT NULL
);
