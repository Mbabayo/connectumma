import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'url';
import type express from 'express';
import {
  getPaystackPublicStatus,
  initializePaystackTransaction,
  isPaystackConfigured,
  PaystackError,
  probePaystackPublicStatus,
  provisionPaystackVirtualAccount,
  verifyPaystackTransactionByRef,
} from './paystackService.ts';
import type {
  DedicatedAccountWebhookEvent,
  PaystackWebhookHandlers,
  VerifiedPaystackTransaction,
} from './paystackWebhookRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const USERNAME_RE = /^[a-z0-9](?:[a-z0-9._-]{1,22}[a-z0-9])?$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d\s\-()]{6,24}$/;
const VALID_LANGUAGES = new Set(['en', 'ha', 'ar']);
const VALID_ACTIVITY_CATEGORIES = new Set([
  'auth',
  'admin',
  'navigation',
  'quran',
  'calculation',
  'bookmark',
  'profile',
  'audio',
  'radio',
  'prayer',
  'ai',
  'library',
  'general',
]);

const DEFAULT_ADMIN_EMAIL = 'abuahmadpos@gmail.com';
const DEFAULT_ADMIN_EMAILS = [DEFAULT_ADMIN_EMAIL, 'mbabayos@gmail.com'];
const DEFAULT_ADMIN_USERNAME = 'admin';

export interface SqlUserDTO {
  id: string;
  fullName: string;
  username: string | null;
  email: string | null;
  phoneNumber: string | null;
  role: 'user' | 'admin';
  language: 'en' | 'ha' | 'ar';
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface SqlWalletDTO {
  uid: string;
  fullName: string;
  balance: number;
  currency: string;
  totalDeposited: number;
  totalSpent: number;
  paystackCustomerCode: string | null;
  virtualBankName: string | null;
  virtualAccountNumber: string | null;
  virtualAccountName: string | null;
  dvaStatus: 'none' | 'pending' | 'active' | 'error';
  dvaError: string | null;
  dvaAssignedAt: string | null;
}

interface RawUserRow {
  id: string;
  full_name: string;
  username: string | null;
  email: string | null;
  phone_number?: string | null;
  firebase_uid?: string | null;
  password_hash: string;
  role: string;
  language: string;
  is_active: number;
  must_change_password?: number;
  last_login_at?: string | null;
  created_at: string;
  updated_at: string;
}

interface RawActivityRow {
  id: string;
  user_id: string | null;
  actor_label: string;
  action: string;
  category: string;
  target: string | null;
  details: string | null;
  ip_address: string | null;
  created_at: string;
  current_full_name?: string | null;
  current_username?: string | null;
  current_email?: string | null;
}

interface RawAdminUserRow extends RawUserRow {
  wallet_balance: number | null;
  wallet_currency: string | null;
  virtual_bank_name: string | null;
  virtual_account_number: string | null;
  virtual_account_name: string | null;
  dva_status: string | null;
  dva_error: string | null;
  activity_count: number | null;
  active_sessions: number | null;
}

interface RawWalletRow {
  user_id: string;
  full_name: string;
  balance: number;
  currency: string;
  total_deposited: number;
  total_spent: number;
  paystack_customer_code?: string | null;
  paystack_dva_id?: string | null;
  virtual_bank_name?: string | null;
  virtual_bank_slug?: string | null;
  virtual_account_number?: string | null;
  virtual_account_name?: string | null;
  dva_status?: string | null;
  dva_error?: string | null;
  dva_assigned_at?: string | null;
  updated_at: string;
}

function getAllowedAdminEmails(): Set<string> {
  const configured = String(process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  for (const email of DEFAULT_ADMIN_EMAILS) configured.push(email);
  return new Set(configured);
}

function getPrimaryAdminEmail(): string {
  const configured = String(process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return configured[0] || DEFAULT_ADMIN_EMAIL;
}

function getAdminPasscodeFromEnv(): string {
  return String(process.env.ADMIN_PASSCODE ?? '').trim();
}

function resolveSchemaSqlPath(): string {
  const candidates = [
    path.resolve(process.cwd(), 'database', 'users.sql'),
    path.resolve(__dirname, '..', 'database', 'users.sql'),
    path.resolve(__dirname, 'database', 'users.sql'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('SQL schema file database/users.sql was not found.');
}

function resolveDefaultDbPath(): string {
  const custom = String(process.env.SQL_DB_PATH ?? '').trim();
  if (custom) return path.resolve(custom);
  return path.resolve(process.cwd(), 'data', 'ummah-connect.sqlite');
}

function normalizeIdentifier(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  // Strip a single leading "@" when the user types "@username"
  if (trimmed.startsWith('@') && !trimmed.slice(1).includes('@')) {
    return trimmed.slice(1);
  }
  return trimmed;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function timingSafeStringMatch(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function hashPassword(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, (err, derived) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(`scrypt:${salt}:${derived.toString('hex')}`);
    });
  });
}

function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  return new Promise((resolve) => {
    const parts = storedHash.split(':');
    if (parts.length !== 3 || parts[0] !== 'scrypt') {
      resolve(false);
      return;
    }
    const [, salt, hexHash] = parts;
    if (!salt || !hexHash) {
      resolve(false);
      return;
    }
    crypto.scrypt(password, salt, 64, (err, derived) => {
      if (err) {
        resolve(false);
        return;
      }
      try {
        const expected = Buffer.from(hexHash, 'hex');
        if (expected.length !== derived.length) {
          resolve(false);
          return;
        }
        resolve(crypto.timingSafeEqual(expected, derived));
      } catch {
        resolve(false);
      }
    });
  });
}

function toUserDTO(row: RawUserRow): SqlUserDTO {
  return {
    id: row.id,
    fullName: row.full_name,
    username: row.username,
    email: row.email,
    phoneNumber: row.phone_number ? String(row.phone_number) : null,
    role: row.role === 'admin' ? 'admin' : 'user',
    language: VALID_LANGUAGES.has(row.language) ? (row.language as 'en' | 'ha' | 'ar') : 'en',
    isActive: Number(row.is_active) === 1,
    mustChangePassword: Number(row.must_change_password ?? 0) === 1,
    lastLoginAt: row.last_login_at ? String(row.last_login_at) : null,
    createdAt: row.created_at,
  };
}

function formatActorLabel(row: { full_name: string; username: string | null; email: string | null }): string {
  const handle = row.username ? `@${row.username}` : row.email || 'user';
  return `${row.full_name} (${handle})`.slice(0, 140);
}

function generateTempPassword(): string {
  // Cryptographically strong, readable temporary password without ambiguous symbols
  return `UC-${crypto.randomBytes(9).toString('base64url')}`;
}

function toWalletDTO(row: RawWalletRow): SqlWalletDTO {
  const statusRaw = String(row.dva_status ?? 'none');
  const dvaStatus: SqlWalletDTO['dvaStatus'] =
    statusRaw === 'active' || statusRaw === 'pending' || statusRaw === 'error'
      ? statusRaw
      : row.virtual_account_number
      ? 'active'
      : 'none';
  return {
    uid: row.user_id,
    fullName: row.full_name,
    balance: Number(row.balance) || 0,
    currency: row.currency || 'NGN',
    totalDeposited: Number(row.total_deposited) || 0,
    totalSpent: Number(row.total_spent) || 0,
    paystackCustomerCode: row.paystack_customer_code ? String(row.paystack_customer_code) : null,
    virtualBankName: row.virtual_bank_name ? String(row.virtual_bank_name) : null,
    virtualAccountNumber: row.virtual_account_number ? String(row.virtual_account_number) : null,
    virtualAccountName: row.virtual_account_name ? String(row.virtual_account_name) : null,
    dvaStatus,
    dvaError: row.dva_error ? String(row.dva_error) : null,
    dvaAssignedAt: row.dva_assigned_at ? String(row.dva_assigned_at) : null,
  };
}

function getClientIp(req: express.Request): string {
  return (
    String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? 'unknown')
      .split(',')[0]
      .trim() || 'unknown'
  );
}

export interface SqlAuthStore {
  db: DatabaseSync;
  dbPath: string;
  schemaPath: string;
  close: () => void;
}

/**
 * Opens the SQLite database and automatically executes database/users.sql.
 */
export function initSqlAuthStore(customDbPath?: string): SqlAuthStore {
  const dbPath = customDbPath ? path.resolve(customDbPath) : resolveDefaultDbPath();
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const schemaPath = resolveSchemaSqlPath();
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  // Execute schema statements safely even when upgrading an existing users table missing new columns
  try {
    db.exec(schemaSql);
  } catch {
    // Existing tables may need ALTER TABLE migration before indexes are created; handled below
  }
  const existingCols = new Set(
    (db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (existingCols.size > 0 && !existingCols.has('must_change_password')) {
    db.exec('ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0;');
  }
  if (existingCols.size > 0 && !existingCols.has('last_login_at')) {
    db.exec('ALTER TABLE users ADD COLUMN last_login_at TEXT;');
  }
  if (existingCols.size > 0 && !existingCols.has('phone_number')) {
    db.exec('ALTER TABLE users ADD COLUMN phone_number TEXT;');
  }
  if (existingCols.size > 0 && !existingCols.has('firebase_uid')) {
    db.exec('ALTER TABLE users ADD COLUMN firebase_uid TEXT;');
  }
  const existingWalletCols = new Set(
    (db.prepare('PRAGMA table_info(wallets)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (existingWalletCols.size > 0) {
    const walletMigrations: Array<[string, string]> = [
      ['paystack_customer_code', 'ALTER TABLE wallets ADD COLUMN paystack_customer_code TEXT;'],
      ['paystack_dva_id', 'ALTER TABLE wallets ADD COLUMN paystack_dva_id TEXT;'],
      ['virtual_bank_name', 'ALTER TABLE wallets ADD COLUMN virtual_bank_name TEXT;'],
      ['virtual_bank_slug', 'ALTER TABLE wallets ADD COLUMN virtual_bank_slug TEXT;'],
      ['virtual_account_number', 'ALTER TABLE wallets ADD COLUMN virtual_account_number TEXT;'],
      ['virtual_account_name', 'ALTER TABLE wallets ADD COLUMN virtual_account_name TEXT;'],
      ['dva_status', "ALTER TABLE wallets ADD COLUMN dva_status TEXT NOT NULL DEFAULT 'none';"],
      ['dva_error', 'ALTER TABLE wallets ADD COLUMN dva_error TEXT;'],
      ['dva_assigned_at', 'ALTER TABLE wallets ADD COLUMN dva_assigned_at TEXT;'],
    ];
    for (const [col, ddl] of walletMigrations) {
      if (!existingWalletCols.has(col)) db.exec(ddl);
    }
  }
  db.exec(schemaSql);

  return {
    db,
    dbPath,
    schemaPath,
    close: () => {
      try {
        db.close();
      } catch {
        // ignore close error
      }
    },
  };
}

function runInTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // ignore rollback error
    }
    throw err;
  }
}

export interface FirebaseTokenVerifyFn {
  (idToken: string): Promise<{ uid: string; email?: string; emailVerified: boolean; name?: string }>;
}

export interface SqlAuthStoreWithHandlers extends SqlAuthStore {
  requireAdmin: (
    req: express.Request,
    res: express.Response
  ) => { user: RawUserRow; wallet: RawWalletRow; tokenHash: string } | null;
  paystackHandlers: PaystackWebhookHandlers;
}

export function registerSqlAuthRoutes(
  app: express.Express,
  customDbPath?: string,
  options?: { verifyFirebaseIdToken?: FirebaseTokenVerifyFn }
): SqlAuthStoreWithHandlers {
  const store = initSqlAuthStore(customDbPath);
  const { db } = store;

  console.log(`[SQL Auth] Executed ${path.basename(store.schemaPath)} automatically.`);

  // Periodic cleanup for expired auth sessions
  const pruneSessions = () => {
    try {
      db.prepare('DELETE FROM auth_sessions WHERE expires_at <= ?').run(new Date().toISOString());
    } catch {
      // ignore
    }
  };
  pruneSessions();
  setInterval(pruneSessions, 30 * 60 * 1000).unref();

  // Lightweight sliding-window rate limiter per IP + route bucket
  const rateBuckets = new Map<string, number[]>();
  const checkRateLimit = (bucket: string, ip: string, maxRequests: number, windowMs = 60_000): boolean => {
    const now = Date.now();
    const key = `${bucket}:${ip}`;
    const start = now - windowMs;
    const recent = (rateBuckets.get(key) ?? []).filter((t) => t > start);
    if (recent.length >= maxRequests) {
      rateBuckets.set(key, recent);
      return false;
    }
    recent.push(now);
    rateBuckets.set(key, recent);
    if (rateBuckets.size > 1000) {
      for (const [k, v] of rateBuckets) {
        if (v.length === 0 || v[v.length - 1] < start) rateBuckets.delete(k);
      }
    }
    return true;
  };

  const countAdmins = (): number => {
    const row = db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'").get() as
      | { cnt: number }
      | undefined;
    return Number(row?.cnt ?? 0);
  };

  const ensureWalletRow = (userId: string, fullName: string): RawWalletRow => {
    const existing = db.prepare('SELECT * FROM wallets WHERE user_id = ? LIMIT 1').get(userId) as
      | RawWalletRow
      | undefined;
    if (existing) return existing;
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO wallets (user_id, full_name, balance, currency, total_deposited, total_spent, updated_at)
       VALUES (?, ?, 0, 'NGN', 0, 0, ?)`
    ).run(userId, fullName.slice(0, 100), now);
    return {
      user_id: userId,
      full_name: fullName.slice(0, 100),
      balance: 0,
      currency: 'NGN',
      total_deposited: 0,
      total_spent: 0,
      updated_at: now,
    };
  };

  const createSessionToken = (userId: string): string => {
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = sha256Hex(rawToken);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
    db.prepare(
      `INSERT INTO auth_sessions (token_hash, user_id, created_at, expires_at)
       VALUES (?, ?, ?, ?)`
    ).run(tokenHash, userId, now.toISOString(), expiresAt.toISOString());
    return rawToken;
  };

  const extractBearerToken = (req: express.Request): string => {
    const header = String(req.headers.authorization ?? '');
    if (!header.startsWith('Bearer ')) return '';
    return header.slice(7).trim();
  };

  const countActiveAdmins = (): number => {
    const row = db
      .prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin' AND is_active = 1")
      .get() as { cnt: number } | undefined;
    return Number(row?.cnt ?? 0);
  };

  const logActivity = (params: {
    userId: string | null;
    actorLabel: string;
    action: string;
    category?: string;
    target?: string | null;
    details?: string | null;
    ipAddress?: string | null;
  }): void => {
    try {
      const cat = params.category && VALID_ACTIVITY_CATEGORIES.has(params.category) ? params.category : 'general';
      db.prepare(
        `INSERT INTO user_activities (id, user_id, actor_label, action, category, target, details, ip_address, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        `act_${crypto.randomUUID()}`,
        params.userId,
        String(params.actorLabel || 'System').slice(0, 140),
        String(params.action || 'event').slice(0, 80),
        cat,
        params.target ? String(params.target).slice(0, 160) : null,
        params.details ? String(params.details).slice(0, 400) : null,
        params.ipAddress ? String(params.ipAddress).slice(0, 64) : null,
        new Date().toISOString()
      );
    } catch {
      // Activity logging must never break primary auth/admin operations
    }
  };

  const requireAdmin = (
    req: express.Request,
    res: express.Response
  ): { user: RawUserRow; wallet: RawWalletRow; tokenHash: string } | null => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      res.status(401).json({ error: 'Please sign in as an administrator to continue.' });
      return null;
    }
    if (session.user.role !== 'admin' || Number(session.user.is_active) !== 1) {
      res.status(403).json({ error: 'Administrator privileges are required for this action.' });
      return null;
    }
    return session;
  };

  const getAuthenticatedSession = (req: express.Request): { user: RawUserRow; wallet: RawWalletRow; tokenHash: string } | null => {
    const rawToken = extractBearerToken(req);
    if (!rawToken || rawToken.length < 16) return null;
    const tokenHash = sha256Hex(rawToken);
    const nowIso = new Date().toISOString();
    const sessionRow = db
      .prepare('SELECT user_id, expires_at FROM auth_sessions WHERE token_hash = ? LIMIT 1')
      .get(tokenHash) as { user_id: string; expires_at: string } | undefined;
    if (!sessionRow) return null;
    if (sessionRow.expires_at <= nowIso) {
      db.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').run(tokenHash);
      return null;
    }
    const userRow = db
      .prepare('SELECT * FROM users WHERE id = ? AND is_active = 1 LIMIT 1')
      .get(sessionRow.user_id) as RawUserRow | undefined;
    if (!userRow) return null;
    const walletRow = ensureWalletRow(userRow.id, userRow.full_name);
    return { user: userRow, wallet: walletRow, tokenHash };
  };

  // Non-secret auth readiness status so the UI knows whether one-time admin setup is available
  app.get('/api/auth/status', (_req, res) => {
    try {
      const envConfigured = getAdminPasscodeFromEnv().length > 0;
      const adminExists = countAdmins() > 0;
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        sqlAuthReady: true,
        hasAdminPassword: envConfigured || adminExists,
        adminEmail: getPrimaryAdminEmail(),
        adminUsername: DEFAULT_ADMIN_USERNAME,
        paystack: getPaystackPublicStatus(),
      });
    } catch {
      res.status(500).json({ error: 'Unable to check authentication status.' });
    }
  });

  // Seamless bridge: exchange a cryptographically verified Firebase ID token for a SQL session token.
  // Allows Google/Firebase signed-in admins (like abuahmadpos@gmail.com) and users to use the
  // User Control Panel, profile editor, and Paystack virtual wallet accounts without signing in twice.
  app.post('/api/auth/firebase-exchange', async (req, res) => {
    if (!checkRateLimit('fb-exchange', getClientIp(req), 40)) {
      res.status(429).json({ error: 'Too many session exchange attempts. Please wait a moment.' });
      return;
    }
    const verifier = options?.verifyFirebaseIdToken;
    if (!verifier) {
      res.status(501).json({ error: 'Firebase session verification is not enabled on this server.' });
      return;
    }
    const idToken = extractBearerToken(req);
    if (!idToken) {
      res.status(401).json({ error: 'Missing Firebase ID token.' });
      return;
    }
    try {
      const verified = await verifier(idToken);
      const verifiedEmail =
        verified.email && verified.emailVerified ? verified.email.trim().toLowerCase() : null;
      const isAllowedAdmin = Boolean(verifiedEmail && getAllowedAdminEmails().has(verifiedEmail));
      const now = new Date().toISOString();

      const result = runInTransaction(db, () => {
        let userRow = db
          .prepare('SELECT * FROM users WHERE firebase_uid = ? LIMIT 1')
          .get(verified.uid) as RawUserRow | undefined;

        if (!userRow && verifiedEmail) {
          userRow = db
            .prepare('SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1')
            .get(verifiedEmail) as RawUserRow | undefined;
        }

        if (userRow) {
          // Promote to admin ONLY if the verified email is on the server admin allowlist
          const nextRole = isAllowedAdmin ? 'admin' : userRow.role;
          db.prepare(
            `UPDATE users
             SET firebase_uid = COALESCE(firebase_uid, ?),
                 role = ?,
                 last_login_at = ?,
                 updated_at = ?
             WHERE id = ?`
          ).run(verified.uid, nextRole, now, now, userRow.id);
          userRow = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(userRow.id) as unknown as RawUserRow;
          if (Number(userRow.is_active) !== 1) {
            throw new Error('ACCOUNT_SUSPENDED');
          }
        } else {
          const email = verifiedEmail;
          const baseName = (verified.name || (email ? email.split('@')[0] : 'Member')).trim().slice(0, 80);
          const id = `usr_${crypto.randomUUID()}`;
          const safeUsernameBase = (isAllowedAdmin ? DEFAULT_ADMIN_USERNAME : (email?.split('@')[0] || 'member'))
            .toLowerCase()
            .replace(/[^a-z0-9._-]/g, '')
            .slice(0, 18) || 'member';
          let candidateUsername = safeUsernameBase.length >= 3 ? safeUsernameBase : `${safeUsernameBase}_uc`;
          const taken = db
            .prepare('SELECT id FROM users WHERE LOWER(username) = ? LIMIT 1')
            .get(candidateUsername) as { id: string } | undefined;
          if (taken) {
            candidateUsername = `${candidateUsername.slice(0, 16)}_${crypto.randomBytes(3).toString('hex')}`;
          }
          const placeholderHash = `firebase:${crypto.randomBytes(24).toString('hex')}`;
          db.prepare(
            `INSERT INTO users (id, full_name, username, email, firebase_uid, password_hash, role, language, is_active, must_change_password, last_login_at, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'en', 1, 0, ?, ?, ?)`
          ).run(
            id,
            baseName.length >= 2 ? baseName : 'Ummah Member',
            candidateUsername,
            email,
            verified.uid,
            placeholderHash,
            isAllowedAdmin ? 'admin' : 'user',
            now,
            now,
            now
          );
          userRow = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(id) as unknown as RawUserRow;
        }

        const walletRow = ensureWalletRow(userRow.id, userRow.full_name);
        const token = createSessionToken(userRow.id);
        return { token, userRow, walletRow };
      });

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        token: result.token,
        user: toUserDTO(result.userRow),
        wallet: toWalletDTO(result.walletRow),
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'ACCOUNT_SUSPENDED') {
        res.status(403).json({ error: 'This account has been suspended by an administrator.' });
        return;
      }
      res.status(401).json({ error: 'Unable to verify Google/Firebase sign-in token.' });
    }
  });

  // One-time first-run admin setup ONLY when ADMIN_PASSCODE env var is unset and no admin exists yet.
  // Locks itself permanently once claimed.
  app.post('/api/auth/admin-setup', async (req, res) => {
    if (!checkRateLimit('admin-setup', getClientIp(req), 10)) {
      res.status(429).json({ error: 'Too many setup attempts. Please wait a minute and try again.' });
      return;
    }
    try {
      if (getAdminPasscodeFromEnv().length > 0) {
        res.status(409).json({ error: 'Admin password is already configured on the server.' });
        return;
      }
      if (countAdmins() > 0) {
        res.status(409).json({ error: 'Admin account has already been set up. Please use Sign In.' });
        return;
      }

      const fullName = String(req.body?.fullName ?? 'Administrator').trim().slice(0, 80) || 'Administrator';
      const password = String(req.body?.password ?? '');
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({ error: 'Admin password must be between 8 and 128 characters.' });
        return;
      }

      const adminEmail = getPrimaryAdminEmail();
      const adminUsername = DEFAULT_ADMIN_USERNAME;
      const passwordHash = await hashPassword(password);
      const now = new Date().toISOString();
      const id = `usr_${crypto.randomUUID()}`;

      const result = runInTransaction(db, () => {
        if (countAdmins() > 0) {
          throw new Error('ADMIN_ALREADY_EXISTS');
        }
        // Check if a regular user somehow claimed the same email/username; if not, insert fresh admin
        const existingConflict = db
          .prepare('SELECT id FROM users WHERE LOWER(email) = ? OR LOWER(username) = ? LIMIT 1')
          .get(adminEmail, adminUsername) as { id: string } | undefined;
        if (existingConflict) {
          throw new Error('ADMIN_IDENTIFIER_CONFLICT');
        }

        db.prepare(
          `INSERT INTO users (id, full_name, username, email, password_hash, role, language, is_active, must_change_password, last_login_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'admin', 'en', 1, 0, ?, ?, ?)`
        ).run(id, fullName, adminUsername, adminEmail, passwordHash, now, now, now);

        const walletRow = ensureWalletRow(id, fullName);
        const token = createSessionToken(id);
        const userRow = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(id) as unknown as RawUserRow;
        return { token, userRow, walletRow };
      });

      logActivity({
        userId: result.userRow.id,
        actorLabel: formatActorLabel(result.userRow),
        action: 'Admin account claimed',
        category: 'auth',
        target: result.userRow.email || result.userRow.username,
        details: 'Completed first-run administrator setup',
        ipAddress: getClientIp(req),
      });

      res.status(201).json({
        token: result.token,
        user: toUserDTO(result.userRow),
        wallet: toWalletDTO(result.walletRow),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'ADMIN_ALREADY_EXISTS') {
        res.status(409).json({ error: 'Admin account has already been set up. Please use Sign In.' });
        return;
      }
      if (msg === 'ADMIN_IDENTIFIER_CONFLICT') {
        res.status(409).json({ error: 'The admin email or username is already registered. Use Sign In instead.' });
        return;
      }
      res.status(500).json({ error: 'Unable to complete admin setup right now.' });
    }
  });

  // Public self sign-up: always assigns role = 'user' and automatically creates a NGN 0.00 wallet.
  app.post('/api/auth/register', async (req, res) => {
    if (!checkRateLimit('register', getClientIp(req), 20)) {
      res.status(429).json({ error: 'Too many sign-up attempts. Please wait a minute and try again.' });
      return;
    }
    try {
      const fullName = String(req.body?.fullName ?? req.body?.name ?? '').trim().slice(0, 80);
      const rawUsername = normalizeIdentifier(String(req.body?.username ?? ''));
      const rawEmail = String(req.body?.email ?? '').trim().toLowerCase();
      const rawPhone = String(req.body?.phoneNumber ?? req.body?.phone ?? '').trim().slice(0, 24);
      const password = String(req.body?.password ?? '');
      const rawLang = String(req.body?.language ?? 'en').trim().toLowerCase();
      const language = VALID_LANGUAGES.has(rawLang) ? rawLang : 'en';

      if (fullName.length < 2) {
        res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
        return;
      }
      if (!USERNAME_RE.test(rawUsername)) {
        res.status(400).json({
          error: 'Username must be 3–24 characters using letters, numbers, dot, underscore, or hyphen.',
        });
        return;
      }
      if (rawEmail && !EMAIL_RE.test(rawEmail)) {
        res.status(400).json({ error: 'Please enter a valid email address or leave it blank.' });
        return;
      }
      if (rawPhone && !PHONE_RE.test(rawPhone)) {
        res.status(400).json({ error: 'Please enter a valid phone number (6–24 digits/symbols) or leave it blank.' });
        return;
      }
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
        return;
      }

      // Reserve the built-in admin email and username for admin setup/login
      const allowedAdminEmails = getAllowedAdminEmails();
      if (rawEmail && allowedAdminEmails.has(rawEmail)) {
        res.status(409).json({ error: 'That email address is reserved for the administrator account.' });
        return;
      }
      if (rawUsername === DEFAULT_ADMIN_USERNAME) {
        res.status(409).json({ error: 'That username is reserved. Please choose another username.' });
        return;
      }

      const duplicate = db
        .prepare(
          rawEmail
            ? 'SELECT username, email FROM users WHERE LOWER(username) = ? OR LOWER(email) = ? LIMIT 1'
            : 'SELECT username, email FROM users WHERE LOWER(username) = ? LIMIT 1'
        )
        .get(...(rawEmail ? [rawUsername, rawEmail] : [rawUsername])) as
        | { username: string | null; email: string | null }
        | undefined;

      if (duplicate) {
        if (duplicate.username && duplicate.username.toLowerCase() === rawUsername) {
          res.status(409).json({ error: 'That username is already taken. Try another or switch to Sign In.' });
          return;
        }
        res.status(409).json({ error: 'That email address is already registered. Please sign in instead.' });
        return;
      }

      const passwordHash = await hashPassword(password);
      const now = new Date().toISOString();
      const id = `usr_${crypto.randomUUID()}`;

      const result = runInTransaction(db, () => {
        db.prepare(
          `INSERT INTO users (id, full_name, username, email, phone_number, password_hash, role, language, is_active, must_change_password, last_login_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'user', ?, 1, 0, ?, ?, ?)`
        ).run(id, fullName, rawUsername, rawEmail || null, rawPhone || null, passwordHash, language, now, now, now);

        const walletRow = ensureWalletRow(id, fullName);
        const token = createSessionToken(id);
        const userRow = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(id) as unknown as RawUserRow;
        return { token, userRow, walletRow };
      });

      logActivity({
        userId: result.userRow.id,
        actorLabel: formatActorLabel(result.userRow),
        action: 'Account registered',
        category: 'auth',
        target: `@${rawUsername}`,
        details: rawEmail ? `Registered with email ${rawEmail}` : 'Registered with username',
        ipAddress: getClientIp(req),
      });

      res.status(201).json({
        token: result.token,
        user: toUserDTO(result.userRow),
        wallet: toWalletDTO(result.walletRow),
      });
    } catch (err) {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'ERR_SQLITE_ERROR' && msg.toUpperCase().includes('UNIQUE')) {
        res.status(409).json({ error: 'That username or email is already registered.' });
        return;
      }
      res.status(500).json({ error: 'Unable to create your account right now. Please try again.' });
    }
  });

  // Unified Sign In: accepts either a @username OR an email address + password.
  app.post('/api/auth/login', async (req, res) => {
    if (!checkRateLimit('login', getClientIp(req), 25)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait a minute and try again.' });
      return;
    }
    try {
      const rawInput = String(req.body?.identifier ?? req.body?.email ?? req.body?.username ?? '');
      const identifier = normalizeIdentifier(rawInput);
      const password = String(req.body?.password ?? '');

      if (!identifier || !password) {
        res.status(400).json({ error: 'Please enter your username (or email) and password.' });
        return;
      }

      // Check ADMIN_PASSCODE env override when configured (timing-safe comparison, never hardcoded)
      const envAdminPasscode = getAdminPasscodeFromEnv();
      const allowedAdminEmails = getAllowedAdminEmails();
      const isAdminIdentifier = identifier === DEFAULT_ADMIN_USERNAME || allowedAdminEmails.has(identifier);

      if (envAdminPasscode.length > 0 && isAdminIdentifier && timingSafeStringMatch(password, envAdminPasscode)) {
        const targetEmail = allowedAdminEmails.has(identifier) ? identifier : getPrimaryAdminEmail();
        const passwordHash = await hashPassword(password);
        const now = new Date().toISOString();

        const result = runInTransaction(db, () => {
          let adminRow = db
            .prepare('SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(username) = ? LIMIT 1')
            .get(targetEmail, DEFAULT_ADMIN_USERNAME) as RawUserRow | undefined;

          if (!adminRow) {
            const id = `usr_${crypto.randomUUID()}`;
            db.prepare(
              `INSERT INTO users (id, full_name, username, email, password_hash, role, language, is_active, must_change_password, last_login_at, created_at, updated_at)
               VALUES (?, 'Administrator', ?, ?, ?, 'admin', 'en', 1, 0, ?, ?, ?)`
            ).run(id, DEFAULT_ADMIN_USERNAME, targetEmail, passwordHash, now, now, now);
            adminRow = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(id) as unknown as RawUserRow;
          } else {
            db.prepare(
              "UPDATE users SET role = 'admin', is_active = 1, last_login_at = ?, updated_at = ? WHERE id = ?"
            ).run(now, now, adminRow.id);
            adminRow = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(adminRow.id) as unknown as RawUserRow;
          }

          const walletRow = ensureWalletRow(adminRow.id, adminRow.full_name);
          const token = createSessionToken(adminRow.id);
          return { token, userRow: adminRow, walletRow };
        });

        logActivity({
          userId: result.userRow.id,
          actorLabel: formatActorLabel(result.userRow),
          action: 'Admin signed in',
          category: 'auth',
          target: identifier,
          details: 'Signed in via administrator passcode',
          ipAddress: getClientIp(req),
        });

        res.json({
          token: result.token,
          user: toUserDTO(result.userRow),
          wallet: toWalletDTO(result.walletRow),
        });
        return;
      }

      const userRow = db
        .prepare('SELECT * FROM users WHERE (LOWER(username) = ? OR LOWER(email) = ?) LIMIT 1')
        .get(identifier, identifier) as RawUserRow | undefined;

      if (!userRow) {
        res.status(401).json({ error: 'Incorrect username/email or password. Please try again.' });
        return;
      }

      const passwordOk = await verifyPassword(password, userRow.password_hash);
      if (!passwordOk) {
        logActivity({
          userId: userRow.id,
          actorLabel: formatActorLabel(userRow),
          action: 'Failed sign-in attempt',
          category: 'auth',
          target: identifier,
          details: 'Incorrect password supplied',
          ipAddress: getClientIp(req),
        });
        res.status(401).json({ error: 'Incorrect username/email or password. Please try again.' });
        return;
      }

      if (Number(userRow.is_active) !== 1) {
        res.status(403).json({ error: 'This account has been suspended by an administrator.' });
        return;
      }

      const now = new Date().toISOString();
      db.prepare('UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?').run(now, now, userRow.id);
      const updatedUserRow = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(userRow.id) as unknown as RawUserRow;
      const walletRow = ensureWalletRow(updatedUserRow.id, updatedUserRow.full_name);
      const token = createSessionToken(updatedUserRow.id);

      logActivity({
        userId: updatedUserRow.id,
        actorLabel: formatActorLabel(updatedUserRow),
        action: updatedUserRow.role === 'admin' ? 'Admin signed in' : 'User signed in',
        category: 'auth',
        target: updatedUserRow.username ? `@${updatedUserRow.username}` : updatedUserRow.email,
        details: updatedUserRow.must_change_password ? 'Password change required' : 'Session started',
        ipAddress: getClientIp(req),
      });

      res.json({
        token,
        user: toUserDTO(updatedUserRow),
        wallet: toWalletDTO(walletRow),
      });
    } catch {
      res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
    }
  });

  app.get('/api/auth/me', (req, res) => {
    try {
      const session = getAuthenticatedSession(req);
      if (!session) {
        res.status(401).json({ error: 'Not signed in.' });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        user: toUserDTO(session.user),
        wallet: toWalletDTO(session.wallet),
      });
    } catch {
      res.status(500).json({ error: 'Unable to verify session.' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    try {
      const session = getAuthenticatedSession(req);
      const rawToken = extractBearerToken(req);
      if (rawToken) {
        db.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').run(sha256Hex(rawToken));
      }
      if (session) {
        logActivity({
          userId: session.user.id,
          actorLabel: formatActorLabel(session.user),
          action: 'Signed out',
          category: 'auth',
          ipAddress: getClientIp(req),
        });
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to sign out right now.' });
    }
  });

  // Signed-in user can change their own password (verifying current password first)
  app.post('/api/auth/change-password', async (req, res) => {
    if (!checkRateLimit('change-pw', getClientIp(req), 15)) {
      res.status(429).json({ error: 'Too many password change attempts. Please wait a minute.' });
      return;
    }
    try {
      const session = getAuthenticatedSession(req);
      if (!session) {
        res.status(401).json({ error: 'Please sign in to change your password.' });
        return;
      }
      const currentPassword = String(req.body?.currentPassword ?? '');
      const newPassword = String(req.body?.newPassword ?? '');
      if (!currentPassword) {
        res.status(400).json({ error: 'Please enter your current password.' });
        return;
      }
      if (newPassword.length < 8 || newPassword.length > 128) {
        res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
        return;
      }
      if (currentPassword === newPassword) {
        res.status(400).json({ error: 'New password must be different from your current password.' });
        return;
      }

      const valid = await verifyPassword(currentPassword, session.user.password_hash);
      if (!valid) {
        res.status(401).json({ error: 'Your current password is incorrect.' });
        return;
      }

      const newHash = await hashPassword(newPassword);
      const now = new Date().toISOString();
      runInTransaction(db, () => {
        db.prepare(
          'UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?'
        ).run(newHash, now, session.user.id);
        // Revoke all other sessions for security while keeping current session active
        db.prepare('DELETE FROM auth_sessions WHERE user_id = ? AND token_hash != ?').run(
          session.user.id,
          session.tokenHash
        );
      });

      const updatedUser = db
        .prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
        .get(session.user.id) as unknown as RawUserRow;

      logActivity({
        userId: updatedUser.id,
        actorLabel: formatActorLabel(updatedUser),
        action: 'Changed own password',
        category: 'auth',
        details: 'Other active sessions revoked',
        ipAddress: getClientIp(req),
      });

      res.json({ ok: true, user: toUserDTO(updatedUser) });
    } catch {
      res.status(500).json({ error: 'Unable to update password right now.' });
    }
  });

  // Signed-in user (regular user OR admin) can edit their own full name, phone number, email, and username
  app.patch('/api/auth/profile', (req, res) => {
    try {
      const session = getAuthenticatedSession(req);
      if (!session) {
        res.status(401).json({ error: 'Please sign in to edit your profile.' });
        return;
      }
      if (!checkRateLimit(`profile:${session.user.id}`, getClientIp(req), 25)) {
        res.status(429).json({ error: 'Too many profile updates. Please wait a minute and try again.' });
        return;
      }

      const existing = session.user;
      const fullName =
        req.body?.fullName !== undefined
          ? String(req.body.fullName).trim().slice(0, 80)
          : existing.full_name;
      const username =
        req.body?.username !== undefined
          ? normalizeIdentifier(String(req.body.username))
          : existing.username ?? '';
      const email =
        req.body?.email !== undefined
          ? String(req.body.email).trim().toLowerCase()
          : existing.email ?? '';
      const phoneNumber =
        req.body?.phoneNumber !== undefined
          ? String(req.body.phoneNumber).trim().slice(0, 24)
          : existing.phone_number ?? '';

      if (fullName.length < 2) {
        res.status(400).json({ error: 'Full name must be at least 2 characters.' });
        return;
      }
      if (!username && !email) {
        res.status(400).json({ error: 'Keep at least a username or an email address so you can sign in.' });
        return;
      }
      if (username && !USERNAME_RE.test(username)) {
        res.status(400).json({
          error: 'Username must be 3–24 characters using letters, numbers, dot, underscore, or hyphen.',
        });
        return;
      }
      if (email && !EMAIL_RE.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address or leave it blank.' });
        return;
      }
      if (phoneNumber && !PHONE_RE.test(phoneNumber)) {
        res.status(400).json({
          error: 'Please enter a valid phone number (6–24 digits/symbols) or leave it blank.',
        });
        return;
      }

      // Prevent non-admins from claiming reserved admin identifiers
      if (existing.role !== 'admin') {
        const allowedAdminEmails = getAllowedAdminEmails();
        if (email && allowedAdminEmails.has(email)) {
          res.status(409).json({ error: 'That email address is reserved for the administrator account.' });
          return;
        }
        if (username && username === DEFAULT_ADMIN_USERNAME) {
          res.status(409).json({ error: 'That username is reserved. Please choose another username.' });
          return;
        }
      }

      if (username) {
        const dupUser = db
          .prepare('SELECT id FROM users WHERE LOWER(username) = ? AND id != ? LIMIT 1')
          .get(username, existing.id) as { id: string } | undefined;
        if (dupUser) {
          res.status(409).json({ error: 'That username is already used by another account.' });
          return;
        }
      }
      if (email) {
        const dupEmail = db
          .prepare('SELECT id FROM users WHERE LOWER(email) = ? AND id != ? LIMIT 1')
          .get(email, existing.id) as { id: string } | undefined;
        if (dupEmail) {
          res.status(409).json({ error: 'That email address is already used by another account.' });
          return;
        }
      }

      // Explicitly never update role or is_active from self-service profile route
      const now = new Date().toISOString();
      const updated = runInTransaction(db, () => {
        db.prepare(
          `UPDATE users
           SET full_name = ?, username = ?, email = ?, phone_number = ?, updated_at = ?
           WHERE id = ?`
        ).run(fullName, username || null, email || null, phoneNumber || null, now, existing.id);
        db.prepare('UPDATE wallets SET full_name = ?, updated_at = ? WHERE user_id = ?').run(
          fullName,
          now,
          existing.id
        );
        return db
          .prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
          .get(existing.id) as unknown as RawUserRow;
      });

      const changedFields: string[] = [];
      if (existing.full_name !== updated.full_name) changedFields.push(`name: ${updated.full_name}`);
      if ((existing.username ?? '') !== (updated.username ?? '')) changedFields.push(`username: ${updated.username || 'none'}`);
      if ((existing.email ?? '') !== (updated.email ?? '')) changedFields.push(`email: ${updated.email || 'none'}`);
      if ((existing.phone_number ?? '') !== (updated.phone_number ?? '')) {
        changedFields.push(`phone: ${updated.phone_number || 'none'}`);
      }

      logActivity({
        userId: updated.id,
        actorLabel: formatActorLabel(updated),
        action: 'Updated own profile',
        category: 'profile',
        details: changedFields.length > 0 ? changedFields.join(', ') : 'Saved profile without field changes',
        ipAddress: getClientIp(req),
      });

      res.setHeader('Cache-Control', 'no-store');
      res.json({ ok: true, user: toUserDTO(updated) });
    } catch (err) {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'ERR_SQLITE_ERROR' && msg.toUpperCase().includes('UNIQUE')) {
        res.status(409).json({ error: 'That username or email is already used by another account.' });
        return;
      }
      res.status(500).json({ error: 'Unable to update your profile right now.' });
    }
  });

  // Record in-app user activities for the authenticated account
  app.post('/api/activity', (req, res) => {
    try {
      const session = getAuthenticatedSession(req);
      if (!session) {
        res.status(401).json({ error: 'Not signed in.' });
        return;
      }
      if (!checkRateLimit(`act:${session.user.id}`, getClientIp(req), 90)) {
        res.status(429).json({ error: 'Activity rate limit exceeded.' });
        return;
      }
      const action = String(req.body?.action ?? '').trim().slice(0, 80);
      if (!action) {
        res.status(400).json({ error: 'Activity action is required.' });
        return;
      }
      const rawCat = String(req.body?.category ?? 'general').trim().toLowerCase();
      const category = VALID_ACTIVITY_CATEGORIES.has(rawCat) ? rawCat : 'general';
      const target = req.body?.target ? String(req.body.target).trim().slice(0, 160) : null;
      const details = req.body?.details ? String(req.body.details).trim().slice(0, 400) : null;

      logActivity({
        userId: session.user.id,
        actorLabel: formatActorLabel(session.user),
        action,
        category,
        target,
        details,
        ipAddress: getClientIp(req),
      });

      res.status(201).json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to record activity.' });
    }
  });

  // =========================================================================
  // ADMIN-ONLY USER CONTROL & ACTIVITY LOG ROUTES
  // =========================================================================

  // List all users with wallet summary, activity counts, active session counts & summary KPIs
  app.get('/api/admin/users', (req, res) => {
    try {
      const admin = requireAdmin(req, res);
      if (!admin) return;

      const search = String(req.query.search ?? '').trim().toLowerCase();
      const roleFilter = String(req.query.role ?? 'all').trim().toLowerCase();
      const statusFilter = String(req.query.status ?? 'all').trim().toLowerCase();

      const where: string[] = [];
      const params: Array<string | number> = [];

      if (roleFilter === 'user' || roleFilter === 'admin') {
        where.push('u.role = ?');
        params.push(roleFilter);
      }
      if (statusFilter === 'active') {
        where.push('u.is_active = 1');
      } else if (statusFilter === 'suspended') {
        where.push('u.is_active = 0');
      }
      if (search) {
        const like = `%${search}%`;
        where.push('(LOWER(u.full_name) LIKE ? OR LOWER(COALESCE(u.username, \'\')) LIKE ? OR LOWER(COALESCE(u.email, \'\')) LIKE ? OR LOWER(COALESCE(u.phone_number, \'\')) LIKE ? OR LOWER(COALESCE(w.virtual_account_number, \'\')) LIKE ? OR LOWER(u.id) LIKE ?)');
        params.push(like, like, like, like, like, like);
      }

      const nowIso = new Date().toISOString();
      const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
      const rows = db
        .prepare(
          `SELECT
             u.id, u.full_name, u.username, u.email, u.phone_number, '' AS password_hash, u.role, u.language,
             u.is_active, u.must_change_password, u.last_login_at, u.created_at, u.updated_at,
             COALESCE(w.balance, 0) AS wallet_balance,
             COALESCE(w.currency, 'NGN') AS wallet_currency,
             w.virtual_bank_name,
             w.virtual_account_number,
             w.virtual_account_name,
             COALESCE(w.dva_status, 'none') AS dva_status,
             w.dva_error,
             (SELECT COUNT(*) FROM user_activities a WHERE a.user_id = u.id) AS activity_count,
             (SELECT COUNT(*) FROM auth_sessions s WHERE s.user_id = u.id AND s.expires_at > ?) AS active_sessions
           FROM users u
           LEFT JOIN wallets w ON w.user_id = u.id
           ${whereClause}
           ORDER BY u.created_at DESC
           LIMIT 500`
        )
        .all(nowIso, ...params) as unknown as RawAdminUserRow[];

      const todayPrefix = new Date().toISOString().slice(0, 10);
      const summaryRow = db
        .prepare(
          `SELECT
             (SELECT COUNT(*) FROM users) AS total_users,
             (SELECT COUNT(*) FROM users WHERE is_active = 1) AS active_users,
             (SELECT COUNT(*) FROM users WHERE is_active = 0) AS suspended_users,
             (SELECT COUNT(*) FROM users WHERE role = 'admin') AS admin_count,
             (SELECT COUNT(*) FROM user_activities) AS total_activities,
             (SELECT COUNT(*) FROM user_activities WHERE created_at >= ?) AS today_activities`
        )
        .get(`${todayPrefix}T00:00:00.000Z`) as Record<string, number>;

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        users: rows.map((row) => ({
          ...toUserDTO(row),
          walletBalance: Number(row.wallet_balance ?? 0),
          walletCurrency: String(row.wallet_currency ?? 'NGN'),
          virtualBankName: row.virtual_bank_name ? String(row.virtual_bank_name) : null,
          virtualAccountNumber: row.virtual_account_number ? String(row.virtual_account_number) : null,
          virtualAccountName: row.virtual_account_name ? String(row.virtual_account_name) : null,
          dvaStatus: row.dva_status || (row.virtual_account_number ? 'active' : 'none'),
          dvaError: row.dva_error ? String(row.dva_error) : null,
          activityCount: Number(row.activity_count ?? 0),
          activeSessions: Number(row.active_sessions ?? 0),
          updatedAt: row.updated_at,
        })),
        summary: {
          totalUsers: Number(summaryRow?.total_users ?? 0),
          activeUsers: Number(summaryRow?.active_users ?? 0),
          suspendedUsers: Number(summaryRow?.suspended_users ?? 0),
          adminCount: Number(summaryRow?.admin_count ?? 0),
          totalActivities: Number(summaryRow?.total_activities ?? 0),
          todayActivities: Number(summaryRow?.today_activities ?? 0),
        },
      });
    } catch {
      res.status(500).json({ error: 'Unable to load users list.' });
    }
  });

  // Get a single user's profile, wallet & recent activities
  app.get('/api/admin/users/:id', (req, res) => {
    try {
      const admin = requireAdmin(req, res);
      if (!admin) return;
      const userId = String(req.params.id ?? '').trim();
      const userRow = db
        .prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
        .get(userId) as RawUserRow | undefined;
      if (!userRow) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      const walletRow = ensureWalletRow(userRow.id, userRow.full_name);
      const activities = db
        .prepare(
          `SELECT id, user_id, actor_label, action, category, target, details, ip_address, created_at
           FROM user_activities
           WHERE user_id = ?
           ORDER BY created_at DESC
           LIMIT 100`
        )
        .all(userId) as unknown as RawActivityRow[];

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        user: toUserDTO(userRow),
        wallet: toWalletDTO(walletRow),
        activities: activities.map((a) => ({
          id: a.id,
          userId: a.user_id,
          actorLabel: a.actor_label,
          action: a.action,
          category: a.category,
          target: a.target,
          details: a.details,
          ipAddress: a.ip_address,
          createdAt: a.created_at,
        })),
      });
    } catch {
      res.status(500).json({ error: 'Unable to load user details.' });
    }
  });

  // Edit user profile (name, username, email, language, role, active status)
  app.patch('/api/admin/users/:id', (req, res) => {
    try {
      const admin = requireAdmin(req, res);
      if (!admin) return;
      const userId = String(req.params.id ?? '').trim();
      const existing = db
        .prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
        .get(userId) as RawUserRow | undefined;
      if (!existing) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      const fullName =
        req.body?.fullName !== undefined
          ? String(req.body.fullName).trim().slice(0, 80)
          : existing.full_name;
      const username =
        req.body?.username !== undefined
          ? normalizeIdentifier(String(req.body.username))
          : existing.username ?? '';
      const email =
        req.body?.email !== undefined
          ? String(req.body.email).trim().toLowerCase()
          : existing.email ?? '';
      const phoneNumber =
        req.body?.phoneNumber !== undefined
          ? String(req.body.phoneNumber).trim().slice(0, 24)
          : existing.phone_number ?? '';
      const language =
        req.body?.language !== undefined
          ? String(req.body.language).trim().toLowerCase()
          : existing.language;
      const role =
        req.body?.role !== undefined
          ? String(req.body.role).trim().toLowerCase()
          : existing.role;
      const isActive =
        req.body?.isActive !== undefined
          ? Boolean(req.body.isActive)
          : Number(existing.is_active) === 1;

      if (fullName.length < 2) {
        res.status(400).json({ error: 'Full name must be at least 2 characters.' });
        return;
      }
      if (username && !USERNAME_RE.test(username)) {
        res.status(400).json({
          error: 'Username must be 3–24 characters using letters, numbers, dot, underscore, or hyphen.',
        });
        return;
      }
      if (email && !EMAIL_RE.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address or leave it blank.' });
        return;
      }
      if (phoneNumber && !PHONE_RE.test(phoneNumber)) {
        res.status(400).json({
          error: 'Please enter a valid phone number (6–24 digits/symbols) or leave it blank.',
        });
        return;
      }
      if (!VALID_LANGUAGES.has(language)) {
        res.status(400).json({ error: 'Invalid language selection.' });
        return;
      }
      if (role !== 'user' && role !== 'admin') {
        res.status(400).json({ error: 'Invalid role selection.' });
        return;
      }

      if (existing.id === admin.user.id && !isActive) {
        res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
        return;
      }
      if (existing.id === admin.user.id && role !== 'admin') {
        res.status(400).json({ error: 'You cannot remove administrator access from your own account.' });
        return;
      }
      if (
        existing.role === 'admin' &&
        Number(existing.is_active) === 1 &&
        (role !== 'admin' || !isActive) &&
        countActiveAdmins() <= 1
      ) {
        res.status(400).json({ error: 'At least one active administrator account must remain.' });
        return;
      }

      if (username) {
        const dupUser = db
          .prepare('SELECT id FROM users WHERE LOWER(username) = ? AND id != ? LIMIT 1')
          .get(username, userId) as { id: string } | undefined;
        if (dupUser) {
          res.status(409).json({ error: 'That username is already used by another account.' });
          return;
        }
      }
      if (email) {
        const dupEmail = db
          .prepare('SELECT id FROM users WHERE LOWER(email) = ? AND id != ? LIMIT 1')
          .get(email, userId) as { id: string } | undefined;
        if (dupEmail) {
          res.status(409).json({ error: 'That email address is already used by another account.' });
          return;
        }
      }

      const now = new Date().toISOString();
      const updated = runInTransaction(db, () => {
        db.prepare(
          `UPDATE users
           SET full_name = ?, username = ?, email = ?, phone_number = ?, language = ?, role = ?, is_active = ?, updated_at = ?
           WHERE id = ?`
        ).run(fullName, username || null, email || null, phoneNumber || null, language, role, isActive ? 1 : 0, now, userId);
        db.prepare('UPDATE wallets SET full_name = ?, updated_at = ? WHERE user_id = ?').run(
          fullName,
          now,
          userId
        );
        if (!isActive) {
          db.prepare('DELETE FROM auth_sessions WHERE user_id = ?').run(userId);
        }
        return db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(userId) as unknown as RawUserRow;
      });

      const changedFields: string[] = [];
      if (existing.full_name !== updated.full_name) changedFields.push(`name: ${updated.full_name}`);
      if ((existing.username ?? '') !== (updated.username ?? '')) changedFields.push(`username: ${updated.username || 'none'}`);
      if ((existing.email ?? '') !== (updated.email ?? '')) changedFields.push(`email: ${updated.email || 'none'}`);
      if ((existing.phone_number ?? '') !== (updated.phone_number ?? '')) {
        changedFields.push(`phone: ${updated.phone_number || 'none'}`);
      }
      if (existing.language !== updated.language) changedFields.push(`lang: ${updated.language}`);
      if (existing.role !== updated.role) changedFields.push(`role: ${updated.role}`);
      if (Number(existing.is_active) !== Number(updated.is_active)) changedFields.push(isActive ? 'activated' : 'suspended');

      logActivity({
        userId: admin.user.id,
        actorLabel: formatActorLabel(admin.user),
        action: 'Edited user profile',
        category: 'admin',
        target: formatActorLabel(updated),
        details: changedFields.length > 0 ? changedFields.join(', ') : 'Saved profile without field changes',
        ipAddress: getClientIp(req),
      });

      res.setHeader('Cache-Control', 'no-store');
      res.json({ user: toUserDTO(updated) });
    } catch (err) {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'ERR_SQLITE_ERROR' && msg.toUpperCase().includes('UNIQUE')) {
        res.status(409).json({ error: 'That username or email is already used by another account.' });
        return;
      }
      res.status(500).json({ error: 'Unable to update user profile right now.' });
    }
  });

  // Admin changes a user's password directly (revokes all user's existing sessions)
  app.post('/api/admin/users/:id/password', async (req, res) => {
    try {
      const admin = requireAdmin(req, res);
      if (!admin) return;
      const userId = String(req.params.id ?? '').trim();
      const target = db
        .prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
        .get(userId) as RawUserRow | undefined;
      if (!target) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      const newPassword = String(req.body?.newPassword ?? '');
      const mustChangePassword = Boolean(req.body?.mustChangePassword ?? false);
      if (newPassword.length < 8 || newPassword.length > 128) {
        res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
        return;
      }

      const passwordHash = await hashPassword(newPassword);
      const now = new Date().toISOString();
      runInTransaction(db, () => {
        db.prepare(
          'UPDATE users SET password_hash = ?, must_change_password = ?, updated_at = ? WHERE id = ?'
        ).run(passwordHash, mustChangePassword ? 1 : 0, now, userId);
        // Keep current admin session alive if admin changed their own password; revoke all other sessions
        if (userId === admin.user.id) {
          db.prepare('DELETE FROM auth_sessions WHERE user_id = ? AND token_hash != ?').run(
            userId,
            admin.tokenHash
          );
        } else {
          db.prepare('DELETE FROM auth_sessions WHERE user_id = ?').run(userId);
        }
      });

      logActivity({
        userId: admin.user.id,
        actorLabel: formatActorLabel(admin.user),
        action: 'Changed user password',
        category: 'admin',
        target: formatActorLabel(target),
        details: mustChangePassword
          ? 'Password updated; user must change at next sign-in'
          : 'Password updated; previous sessions signed out',
        ipAddress: getClientIp(req),
      });

      res.setHeader('Cache-Control', 'no-store');
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to change user password right now.' });
    }
  });

  // Admin resets a user's password to a one-time generated temporary password
  app.post('/api/admin/users/:id/reset-password', async (req, res) => {
    try {
      const admin = requireAdmin(req, res);
      if (!admin) return;
      const userId = String(req.params.id ?? '').trim();
      const target = db
        .prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
        .get(userId) as RawUserRow | undefined;
      if (!target) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      const temporaryPassword = generateTempPassword();
      const passwordHash = await hashPassword(temporaryPassword);
      const now = new Date().toISOString();
      runInTransaction(db, () => {
        db.prepare(
          'UPDATE users SET password_hash = ?, must_change_password = 1, updated_at = ? WHERE id = ?'
        ).run(passwordHash, now, userId);
        if (userId === admin.user.id) {
          db.prepare('DELETE FROM auth_sessions WHERE user_id = ? AND token_hash != ?').run(
            userId,
            admin.tokenHash
          );
        } else {
          db.prepare('DELETE FROM auth_sessions WHERE user_id = ?').run(userId);
        }
      });

      logActivity({
        userId: admin.user.id,
        actorLabel: formatActorLabel(admin.user),
        action: 'Reset user password',
        category: 'admin',
        target: formatActorLabel(target),
        details: 'Generated temporary password & revoked previous sessions',
        ipAddress: getClientIp(req),
      });

      // Return the temporary password ONCE with no-store; never logged or stored in plaintext
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ok: true,
        temporaryPassword,
        mustChangePassword: true,
      });
    } catch {
      res.status(500).json({ error: 'Unable to reset user password right now.' });
    }
  });

  // Force sign-out of a user across all devices
  app.post('/api/admin/users/:id/revoke-sessions', (req, res) => {
    try {
      const admin = requireAdmin(req, res);
      if (!admin) return;
      const userId = String(req.params.id ?? '').trim();
      const target = db
        .prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
        .get(userId) as RawUserRow | undefined;
      if (!target) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      const deleted =
        userId === admin.user.id
          ? db.prepare('DELETE FROM auth_sessions WHERE user_id = ? AND token_hash != ?').run(userId, admin.tokenHash)
          : db.prepare('DELETE FROM auth_sessions WHERE user_id = ?').run(userId);

      logActivity({
        userId: admin.user.id,
        actorLabel: formatActorLabel(admin.user),
        action: 'Signed out user sessions',
        category: 'admin',
        target: formatActorLabel(target),
        details: `Revoked ${Number(deleted.changes ?? 0)} active session(s)`,
        ipAddress: getClientIp(req),
      });

      res.json({ ok: true, revokedCount: Number(deleted.changes ?? 0) });
    } catch {
      res.status(500).json({ error: 'Unable to revoke sessions right now.' });
    }
  });

  // Delete a user account (retains activity log via ON DELETE SET NULL)
  app.delete('/api/admin/users/:id', (req, res) => {
    try {
      const admin = requireAdmin(req, res);
      if (!admin) return;
      const userId = String(req.params.id ?? '').trim();
      const target = db
        .prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
        .get(userId) as RawUserRow | undefined;
      if (!target) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      if (target.id === admin.user.id) {
        res.status(400).json({ error: 'You cannot delete your own administrator account.' });
        return;
      }
      if (target.role === 'admin' && Number(target.is_active) === 1 && countActiveAdmins() <= 1) {
        res.status(400).json({ error: 'At least one active administrator account must remain.' });
        return;
      }

      const targetLabel = formatActorLabel(target);
      runInTransaction(db, () => {
        db.prepare('DELETE FROM users WHERE id = ?').run(userId);
      });

      logActivity({
        userId: admin.user.id,
        actorLabel: formatActorLabel(admin.user),
        action: 'Deleted user account',
        category: 'admin',
        target: targetLabel,
        details: `Removed user ID ${userId} and wallet/sessions`,
        ipAddress: getClientIp(req),
      });

      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to delete user account right now.' });
    }
  });

  // View all user activities across the entire app
  app.get('/api/admin/activities', (req, res) => {
    try {
      const admin = requireAdmin(req, res);
      if (!admin) return;

      const userIdFilter = String(req.query.userId ?? '').trim();
      const categoryFilter = String(req.query.category ?? 'all').trim().toLowerCase();
      const search = String(req.query.search ?? '').trim().toLowerCase();
      const rawLimit = Number(req.query.limit ?? 150);
      const limit = Math.min(300, Math.max(10, Number.isFinite(rawLimit) ? rawLimit : 150));

      const where: string[] = [];
      const params: Array<string | number> = [];

      if (userIdFilter && userIdFilter !== 'all') {
        where.push('a.user_id = ?');
        params.push(userIdFilter);
      }
      if (categoryFilter && categoryFilter !== 'all' && VALID_ACTIVITY_CATEGORIES.has(categoryFilter)) {
        where.push('a.category = ?');
        params.push(categoryFilter);
      }
      if (search) {
        const like = `%${search}%`;
        where.push(
          "(LOWER(a.actor_label) LIKE ? OR LOWER(a.action) LIKE ? OR LOWER(COALESCE(a.target, '')) LIKE ? OR LOWER(COALESCE(a.details, '')) LIKE ?)"
        );
        params.push(like, like, like, like);
      }

      const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
      const rows = db
        .prepare(
          `SELECT
             a.id, a.user_id, a.actor_label, a.action, a.category, a.target, a.details, a.ip_address, a.created_at,
             u.full_name AS current_full_name, u.username AS current_username, u.email AS current_email
           FROM user_activities a
           LEFT JOIN users u ON u.id = a.user_id
           ${whereClause}
           ORDER BY a.created_at DESC
           LIMIT ?`
        )
        .all(...params, limit) as unknown as RawActivityRow[];

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        activities: rows.map((a) => ({
          id: a.id,
          userId: a.user_id,
          actorLabel: a.current_full_name
            ? `${a.current_full_name} (${a.current_username ? `@${a.current_username}` : a.current_email || 'user'})`
            : a.actor_label,
          userDeleted: a.user_id === null,
          action: a.action,
          category: a.category,
          target: a.target,
          details: a.details,
          ipAddress: a.ip_address,
          createdAt: a.created_at,
        })),
      });
    } catch {
      res.status(500).json({ error: 'Unable to load activity log.' });
    }
  });

  // =========================================================================
  // OFFICIAL WALLET FUNDING BANK ACCOUNT & SQL WALLET DEPOSITS
  // =========================================================================

  const getFundingSettingsRow = () => {
    const row = db
      .prepare("SELECT bank_name, account_name, account_number, currency, instructions, updated_at FROM payment_settings WHERE id = 'default' LIMIT 1")
      .get() as
      | {
          bank_name: string;
          account_name: string;
          account_number: string;
          currency: string;
          instructions: string;
          updated_at: string;
        }
      | undefined;
    return {
      bankName: row?.bank_name ?? '',
      accountName: row?.account_name ?? '',
      accountNumber: row?.account_number ?? '',
      currency: row?.currency || 'NGN',
      instructions:
        row?.instructions ||
        'Transfer to the official UMMAH CONNECT account shown above, then submit your transfer reference for verification and wallet credit.',
      updatedAt: row?.updated_at ?? null,
    };
  };

  // Non-secret public read so every user's wallet & deposit modal shows the official bank account number
  app.get('/api/wallet/funding-info', (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json(getFundingSettingsRow());
    } catch {
      res.status(500).json({ error: 'Unable to load wallet funding details.' });
    }
  });

  // Admin saves official bank account details for funding user wallets
  app.put('/api/admin/wallet/funding-info', (req, res) => {
    try {
      const admin = requireAdmin(req, res);
      if (!admin) return;

      const bankName = String(req.body?.bankName ?? '').trim().slice(0, 100);
      const accountName = String(req.body?.accountName ?? '').trim().slice(0, 120);
      const accountNumber = String(req.body?.accountNumber ?? '').trim().slice(0, 40);
      const currency = String(req.body?.currency ?? 'NGN').trim().toUpperCase().slice(0, 10) || 'NGN';
      const instructions = String(req.body?.instructions ?? '').trim().slice(0, 1000);

      if (!bankName || !accountName || !accountNumber) {
        res.status(400).json({ error: 'Bank name, account name, and account number are all required.' });
        return;
      }

      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO payment_settings (id, bank_name, account_name, account_number, currency, instructions, updated_at)
         VALUES ('default', ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           bank_name = excluded.bank_name,
           account_name = excluded.account_name,
           account_number = excluded.account_number,
           currency = excluded.currency,
           instructions = excluded.instructions,
           updated_at = excluded.updated_at`
      ).run(bankName, accountName, accountNumber, currency, instructions, now);

      logActivity({
        userId: admin.user.id,
        actorLabel: formatActorLabel(admin.user),
        action: 'Updated wallet funding bank account',
        category: 'admin',
        target: `${bankName} · ${accountNumber}`,
        details: `${accountName} (${currency})`,
        ipAddress: getClientIp(req),
      });

      res.setHeader('Cache-Control', 'no-store');
      res.json(getFundingSettingsRow());
    } catch {
      res.status(500).json({ error: 'Unable to save bank account details.' });
    }
  });

  // Signed-in user reads their own SQL wallet balance + deposit request history
  app.get('/api/wallet/deposits', (req, res) => {
    try {
      const session = getAuthenticatedSession(req);
      if (!session) {
        res.status(401).json({ error: 'Please sign in to view your wallet deposits.' });
        return;
      }
      const rows = db
        .prepare(
          `SELECT id, amount, currency, payment_method, payment_reference, status, review_note, created_at, updated_at
           FROM wallet_deposits
           WHERE user_id = ?
           ORDER BY created_at DESC
           LIMIT 30`
        )
        .all(session.user.id) as unknown as Array<{
        id: string;
        amount: number;
        currency: string;
        payment_method: string;
        payment_reference: string;
        status: string;
        review_note: string;
        created_at: string;
        updated_at: string;
      }>;

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        wallet: toWalletDTO(session.wallet),
        deposits: rows.map((d) => ({
          id: d.id,
          amount: Number(d.amount),
          currency: d.currency,
          paymentMethod: d.payment_method,
          paymentReference: d.payment_reference,
          status: d.status,
          reviewNote: d.review_note,
          createdAt: d.created_at,
          updatedAt: d.updated_at,
        })),
      });
    } catch {
      res.status(500).json({ error: 'Unable to load wallet deposits.' });
    }
  });

  // Signed-in user submits a transfer reference to fund their wallet
  app.post('/api/wallet/deposits', (req, res) => {
    if (!checkRateLimit('wallet-dep', getClientIp(req), 20)) {
      res.status(429).json({ error: 'Too many deposit submissions. Please wait a minute.' });
      return;
    }
    try {
      const session = getAuthenticatedSession(req);
      if (!session) {
        res.status(401).json({ error: 'Please sign in to submit a wallet deposit.' });
        return;
      }
      const amount = Number(req.body?.amount);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000_000) {
        res.status(400).json({ error: 'Enter a valid deposit amount greater than 0.' });
        return;
      }
      const rawMethod = String(req.body?.paymentMethod ?? 'bank_transfer').trim().toLowerCase();
      const paymentMethod = new Set(['bank_transfer', 'pos', 'card_manual']).has(rawMethod)
        ? rawMethod
        : 'bank_transfer';
      const paymentReference = String(req.body?.paymentReference ?? '').trim().slice(0, 120);
      if (paymentReference.length < 2) {
        res.status(400).json({ error: 'Please enter your bank transfer or receipt reference.' });
        return;
      }

      const funding = getFundingSettingsRow();
      const currency = funding.currency || 'NGN';
      const id = `wdep_${crypto.randomUUID()}`;
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO wallet_deposits (id, user_id, amount, currency, payment_method, payment_reference, status, review_note, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', '', ?, ?)`
      ).run(id, session.user.id, Number(amount.toFixed(2)), currency, paymentMethod, paymentReference, now, now);

      logActivity({
        userId: session.user.id,
        actorLabel: formatActorLabel(session.user),
        action: 'Submitted wallet deposit request',
        category: 'profile',
        target: `${currency} ${amount.toLocaleString()}`,
        details: `Ref: ${paymentReference} (${paymentMethod})`,
        ipAddress: getClientIp(req),
      });

      res.status(201).json({
        id,
        status: 'pending',
        amount: Number(amount.toFixed(2)),
        currency,
        paymentMethod,
        paymentReference,
        createdAt: now,
      });
    } catch {
      res.status(500).json({ error: 'Unable to submit deposit request right now.' });
    }
  });

  // Admin lists all SQL wallet deposit requests
  app.get('/api/admin/wallet/deposits', (req, res) => {
    try {
      const admin = requireAdmin(req, res);
      if (!admin) return;
      const rows = db
        .prepare(
          `SELECT
             d.id, d.user_id, d.amount, d.currency, d.payment_method, d.payment_reference,
             d.status, d.review_note, d.created_at, d.updated_at,
             u.full_name, u.username, u.email
           FROM wallet_deposits d
           JOIN users u ON u.id = d.user_id
           ORDER BY CASE WHEN d.status = 'pending' THEN 0 ELSE 1 END, d.created_at DESC
           LIMIT 100`
        )
        .all() as unknown as Array<{
        id: string;
        user_id: string;
        amount: number;
        currency: string;
        payment_method: string;
        payment_reference: string;
        status: string;
        review_note: string;
        created_at: string;
        updated_at: string;
        full_name: string;
        username: string | null;
        email: string | null;
      }>;

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        deposits: rows.map((d) => ({
          id: d.id,
          userId: d.user_id,
          userName: d.full_name,
          username: d.username,
          userEmail: d.email,
          amount: Number(d.amount),
          currency: d.currency,
          paymentMethod: d.payment_method,
          paymentReference: d.payment_reference,
          status: d.status,
          reviewNote: d.review_note,
          createdAt: d.created_at,
          updatedAt: d.updated_at,
        })),
      });
    } catch {
      res.status(500).json({ error: 'Unable to load wallet deposit requests.' });
    }
  });

  // Admin approves (atomically credits wallet) or rejects a SQL wallet deposit request
  app.post('/api/admin/wallet/deposits/:id/review', (req, res) => {
    try {
      const admin = requireAdmin(req, res);
      if (!admin) return;
      const depositId = String(req.params.id ?? '').trim();
      const decision = String(req.body?.decision ?? '').trim().toLowerCase();
      const reviewNote = String(req.body?.reviewNote ?? '').trim().slice(0, 500);
      if (decision !== 'approved' && decision !== 'rejected') {
        res.status(400).json({ error: 'Decision must be approved or rejected.' });
        return;
      }

      const outcome = runInTransaction(db, () => {
        const dep = db
          .prepare('SELECT * FROM wallet_deposits WHERE id = ? LIMIT 1')
          .get(depositId) as
          | {
              id: string;
              user_id: string;
              amount: number;
              currency: string;
              payment_reference: string;
              status: string;
            }
          | undefined;
        if (!dep) throw new Error('DEPOSIT_NOT_FOUND');
        if (dep.status !== 'pending') throw new Error('DEPOSIT_ALREADY_PROCESSED');

        const userRow = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(dep.user_id) as
          | RawUserRow
          | undefined;
        if (!userRow) throw new Error('USER_NOT_FOUND');

        const now = new Date().toISOString();
        db.prepare(
          'UPDATE wallet_deposits SET status = ?, review_note = ?, reviewed_by = ?, updated_at = ? WHERE id = ?'
        ).run(decision, reviewNote, admin.user.id, now, depositId);

        if (decision === 'approved') {
          ensureWalletRow(userRow.id, userRow.full_name);
          db.prepare(
            `UPDATE wallets
             SET balance = balance + ?, total_deposited = total_deposited + ?, currency = ?, updated_at = ?
             WHERE user_id = ?`
          ).run(Number(dep.amount), Number(dep.amount), dep.currency, now, userRow.id);
        }

        const updatedWallet = ensureWalletRow(userRow.id, userRow.full_name);
        return { dep, userRow, updatedWallet };
      });

      logActivity({
        userId: admin.user.id,
        actorLabel: formatActorLabel(admin.user),
        action: decision === 'approved' ? 'Approved wallet deposit' : 'Rejected wallet deposit',
        category: 'admin',
        target: formatActorLabel(outcome.userRow),
        details: `${outcome.dep.currency} ${Number(outcome.dep.amount).toLocaleString()} · Ref: ${outcome.dep.payment_reference}${reviewNote ? ` · ${reviewNote}` : ''}`,
        ipAddress: getClientIp(req),
      });

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ok: true,
        status: decision,
        wallet: toWalletDTO(outcome.updatedWallet),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'DEPOSIT_NOT_FOUND') {
        res.status(404).json({ error: 'Deposit request not found.' });
        return;
      }
      if (msg === 'DEPOSIT_ALREADY_PROCESSED') {
        res.status(409).json({ error: 'This deposit request has already been processed.' });
        return;
      }
      if (msg === 'USER_NOT_FOUND') {
        res.status(404).json({ error: 'User account no longer exists.' });
        return;
      }
      res.status(500).json({ error: 'Unable to review wallet deposit right now.' });
    }
  });

  // =========================================================================
  // PAYSTACK DEDICATED VIRTUAL ACCOUNTS & INSTANT CHECKOUT
  // =========================================================================

  const applyPaystackCreditAtomically = (params: {
    userId: string;
    reference: string;
    amountMajor: number;
    currency: string;
    channel: string;
    gatewayVerified: boolean;
  }): { credited: boolean; wallet: RawWalletRow } => {
    return runInTransaction(db, () => {
      const existingTx = db
        .prepare('SELECT reference FROM paystack_transactions WHERE reference = ? LIMIT 1')
        .get(params.reference) as { reference: string } | undefined;
      const userRow = db
        .prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
        .get(params.userId) as RawUserRow | undefined;
      if (!userRow) throw new Error('USER_NOT_FOUND');
      const walletRow = ensureWalletRow(userRow.id, userRow.full_name);
      if (existingTx) {
        return { credited: false, wallet: walletRow };
      }
      const now = new Date().toISOString();
      const amount = Number(params.amountMajor.toFixed(2));
      db.prepare(
        `INSERT INTO paystack_transactions (reference, user_id, amount, currency, channel, status, gateway_verified, created_at)
         VALUES (?, ?, ?, ?, ?, 'success', ?, ?)`
      ).run(params.reference, userRow.id, amount, params.currency || 'NGN', params.channel || '', params.gatewayVerified ? 1 : 0, now);

      db.prepare(
        `UPDATE wallets
         SET balance = balance + ?, total_deposited = total_deposited + ?, currency = ?, updated_at = ?
         WHERE user_id = ?`
      ).run(amount, amount, params.currency || 'NGN', now, userRow.id);

      const updatedWallet = ensureWalletRow(userRow.id, userRow.full_name);
      logActivity({
        userId: userRow.id,
        actorLabel: formatActorLabel(userRow),
        action: 'Wallet funded via Paystack',
        category: 'profile',
        target: `${params.currency || 'NGN'} ${amount.toLocaleString()}`,
        details: `Ref: ${params.reference} (${params.channel || 'paystack'})`,
      });
      return { credited: true, wallet: updatedWallet };
    });
  };

  const provisionUserDva = async (
    targetUser: RawUserRow,
    overrides?: { email?: string; phoneNumber?: string; preferredBank?: string }
  ): Promise<{ wallet: RawWalletRow; status: 'active' | 'pending'; message: string }> => {
    const email = (overrides?.email ?? targetUser.email ?? '').trim().toLowerCase();
    const phone = (overrides?.phoneNumber ?? targetUser.phone_number ?? '').trim();
    const existingWallet = ensureWalletRow(targetUser.id, targetUser.full_name);

    if (existingWallet.virtual_account_number) {
      return {
        wallet: existingWallet,
        status: 'active',
        message: 'Paystack virtual account is already active.',
      };
    }
    if (!email || !EMAIL_RE.test(email)) {
      throw new PaystackError(
        'An email address is required by Paystack to create your dedicated bank account number. Please enter your email and try again.',
        400
      );
    }

    // Persist newly provided email/phone if user didn't have them yet
    if (overrides?.email && !targetUser.email) {
      const dup = db
        .prepare('SELECT id FROM users WHERE LOWER(email) = ? AND id != ? LIMIT 1')
        .get(email, targetUser.id) as { id: string } | undefined;
      if (!dup) {
        db.prepare('UPDATE users SET email = ?, updated_at = ? WHERE id = ?').run(
          email,
          new Date().toISOString(),
          targetUser.id
        );
      }
    }
    if (overrides?.phoneNumber && PHONE_RE.test(phone) && !targetUser.phone_number) {
      db.prepare('UPDATE users SET phone_number = ?, updated_at = ? WHERE id = ?').run(
        phone,
        new Date().toISOString(),
        targetUser.id
      );
    }

    try {
      const res = await provisionPaystackVirtualAccount({
        userId: targetUser.id,
        fullName: targetUser.full_name,
        email,
        phone: phone && PHONE_RE.test(phone) ? phone : null,
        preferredBank: overrides?.preferredBank,
      });

      const now = new Date().toISOString();
      db.prepare(
        `UPDATE wallets
         SET paystack_customer_code = ?,
             paystack_dva_id = COALESCE(?, paystack_dva_id),
             virtual_bank_name = COALESCE(?, virtual_bank_name),
             virtual_bank_slug = COALESCE(?, virtual_bank_slug),
             virtual_account_number = COALESCE(?, virtual_account_number),
             virtual_account_name = COALESCE(?, virtual_account_name),
             dva_status = ?,
             dva_error = NULL,
             dva_assigned_at = CASE WHEN ? IS NOT NULL THEN ? ELSE dva_assigned_at END,
             updated_at = ?
         WHERE user_id = ?`
      ).run(
        res.customerCode,
        res.dvaId,
        res.bankName,
        res.bankSlug,
        res.accountNumber,
        res.accountName,
        res.status,
        res.accountNumber,
        now,
        now,
        targetUser.id
      );

      const updatedWallet = ensureWalletRow(targetUser.id, targetUser.full_name);
      return { wallet: updatedWallet, status: res.status, message: res.message };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create Paystack virtual account.';
      db.prepare(
        `UPDATE wallets SET dva_status = 'error', dva_error = ?, updated_at = ? WHERE user_id = ?`
      ).run(msg.slice(0, 300), new Date().toISOString(), targetUser.id);
      throw err;
    }
  };

  // Public non-secret Paystack configuration status (probes DVA availability when configured)
  app.get('/api/paystack/status', async (req, res) => {
    const force = req.query.refresh === '1';
    res.setHeader('Cache-Control', 'no-store');
    res.json(await probePaystackPublicStatus(force));
  });

  // Current user's full wallet including Paystack virtual account number
  app.get('/api/wallet/me', (req, res) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      res.status(401).json({ error: 'Please sign in to view your wallet.' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      wallet: toWalletDTO(session.wallet),
      paystack: getPaystackPublicStatus(),
    });
  });

  // Authenticated user creates their own Paystack Dedicated Virtual Account number
  app.post('/api/wallet/virtual-account/create', async (req, res) => {
    if (!checkRateLimit('dva-create', getClientIp(req), 10)) {
      res.status(429).json({ error: 'Too many account creation attempts. Please wait a minute.' });
      return;
    }
    const session = getAuthenticatedSession(req);
    if (!session) {
      res.status(401).json({ error: 'Please sign in to generate your wallet account number.' });
      return;
    }
    try {
      const email = req.body?.email ? String(req.body.email).trim().toLowerCase() : undefined;
      const phoneNumber = req.body?.phoneNumber ? String(req.body.phoneNumber).trim() : undefined;
      const preferredBank = req.body?.preferredBank ? String(req.body.preferredBank).trim() : undefined;

      const result = await provisionUserDva(session.user, { email, phoneNumber, preferredBank });
      logActivity({
        userId: session.user.id,
        actorLabel: formatActorLabel(session.user),
        action:
          result.status === 'active'
            ? 'Created Paystack virtual account'
            : 'Requested Paystack virtual account',
        category: 'profile',
        target: result.wallet.virtual_account_number || result.status,
        details: result.wallet.virtual_bank_name || result.message,
        ipAddress: getClientIp(req),
      });

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ok: true,
        status: result.status,
        message: result.message,
        wallet: toWalletDTO(result.wallet),
      });
    } catch (err) {
      const statusCode = err instanceof PaystackError ? err.statusCode : 500;
      const dvaUnavailable = err instanceof PaystackError ? err.dvaUnavailable : false;
      const message = err instanceof Error ? err.message : 'Unable to generate virtual account number.';
      res.status(statusCode).json({ error: message, dvaUnavailable });
    }
  });

  // Admin creates/retrieves a Paystack virtual account for a specific user
  app.post('/api/admin/users/:id/virtual-account', async (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const userId = String(req.params.id ?? '').trim();
    const target = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(userId) as
      | RawUserRow
      | undefined;
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    try {
      const result = await provisionUserDva(target);
      logActivity({
        userId: admin.user.id,
        actorLabel: formatActorLabel(admin.user),
        action: 'Provisioned user Paystack account',
        category: 'admin',
        target: formatActorLabel(target),
        details: result.wallet.virtual_account_number
          ? `${result.wallet.virtual_bank_name || 'Bank'} · ${result.wallet.virtual_account_number}`
          : result.message,
        ipAddress: getClientIp(req),
      });
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ok: true,
        status: result.status,
        message: result.message,
        wallet: toWalletDTO(result.wallet),
      });
    } catch (err) {
      const statusCode = err instanceof PaystackError ? err.statusCode : 500;
      const dvaUnavailable = err instanceof PaystackError ? err.dvaUnavailable : false;
      const message = err instanceof Error ? err.message : 'Unable to provision virtual account.';
      res.status(statusCode).json({ error: message, dvaUnavailable });
    }
  });

  // Admin bulk-creates Paystack virtual accounts for all users missing an account number
  app.post('/api/admin/paystack/provision-missing', async (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    if (!isPaystackConfigured()) {
      res.status(503).json({
        error:
          'Paystack is not configured yet. Add PAYSTACK_SECRET_KEY in Settings → Secrets before creating real virtual bank accounts.',
      });
      return;
    }
    const candidates = db
      .prepare(
        `SELECT u.*
         FROM users u
         LEFT JOIN wallets w ON w.user_id = u.id
         WHERE u.is_active = 1
           AND (w.virtual_account_number IS NULL OR w.virtual_account_number = '')
         ORDER BY u.created_at ASC
         LIMIT 25`
      )
      .all() as unknown as RawUserRow[];

    let created = 0;
    let pending = 0;
    let skipped = 0;
    const errors: Array<{ userId: string; name: string; error: string }> = [];

    let dvaUnavailableMessage: string | null = null;
    for (const u of candidates) {
      if (!u.email || !EMAIL_RE.test(u.email)) {
        skipped += 1;
        errors.push({ userId: u.id, name: u.full_name, error: 'Missing email address' });
        continue;
      }
      try {
        const result = await provisionUserDva(u);
        if (result.status === 'active') created += 1;
        else pending += 1;
      } catch (err) {
        if (err instanceof PaystackError && err.dvaUnavailable) {
          dvaUnavailableMessage = err.message;
          errors.push({ userId: u.id, name: u.full_name, error: err.message });
          break;
        }
        errors.push({
          userId: u.id,
          name: u.full_name,
          error: err instanceof Error ? err.message : 'Paystack provisioning failed',
        });
      }
    }

    logActivity({
      userId: admin.user.id,
      actorLabel: formatActorLabel(admin.user),
      action: 'Bulk-provisioned Paystack accounts',
      category: 'admin',
      details: dvaUnavailableMessage
        ? `Stopped early: ${dvaUnavailableMessage.slice(0, 200)}`
        : `Created: ${created}, Pending: ${pending}, Skipped: ${skipped}, Errors: ${errors.length}`,
      ipAddress: getClientIp(req),
    });

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: !dvaUnavailableMessage,
      dvaUnavailable: Boolean(dvaUnavailableMessage),
      error: dvaUnavailableMessage || undefined,
      processed: candidates.length,
      created,
      pending,
      skipped,
      errors,
    });
  });

  // Start a Paystack hosted checkout payment to fund the signed-in user's wallet immediately
  app.post('/api/wallet/paystack/initialize', async (req, res) => {
    if (!checkRateLimit('ps-init', getClientIp(req), 20)) {
      res.status(429).json({ error: 'Too many payment requests. Please wait a minute.' });
      return;
    }
    const session = getAuthenticatedSession(req);
    if (!session) {
      res.status(401).json({ error: 'Please sign in to fund your wallet with Paystack.' });
      return;
    }
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount < 100 || amount > 50_000_000) {
      res.status(400).json({ error: 'Enter a valid funding amount between ₦100 and ₦50,000,000.' });
      return;
    }
    const email = (String(req.body?.email ?? session.user.email ?? '')).trim().toLowerCase();
    if (!email || !EMAIL_RE.test(email)) {
      res.status(400).json({ error: 'Please provide a valid email address for your Paystack receipt.' });
      return;
    }
    try {
      const reference = `UC-${Date.now()}-${crypto.randomBytes(5).toString('hex')}`;
      const origin = String(req.headers.origin ?? '').trim();
      const safeCallback =
        origin && /^https?:\/\//i.test(origin)
          ? `${origin}/?paystack_ref=${encodeURIComponent(reference)}`
          : undefined;
      const checkout = await initializePaystackTransaction({
        email,
        amountMajor: amount,
        currency: session.wallet.currency || 'NGN',
        reference,
        callbackUrl: safeCallback,
        metadata: { userId: session.user.id, app: 'ummah-connect', purpose: 'wallet_funding' },
      });
      res.setHeader('Cache-Control', 'no-store');
      res.json({ ok: true, ...checkout });
    } catch (err) {
      const statusCode = err instanceof PaystackError ? err.statusCode : 500;
      res.status(statusCode).json({ error: err instanceof Error ? err.message : 'Unable to start Paystack payment.' });
    }
  });

  // Verify a Paystack transaction reference server-side and atomically credit the user's wallet
  app.post('/api/wallet/paystack/verify', async (req, res) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      res.status(401).json({ error: 'Please sign in to verify your payment.' });
      return;
    }
    const reference = String(req.body?.reference ?? '').trim();
    if (!/^[a-zA-Z0-9._-]{3,120}$/.test(reference)) {
      res.status(400).json({ error: 'Invalid payment reference.' });
      return;
    }
    try {
      const tx = await verifyPaystackTransactionByRef(reference);
      if (!tx.verified) {
        res.status(400).json({ error: `Payment status is "${tx.status}". Wallet was not credited.` });
        return;
      }
      const metaUserId = typeof tx.metadata?.userId === 'string' ? tx.metadata.userId : '';
      if (metaUserId && metaUserId !== session.user.id) {
        res.status(403).json({ error: 'This payment reference belongs to another account.' });
        return;
      }
      const outcome = applyPaystackCreditAtomically({
        userId: session.user.id,
        reference,
        amountMajor: tx.amountMajor,
        currency: tx.currency,
        channel: tx.channel,
        gatewayVerified: true,
      });
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ok: true,
        credited: outcome.credited,
        amount: tx.amountMajor,
        currency: tx.currency,
        wallet: toWalletDTO(outcome.wallet),
      });
    } catch (err) {
      const statusCode = err instanceof PaystackError ? err.statusCode : 500;
      res.status(statusCode).json({ error: err instanceof Error ? err.message : 'Unable to verify payment.' });
    }
  });

  const paystackHandlers: PaystackWebhookHandlers = {
    onChargeSuccess: (tx: VerifiedPaystackTransaction) => {
      let targetUserId = typeof tx.metadata?.userId === 'string' ? tx.metadata.userId : '';
      if (!targetUserId && tx.customerCode) {
        const byCode = db
          .prepare('SELECT user_id FROM wallets WHERE paystack_customer_code = ? LIMIT 1')
          .get(tx.customerCode) as { user_id: string } | undefined;
        if (byCode) targetUserId = byCode.user_id;
      }
      if (!targetUserId && tx.customerEmail) {
        const byEmail = db
          .prepare('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1')
          .get(tx.customerEmail.toLowerCase()) as { id: string } | undefined;
        if (byEmail) targetUserId = byEmail.id;
      }
      if (!targetUserId) {
        console.warn(`[paystack-webhook] charge.success ${tx.reference} could not match any user.`);
        return;
      }
      applyPaystackCreditAtomically({
        userId: targetUserId,
        reference: tx.reference,
        amountMajor: tx.amountMajor,
        currency: tx.currency,
        channel: tx.channel || 'dedicated_nuban',
        gatewayVerified: tx.gatewayVerified,
      });
    },
    onDedicatedAccountEvent: (ev: DedicatedAccountWebhookEvent) => {
      const now = new Date().toISOString();
      let walletOwner = ev.customerCode
        ? (db
            .prepare('SELECT user_id FROM wallets WHERE paystack_customer_code = ? LIMIT 1')
            .get(ev.customerCode) as { user_id: string } | undefined)
        : undefined;
      if (!walletOwner && ev.customerEmail) {
        const userRow = db
          .prepare('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1')
          .get(ev.customerEmail.toLowerCase()) as { id: string } | undefined;
        if (userRow) walletOwner = { user_id: userRow.id };
      }
      if (!walletOwner) return;

      if (ev.event === 'dedicatedaccount.assign.success' && ev.accountNumber) {
        db.prepare(
          `UPDATE wallets
           SET paystack_customer_code = COALESCE(?, paystack_customer_code),
               paystack_dva_id = COALESCE(?, paystack_dva_id),
               virtual_bank_name = COALESCE(?, virtual_bank_name),
               virtual_bank_slug = COALESCE(?, virtual_bank_slug),
               virtual_account_number = ?,
               virtual_account_name = COALESCE(?, virtual_account_name),
               dva_status = 'active',
               dva_error = NULL,
               dva_assigned_at = ?,
               updated_at = ?
           WHERE user_id = ?`
        ).run(
          ev.customerCode ?? null,
          ev.dvaId ?? null,
          ev.bankName ?? null,
          ev.bankSlug ?? null,
          ev.accountNumber,
          ev.accountName ?? null,
          now,
          now,
          walletOwner.user_id
        );
      } else if (ev.event === 'dedicatedaccount.assign.failed') {
        db.prepare(
          `UPDATE wallets
           SET dva_status = 'error', dva_error = ?, updated_at = ?
           WHERE user_id = ?`
        ).run((ev.reason || 'Paystack account assignment failed').slice(0, 300), now, walletOwner.user_id);
      }
    },
  };

  return { ...store, requireAdmin, paystackHandlers };
}
