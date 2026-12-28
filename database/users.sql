-- UMMAH CONNECT — Users, Wallets & Auth Sessions SQL Schema
-- Executed automatically on server startup via Node.js built-in SQLite (node:sqlite).
-- Also compatible with PostgreSQL/MySQL with minor dialect tweaks (TEXT -> VARCHAR, REAL -> NUMERIC).

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  username TEXT UNIQUE COLLATE NOCASE,
  email TEXT UNIQUE COLLATE NOCASE,
  phone_number TEXT,
  firebase_uid TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ha', 'ar')),
  is_active INTEGER NOT NULL DEFAULT 1,
  must_change_password INTEGER NOT NULL DEFAULT 0,
  last_login_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS wallets (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  balance REAL NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'NGN',
  total_deposited REAL NOT NULL DEFAULT 0,
  total_spent REAL NOT NULL DEFAULT 0,
  paystack_customer_code TEXT,
  paystack_dva_id TEXT,
  virtual_bank_name TEXT,
  virtual_bank_slug TEXT,
  virtual_account_number TEXT,
  virtual_account_name TEXT,
  dva_status TEXT NOT NULL DEFAULT 'none' CHECK (dva_status IN ('none', 'pending', 'active', 'error')),
  dva_error TEXT,
  dva_assigned_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS paystack_transactions (
  reference TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'NGN',
  channel TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'success',
  gateway_verified INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_activities (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  actor_label TEXT NOT NULL,
  action TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  target TEXT,
  details TEXT,
  ip_address TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_username ON users (username);
CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);
CREATE INDEX IF NOT EXISTS idx_users_firebase_uid ON users (firebase_uid);
CREATE INDEX IF NOT EXISTS idx_wallets_virtual_account ON wallets (virtual_account_number);
CREATE INDEX IF NOT EXISTS idx_wallets_paystack_customer ON wallets (paystack_customer_code);
CREATE INDEX IF NOT EXISTS idx_paystack_tx_user_id ON paystack_transactions (user_id);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_user_id ON auth_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_expires_at ON auth_sessions (expires_at);
CREATE INDEX IF NOT EXISTS idx_user_activities_user_id ON user_activities (user_id);
CREATE INDEX IF NOT EXISTS idx_user_activities_created_at ON user_activities (created_at);
CREATE INDEX IF NOT EXISTS idx_user_activities_category ON user_activities (category);

CREATE TABLE IF NOT EXISTS payment_settings (
  id TEXT PRIMARY KEY,
  bank_name TEXT NOT NULL DEFAULT '',
  account_name TEXT NOT NULL DEFAULT '',
  account_number TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'NGN',
  instructions TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS wallet_deposits (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'NGN',
  payment_method TEXT NOT NULL DEFAULT 'bank_transfer',
  payment_reference TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  review_note TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_wallet_deposits_user_id ON wallet_deposits (user_id);
CREATE INDEX IF NOT EXISTS idx_wallet_deposits_status ON wallet_deposits (status);
CREATE INDEX IF NOT EXISTS idx_wallet_deposits_created_at ON wallet_deposits (created_at);
