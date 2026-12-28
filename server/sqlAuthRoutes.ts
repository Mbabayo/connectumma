import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'url';
import type express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const USERNAME_RE = /^[a-z0-9](?:[a-z0-9._-]{1,22}[a-z0-9])?$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_LANGUAGES = new Set(['en', 'ha', 'ar']);

const DEFAULT_ADMIN_EMAIL = 'abuahmadpos@gmail.com';
const DEFAULT_ADMIN_EMAILS = [DEFAULT_ADMIN_EMAIL, 'mbabayos@gmail.com'];
const DEFAULT_ADMIN_USERNAME = 'admin';

export interface SqlUserDTO {
  id: string;
  fullName: string;
  username: string | null;
  email: string | null;
  role: 'user' | 'admin';
  language: 'en' | 'ha' | 'ar';
  createdAt: string;
}

export interface SqlWalletDTO {
  uid: string;
  fullName: string;
  balance: number;
  currency: string;
  totalDeposited: number;
  totalSpent: number;
}

interface RawUserRow {
  id: string;
  full_name: string;
  username: string | null;
  email: string | null;
  password_hash: string;
  role: string;
  language: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

interface RawWalletRow {
  user_id: string;
  full_name: string;
  balance: number;
  currency: string;
  total_deposited: number;
  total_spent: number;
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
    role: row.role === 'admin' ? 'admin' : 'user',
    language: VALID_LANGUAGES.has(row.language) ? (row.language as 'en' | 'ha' | 'ar') : 'en',
    createdAt: row.created_at,
  };
}

function toWalletDTO(row: RawWalletRow): SqlWalletDTO {
  return {
    uid: row.user_id,
    fullName: row.full_name,
    balance: Number(row.balance) || 0,
    currency: row.currency || 'NGN',
    totalDeposited: Number(row.total_deposited) || 0,
    totalSpent: Number(row.total_spent) || 0,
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

export function registerSqlAuthRoutes(app: express.Express, customDbPath?: string): SqlAuthStore {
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
      });
    } catch {
      res.status(500).json({ error: 'Unable to check authentication status.' });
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
          `INSERT INTO users (id, full_name, username, email, password_hash, role, language, is_active, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'admin', 'en', 1, ?, ?)`
        ).run(id, fullName, adminUsername, adminEmail, passwordHash, now, now);

        const walletRow = ensureWalletRow(id, fullName);
        const token = createSessionToken(id);
        const userRow = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(id) as unknown as RawUserRow;
        return { token, userRow, walletRow };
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
          `INSERT INTO users (id, full_name, username, email, password_hash, role, language, is_active, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'user', ?, 1, ?, ?)`
        ).run(id, fullName, rawUsername, rawEmail || null, passwordHash, language, now, now);

        const walletRow = ensureWalletRow(id, fullName);
        const token = createSessionToken(id);
        const userRow = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(id) as unknown as RawUserRow;
        return { token, userRow, walletRow };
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
              `INSERT INTO users (id, full_name, username, email, password_hash, role, language, is_active, created_at, updated_at)
               VALUES (?, 'Administrator', ?, ?, ?, 'admin', 'en', 1, ?, ?)`
            ).run(id, DEFAULT_ADMIN_USERNAME, targetEmail, passwordHash, now, now);
            adminRow = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(id) as unknown as RawUserRow;
          } else if (adminRow.role !== 'admin' || adminRow.is_active !== 1) {
            db.prepare("UPDATE users SET role = 'admin', is_active = 1, updated_at = ? WHERE id = ?").run(
              now,
              adminRow.id
            );
            adminRow = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(adminRow.id) as unknown as RawUserRow;
          }

          const walletRow = ensureWalletRow(adminRow.id, adminRow.full_name);
          const token = createSessionToken(adminRow.id);
          return { token, userRow: adminRow, walletRow };
        });

        res.json({
          token: result.token,
          user: toUserDTO(result.userRow),
          wallet: toWalletDTO(result.walletRow),
        });
        return;
      }

      const userRow = db
        .prepare('SELECT * FROM users WHERE (LOWER(username) = ? OR LOWER(email) = ?) AND is_active = 1 LIMIT 1')
        .get(identifier, identifier) as RawUserRow | undefined;

      if (!userRow) {
        res.status(401).json({ error: 'Incorrect username/email or password. Please try again.' });
        return;
      }

      const passwordOk = await verifyPassword(password, userRow.password_hash);
      if (!passwordOk) {
        res.status(401).json({ error: 'Incorrect username/email or password. Please try again.' });
        return;
      }

      const walletRow = ensureWalletRow(userRow.id, userRow.full_name);
      const token = createSessionToken(userRow.id);
      res.json({
        token,
        user: toUserDTO(userRow),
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
      const rawToken = extractBearerToken(req);
      if (rawToken) {
        db.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').run(sha256Hex(rawToken));
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to sign out right now.' });
    }
  });

  return store;
}
