import crypto from 'crypto';
import fs from 'fs';
import net from 'net';
import path from 'path';
import type { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'url';
import type express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MAX_APK_BYTES = 250 * 1024 * 1024; // 250 MB max APK
const MAX_ICON_BYTES = 2 * 1024 * 1024; // 2 MB max icon
const APK_STORAGE_DIR = path.resolve(__dirname, '..', 'data', 'apk-releases');

const VALID_DEVICE_CATEGORIES = new Set(['android', 'ios', 'windows', 'macos', 'other']);
const VALID_CHANNELS = new Set(['apk_direct', 'apk_external', 'pwa_web']);
const RELEASE_ID_RE = /^[a-zA-Z0-9_-]{4,64}$/;
const SHA256_RE = /^[a-fA-F0-9]{64}$/;

export interface ApkSettingsDTO {
  enabled: boolean;
  appName: string;
  bannerMessage: string;
  updatedAt: string;
}

export interface ApkReleaseDTO {
  id: string;
  appName: string;
  versionName: string;
  versionCode: number;
  minAndroidVersion: string;
  releaseNotes: string;
  originalFileName: string | null;
  fileSizeBytes: number;
  sha256: string | null;
  externalUrl: string | null;
  hasLocalFile: boolean;
  hasIcon: boolean;
  iconUrl: string | null;
  downloadUrl: string | null;
  isExternal: boolean;
  isApproved: boolean;
  isActive: boolean;
  downloadCount: number;
  createdAt: string;
  updatedAt: string;
}

type RequireAdminFn = (
  req: express.Request,
  res: express.Response
) => { user: { id: string; role: string }; wallet: unknown; tokenHash: string } | null;

function ensureStorageDir(): void {
  fs.mkdirSync(APK_STORAGE_DIR, { recursive: true });
}

function safeResolveStorageFile(fileName: string): string | null {
  if (!fileName || fileName.includes('/') || fileName.includes('\\') || fileName.includes('..')) {
    return null;
  }
  const resolved = path.resolve(APK_STORAGE_DIR, fileName);
  if (!resolved.startsWith(APK_STORAGE_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

function isBlockedPrivateHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h || h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) {
    return true;
  }
  const ipType = net.isIP(h);
  if (ipType === 4) {
    const parts = h.split('.').map(Number);
    if (parts.length !== 4) return true;
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
  } else if (ipType === 6) {
    if (h === '::1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80:')) {
      return true;
    }
  }
  return false;
}

export function validateHttpsDownloadUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > 1000) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (isBlockedPrivateHost(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function detectImageMime(header: Buffer): { mime: string; ext: string } | null {
  if (header.length >= 8 && header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  if (
    header.length >= 12 &&
    header.subarray(0, 4).toString('ascii') === 'RIFF' &&
    header.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

function isZipMagic(header: Buffer): boolean {
  // APK files are signed ZIP archives starting with PK\x03\x04 (local file header)
  return (
    header.length >= 4 &&
    header[0] === 0x50 &&
    header[1] === 0x4b &&
    header[2] === 0x03 &&
    header[3] === 0x04
  );
}

function inferDeviceCategoryFromUa(ua: string): 'android' | 'ios' | 'windows' | 'macos' | 'other' {
  const s = ua.toLowerCase();
  if (/android/.test(s)) return 'android';
  if (/iphone|ipad|ipod/.test(s)) return 'ios';
  if (/windows/.test(s)) return 'windows';
  if (/macintosh|mac os x/.test(s)) return 'macos';
  return 'other';
}

function inferOsBrowserLabel(ua: string): string {
  const s = ua.toLowerCase();
  const os = /android/.test(s)
    ? 'Android'
    : /ipad/.test(s)
    ? 'iPadOS'
    : /iphone|ipod/.test(s)
    ? 'iOS'
    : /windows/.test(s)
    ? 'Windows'
    : /macintosh|mac os x/.test(s)
    ? 'macOS'
    : /linux/.test(s)
    ? 'Linux'
    : 'Other';
  const browser = /samsungbrowser/.test(s)
    ? 'Samsung Internet'
    : /edg\//.test(s)
    ? 'Edge'
    : /opr\/|opera/.test(s)
    ? 'Opera'
    : /firefox|fxios/.test(s)
    ? 'Firefox'
    : /chrome|crios/.test(s)
    ? 'Chrome'
    : /safari/.test(s)
    ? 'Safari'
    : 'Browser';
  return `${os} · ${browser}`;
}

function sanitizeFileSlug(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'app';
}

interface RawApkReleaseRow {
  id: string;
  app_name: string;
  version_name: string;
  version_code: number;
  min_android_version: string;
  release_notes: string;
  original_file_name: string | null;
  stored_file_name: string | null;
  file_size_bytes: number;
  sha256: string | null;
  external_url: string | null;
  icon_file_name: string | null;
  icon_mime: string | null;
  is_approved: number;
  is_active: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  download_count?: number;
}

function mapReleaseRow(row: RawApkReleaseRow): ApkReleaseDTO {
  const hasLocalFile = Boolean(row.stored_file_name && safeResolveStorageFile(row.stored_file_name));
  const hasIcon = Boolean(row.icon_file_name && safeResolveStorageFile(row.icon_file_name));
  const isExternal = !hasLocalFile && Boolean(row.external_url);
  const downloadUrl = hasLocalFile
    ? `/api/apk/download/${encodeURIComponent(row.id)}`
    : row.external_url
    ? `/api/apk/download/${encodeURIComponent(row.id)}`
    : null;
  return {
    id: row.id,
    appName: row.app_name,
    versionName: row.version_name,
    versionCode: Number(row.version_code) || 1,
    minAndroidVersion: row.min_android_version || 'Android 7.0+',
    releaseNotes: row.release_notes || '',
    originalFileName: row.original_file_name || null,
    fileSizeBytes: Number(row.file_size_bytes) || 0,
    sha256: row.sha256 || null,
    externalUrl: row.external_url || null,
    hasLocalFile,
    hasIcon,
    iconUrl: hasIcon ? `/api/apk/icon/${encodeURIComponent(row.id)}` : null,
    downloadUrl,
    isExternal,
    isApproved: Number(row.is_approved) === 1,
    isActive: Number(row.is_active) === 1,
    downloadCount: Number(row.download_count ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function initApkSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS apk_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      enabled INTEGER NOT NULL DEFAULT 1,
      app_name TEXT NOT NULL DEFAULT 'UMMAH CONNECT',
      banner_message TEXT NOT NULL DEFAULT 'Install our app for a faster and better experience.',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS apk_releases (
      id TEXT PRIMARY KEY,
      app_name TEXT NOT NULL,
      version_name TEXT NOT NULL,
      version_code INTEGER NOT NULL DEFAULT 1,
      min_android_version TEXT NOT NULL DEFAULT 'Android 7.0+',
      release_notes TEXT NOT NULL DEFAULT '',
      original_file_name TEXT,
      stored_file_name TEXT,
      file_size_bytes INTEGER NOT NULL DEFAULT 0,
      sha256 TEXT,
      external_url TEXT,
      icon_file_name TEXT,
      icon_mime TEXT,
      is_approved INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 0,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS apk_downloads (
      id TEXT PRIMARY KEY,
      release_id TEXT,
      version_name TEXT NOT NULL DEFAULT 'unknown',
      device_category TEXT NOT NULL DEFAULT 'other',
      client_label TEXT NOT NULL DEFAULT 'Browser',
      channel TEXT NOT NULL DEFAULT 'apk_direct',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_apk_releases_active ON apk_releases(is_active, is_approved, version_code DESC);
    CREATE INDEX IF NOT EXISTS idx_apk_downloads_created ON apk_downloads(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_apk_downloads_release ON apk_downloads(release_id);
  `);

  const now = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO apk_settings (id, enabled, app_name, banner_message, updated_at)
     VALUES (1, 1, 'UMMAH CONNECT', 'Install our app for a faster and better experience.', ?)`
  ).run(now);
}

function getApkSettings(db: DatabaseSync): ApkSettingsDTO {
  const row = db
    .prepare('SELECT enabled, app_name, banner_message, updated_at FROM apk_settings WHERE id = 1')
    .get() as { enabled: number; app_name: string; banner_message: string; updated_at: string } | undefined;
  if (!row) {
    return {
      enabled: true,
      appName: 'UMMAH CONNECT',
      bannerMessage: 'Install our app for a faster and better experience.',
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    enabled: Number(row.enabled) === 1,
    appName: row.app_name,
    bannerMessage: row.banner_message,
    updatedAt: row.updated_at,
  };
}

function getActiveRelease(db: DatabaseSync): RawApkReleaseRow | null {
  const active = db
    .prepare(
      `SELECT r.*, (SELECT COUNT(*) FROM apk_downloads d WHERE d.release_id = r.id) AS download_count
       FROM apk_releases r
       WHERE r.is_approved = 1 AND r.is_active = 1
         AND (r.stored_file_name IS NOT NULL OR r.external_url IS NOT NULL)
       ORDER BY r.version_code DESC, r.updated_at DESC
       LIMIT 1`
    )
    .get() as RawApkReleaseRow | undefined;
  if (active) return active;

  const fallback = db
    .prepare(
      `SELECT r.*, (SELECT COUNT(*) FROM apk_downloads d WHERE d.release_id = r.id) AS download_count
       FROM apk_releases r
       WHERE r.is_approved = 1
         AND (r.stored_file_name IS NOT NULL OR r.external_url IS NOT NULL)
       ORDER BY r.version_code DESC, r.updated_at DESC
       LIMIT 1`
    )
    .get() as RawApkReleaseRow | undefined;
  return fallback ?? null;
}

function recordDownloadEvent(
  db: DatabaseSync,
  input: {
    releaseId: string | null;
    versionName: string;
    deviceCategory: string;
    clientLabel: string;
    channel: string;
  }
): void {
  const safeCategory = VALID_DEVICE_CATEGORIES.has(input.deviceCategory) ? input.deviceCategory : 'other';
  const safeChannel = VALID_CHANNELS.has(input.channel) ? input.channel : 'apk_direct';
  db.prepare(
    `INSERT INTO apk_downloads (id, release_id, version_name, device_category, client_label, channel, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    `dl_${crypto.randomUUID()}`,
    input.releaseId,
    input.versionName.slice(0, 40) || 'web',
    safeCategory,
    input.clientLabel.slice(0, 60) || 'Browser',
    safeChannel,
    new Date().toISOString()
  );
}

function deleteStoredFileQuietly(fileName: string | null | undefined): void {
  if (!fileName) return;
  const full = safeResolveStorageFile(fileName);
  if (!full) return;
  try {
    if (fs.existsSync(full)) fs.unlinkSync(full);
  } catch {
    // ignore cleanup failure
  }
}

export function registerApkDistributionRoutes(
  app: express.Express,
  deps: { db: DatabaseSync; requireAdmin: RequireAdminFn }
): void {
  const { db, requireAdmin } = deps;
  ensureStorageDir();
  initApkSchema(db);

  // PUBLIC: Latest approved APK release & banner settings
  app.get('/api/apk/latest', (_req, res) => {
    try {
      const settings = getApkSettings(db);
      const active = getActiveRelease(db);
      const totalRow = db
        .prepare("SELECT COUNT(*) AS cnt FROM apk_downloads WHERE channel IN ('apk_direct', 'apk_external')")
        .get() as { cnt: number };

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        enabled: settings.enabled,
        appName: settings.appName,
        bannerMessage: settings.bannerMessage,
        hasRelease: Boolean(active),
        latest: active ? mapReleaseRow(active) : null,
        totalDownloads: Number(totalRow?.cnt ?? 0),
      });
    } catch {
      res.status(500).json({ error: 'Unable to load app installation info.' });
    }
  });

  // PUBLIC: Anonymous install/download tracking (zero PII)
  app.post('/api/apk/track', (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const ua = String(req.headers['user-agent'] ?? '');
      const rawCat = typeof body['deviceCategory'] === 'string' ? body['deviceCategory'].trim().toLowerCase() : '';
      const deviceCategory = VALID_DEVICE_CATEGORIES.has(rawCat) ? rawCat : inferDeviceCategoryFromUa(ua);
      const rawChannel = typeof body['channel'] === 'string' ? body['channel'].trim().toLowerCase() : 'pwa_web';
      const channel = VALID_CHANNELS.has(rawChannel) ? rawChannel : 'pwa_web';
      const releaseId =
        typeof body['releaseId'] === 'string' && RELEASE_ID_RE.test(body['releaseId'])
          ? body['releaseId']
          : null;

      let versionName = channel === 'pwa_web' ? 'PWA' : 'unknown';
      if (releaseId) {
        const rel = db
          .prepare('SELECT version_name FROM apk_releases WHERE id = ? LIMIT 1')
          .get(releaseId) as { version_name: string } | undefined;
        if (rel) versionName = rel.version_name;
      }

      const clientLabel =
        typeof body['clientLabel'] === 'string' && body['clientLabel'].trim()
          ? body['clientLabel'].trim().slice(0, 60)
          : inferOsBrowserLabel(ua);

      recordDownloadEvent(db, {
        releaseId,
        versionName,
        deviceCategory,
        clientLabel,
        channel,
      });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to record install event.' });
    }
  });

  // PUBLIC: Serve APK icon safely
  app.get('/api/apk/icon/:id', (req, res) => {
    const id = String(req.params['id'] ?? '');
    if (!RELEASE_ID_RE.test(id)) {
      res.status(400).end();
      return;
    }
    const row = db
      .prepare('SELECT icon_file_name, icon_mime FROM apk_releases WHERE id = ? LIMIT 1')
      .get(id) as { icon_file_name: string | null; icon_mime: string | null } | undefined;
    if (!row?.icon_file_name) {
      res.status(404).end();
      return;
    }
    const full = safeResolveStorageFile(row.icon_file_name);
    if (!full || !fs.existsSync(full)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', row.icon_mime || 'image/png');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    fs.createReadStream(full).pipe(res);
  });

  // PUBLIC: Resumable streaming APK download (HTTP Range support for Nigerian mobile networks)
  app.get('/api/apk/download/:id', (req, res) => {
    const id = String(req.params['id'] ?? '');
    if (!RELEASE_ID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid release identifier.' });
      return;
    }
    const row = db
      .prepare('SELECT * FROM apk_releases WHERE id = ? AND is_approved = 1 LIMIT 1')
      .get(id) as RawApkReleaseRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'APK release not found or not approved.' });
      return;
    }

    const ua = String(req.headers['user-agent'] ?? '');
    const rangeHeader = req.headers.range;
    const shouldCount = !rangeHeader || /^bytes=0-/.test(rangeHeader);

    if (row.stored_file_name) {
      const fullPath = safeResolveStorageFile(row.stored_file_name);
      if (!fullPath || !fs.existsSync(fullPath)) {
        res.status(404).json({ error: 'Stored APK file is missing.' });
        return;
      }

      const stat = fs.statSync(fullPath);
      const total = stat.size;
      const slug = sanitizeFileSlug(`${row.app_name}-v${row.version_name}`);
      const downloadName = `${slug}.apk`;

      if (shouldCount && req.query['count'] !== '0') {
        recordDownloadEvent(db, {
          releaseId: row.id,
          versionName: row.version_name,
          deviceCategory: inferDeviceCategoryFromUa(ua),
          clientLabel: inferOsBrowserLabel(ua),
          channel: 'apk_direct',
        });
      }

      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-transform, public, max-age=300');
      if (row.sha256) {
        res.setHeader('X-Checksum-SHA256', row.sha256);
      }

      if (rangeHeader) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
        if (!match) {
          res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
          return;
        }
        const start = match[1] ? Number(match[1]) : 0;
        const end = match[2] ? Number(match[2]) : total - 1;
        if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end >= total || start > end) {
          res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
          return;
        }
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(end - start + 1));
        fs.createReadStream(fullPath, { start, end }).pipe(res);
        return;
      }

      res.setHeader('Content-Length', String(total));
      fs.createReadStream(fullPath).pipe(res);
      return;
    }

    if (row.external_url) {
      const safeUrl = validateHttpsDownloadUrl(row.external_url);
      if (!safeUrl) {
        res.status(400).json({ error: 'Configured download link is not a valid HTTPS URL.' });
        return;
      }
      if (shouldCount && req.query['count'] !== '0') {
        recordDownloadEvent(db, {
          releaseId: row.id,
          versionName: row.version_name,
          deviceCategory: inferDeviceCategoryFromUa(ua),
          clientLabel: inferOsBrowserLabel(ua),
          channel: 'apk_external',
        });
      }
      res.redirect(302, safeUrl);
      return;
    }

    res.status(404).json({ error: 'No APK file or HTTPS download link is attached to this release yet.' });
  });

  // ADMIN: Overview (settings, all releases, analytics & charts, anonymous history)
  app.get('/api/admin/apk/overview', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    try {
      const settings = getApkSettings(db);
      const releases = (
        db
          .prepare(
            `SELECT r.*, (SELECT COUNT(*) FROM apk_downloads d WHERE d.release_id = r.id) AS download_count
             FROM apk_releases r
             ORDER BY r.is_active DESC, r.version_code DESC, r.updated_at DESC`
          )
          .all() as unknown as RawApkReleaseRow[]
      ).map(mapReleaseRow);

      const now = Date.now();
      const dayAgo = new Date(now - 24 * 60 * 60 * 1000).toISOString();
      const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
      const monthAgo = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();

      const apkFilter = "channel IN ('apk_direct', 'apk_external')";
      const totalApk = (
        db.prepare(`SELECT COUNT(*) AS cnt FROM apk_downloads WHERE ${apkFilter}`).get() as { cnt: number }
      ).cnt;
      const dailyApk = (
        db
          .prepare(`SELECT COUNT(*) AS cnt FROM apk_downloads WHERE ${apkFilter} AND created_at >= ?`)
          .get(dayAgo) as { cnt: number }
      ).cnt;
      const weeklyApk = (
        db
          .prepare(`SELECT COUNT(*) AS cnt FROM apk_downloads WHERE ${apkFilter} AND created_at >= ?`)
          .get(weekAgo) as { cnt: number }
      ).cnt;
      const monthlyApk = (
        db
          .prepare(`SELECT COUNT(*) AS cnt FROM apk_downloads WHERE ${apkFilter} AND created_at >= ?`)
          .get(monthAgo) as { cnt: number }
      ).cnt;
      const totalPwa = (
        db.prepare("SELECT COUNT(*) AS cnt FROM apk_downloads WHERE channel = 'pwa_web'").get() as {
          cnt: number;
        }
      ).cnt;

      const byDeviceRows = db
        .prepare(
          `SELECT device_category, COUNT(*) AS cnt
           FROM apk_downloads
           GROUP BY device_category
           ORDER BY cnt DESC`
        )
        .all() as Array<{ device_category: string; cnt: number }>;

      const byVersionRows = db
        .prepare(
          `SELECT version_name, COUNT(*) AS cnt
           FROM apk_downloads
           WHERE ${apkFilter}
           GROUP BY version_name
           ORDER BY cnt DESC
           LIMIT 10`
        )
        .all() as Array<{ version_name: string; cnt: number }>;

      // Build 14-day daily chart series
      const fourteenDaysAgo = new Date(now - 13 * 24 * 60 * 60 * 1000);
      fourteenDaysAgo.setUTCHours(0, 0, 0, 0);
      const rawDaily = db
        .prepare(
          `SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS cnt
           FROM apk_downloads
           WHERE ${apkFilter} AND created_at >= ?
           GROUP BY day`
        )
        .all(fourteenDaysAgo.toISOString()) as Array<{ day: string; cnt: number }>;
      const dailyMap = new Map(rawDaily.map((r) => [r.day, Number(r.cnt)]));
      const dailySeries: Array<{ date: string; label: string; downloads: number }> = [];
      for (let i = 13; i >= 0; i -= 1) {
        const d = new Date(now - i * 24 * 60 * 60 * 1000);
        const key = d.toISOString().slice(0, 10);
        dailySeries.push({
          date: key,
          label: `${d.getUTCMonth() + 1}/${d.getUTCDate()}`,
          downloads: dailyMap.get(key) ?? 0,
        });
      }

      const recentHistory = db
        .prepare(
          `SELECT id, release_id, version_name, device_category, client_label, channel, created_at
           FROM apk_downloads
           ORDER BY created_at DESC
           LIMIT 50`
        )
        .all() as Array<{
        id: string;
        release_id: string | null;
        version_name: string;
        device_category: string;
        client_label: string;
        channel: string;
        created_at: string;
      }>;

      res.json({
        settings,
        releases,
        analytics: {
          totalApkDownloads: Number(totalApk),
          dailyDownloads: Number(dailyApk),
          weeklyDownloads: Number(weeklyApk),
          monthlyDownloads: Number(monthlyApk),
          totalPwaInstalls: Number(totalPwa),
          dailySeries,
          byDevice: byDeviceRows.map((r) => ({
            device: r.device_category,
            count: Number(r.cnt),
          })),
          byVersion: byVersionRows.map((r) => ({
            version: r.version_name,
            count: Number(r.cnt),
          })),
          recentHistory: recentHistory.map((h) => ({
            id: h.id,
            releaseId: h.release_id,
            versionName: h.version_name,
            deviceCategory: h.device_category,
            clientLabel: h.client_label,
            channel: h.channel,
            createdAt: h.created_at,
          })),
        },
      });
    } catch {
      res.status(500).json({ error: 'Unable to load APK analytics overview.' });
    }
  });

  // ADMIN: Update global install bar settings
  app.patch('/api/admin/apk/settings', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    try {
      const current = getApkSettings(db);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const enabled = typeof body['enabled'] === 'boolean' ? body['enabled'] : current.enabled;
      const appName =
        typeof body['appName'] === 'string' && body['appName'].trim()
          ? body['appName'].trim().slice(0, 80)
          : current.appName;
      const bannerMessage =
        typeof body['bannerMessage'] === 'string' && body['bannerMessage'].trim()
          ? body['bannerMessage'].trim().slice(0, 180)
          : current.bannerMessage;
      const now = new Date().toISOString();

      db.prepare(
        `UPDATE apk_settings SET enabled = ?, app_name = ?, banner_message = ?, updated_at = ? WHERE id = 1`
      ).run(enabled ? 1 : 0, appName, bannerMessage, now);

      res.json({ ok: true, settings: getApkSettings(db) });
    } catch {
      res.status(500).json({ error: 'Unable to update APK installation settings.' });
    }
  });

  // ADMIN: Create APK release metadata
  app.post('/api/admin/apk/releases', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const appName = typeof body['appName'] === 'string' ? body['appName'].trim().slice(0, 80) : 'UMMAH CONNECT';
      const versionName = typeof body['versionName'] === 'string' ? body['versionName'].trim().slice(0, 30) : '';
      const versionCode = Number(body['versionCode']);
      const minAndroidVersion =
        typeof body['minAndroidVersion'] === 'string' && body['minAndroidVersion'].trim()
          ? body['minAndroidVersion'].trim().slice(0, 40)
          : 'Android 7.0+';
      const releaseNotes = typeof body['releaseNotes'] === 'string' ? body['releaseNotes'].trim().slice(0, 2000) : '';
      const rawExternalUrl = typeof body['externalUrl'] === 'string' ? body['externalUrl'].trim() : '';
      const rawSha256 = typeof body['sha256'] === 'string' ? body['sha256'].trim().toLowerCase() : '';
      const isApproved = body['isApproved'] !== false;
      const makeActive = body['makeActive'] === true;

      if (!versionName) {
        res.status(400).json({ error: 'Version number (e.g. 1.0.0) is required.' });
        return;
      }
      if (!Number.isInteger(versionCode) || versionCode < 1 || versionCode > 1_000_000) {
        res.status(400).json({ error: 'Version code must be a positive integer.' });
        return;
      }
      let externalUrl: string | null = null;
      if (rawExternalUrl) {
        externalUrl = validateHttpsDownloadUrl(rawExternalUrl);
        if (!externalUrl) {
          res.status(400).json({
            error: 'External APK download link must be a valid public HTTPS URL (http:// and private network links are blocked).',
          });
          return;
        }
      }
      let sha256: string | null = null;
      if (rawSha256) {
        if (!SHA256_RE.test(rawSha256)) {
          res.status(400).json({ error: 'SHA-256 checksum must be exactly 64 hexadecimal characters.' });
          return;
        }
        sha256 = rawSha256;
      }

      const fileSizeBytes =
        typeof body['fileSizeBytes'] === 'number' && Number.isFinite(body['fileSizeBytes']) && body['fileSizeBytes'] >= 0
          ? Math.round(body['fileSizeBytes'])
          : 0;

      const id = `rel_${crypto.randomUUID()}`;
      const now = new Date().toISOString();

      if (makeActive && isApproved) {
        db.prepare('UPDATE apk_releases SET is_active = 0').run();
      }

      db.prepare(
        `INSERT INTO apk_releases (
          id, app_name, version_name, version_code, min_android_version, release_notes,
          external_url, file_size_bytes, sha256, is_approved, is_active, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        appName || 'UMMAH CONNECT',
        versionName,
        versionCode,
        minAndroidVersion,
        releaseNotes,
        externalUrl,
        fileSizeBytes,
        sha256,
        isApproved ? 1 : 0,
        makeActive && isApproved ? 1 : 0,
        admin.user.id,
        now,
        now
      );

      const created = db
        .prepare(
          `SELECT r.*, 0 AS download_count FROM apk_releases r WHERE r.id = ? LIMIT 1`
        )
        .get(id) as unknown as RawApkReleaseRow;

      res.status(201).json({ ok: true, release: mapReleaseRow(created) });
    } catch {
      res.status(500).json({ error: 'Unable to create APK release.' });
    }
  });

  // ADMIN: Update release metadata / approve / set active
  app.patch('/api/admin/apk/releases/:id', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const id = String(req.params['id'] ?? '');
    if (!RELEASE_ID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid release identifier.' });
      return;
    }
    const existing = db.prepare('SELECT * FROM apk_releases WHERE id = ? LIMIT 1').get(id) as
      | RawApkReleaseRow
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'APK release not found.' });
      return;
    }

    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const appName =
        typeof body['appName'] === 'string' && body['appName'].trim()
          ? body['appName'].trim().slice(0, 80)
          : existing.app_name;
      const versionName =
        typeof body['versionName'] === 'string' && body['versionName'].trim()
          ? body['versionName'].trim().slice(0, 30)
          : existing.version_name;
      const versionCode =
        body['versionCode'] !== undefined ? Number(body['versionCode']) : Number(existing.version_code);
      if (!Number.isInteger(versionCode) || versionCode < 1 || versionCode > 1_000_000) {
        res.status(400).json({ error: 'Version code must be a positive integer.' });
        return;
      }
      const minAndroidVersion =
        typeof body['minAndroidVersion'] === 'string' && body['minAndroidVersion'].trim()
          ? body['minAndroidVersion'].trim().slice(0, 40)
          : existing.min_android_version;
      const releaseNotes =
        typeof body['releaseNotes'] === 'string'
          ? body['releaseNotes'].trim().slice(0, 2000)
          : existing.release_notes;

      let externalUrl = existing.external_url;
      if (body['externalUrl'] !== undefined) {
        const raw = typeof body['externalUrl'] === 'string' ? body['externalUrl'].trim() : '';
        if (!raw) {
          externalUrl = null;
        } else {
          const valid = validateHttpsDownloadUrl(raw);
          if (!valid) {
            res.status(400).json({ error: 'External download link must be a valid public HTTPS URL.' });
            return;
          }
          externalUrl = valid;
        }
      }

      let sha256 = existing.sha256;
      if (body['sha256'] !== undefined && !existing.stored_file_name) {
        const raw = typeof body['sha256'] === 'string' ? body['sha256'].trim().toLowerCase() : '';
        if (!raw) {
          sha256 = null;
        } else if (!SHA256_RE.test(raw)) {
          res.status(400).json({ error: 'SHA-256 checksum must be 64 hexadecimal characters.' });
          return;
        } else {
          sha256 = raw;
        }
      }

      const isApproved =
        typeof body['isApproved'] === 'boolean' ? body['isApproved'] : Number(existing.is_approved) === 1;
      const makeActive =
        typeof body['isActive'] === 'boolean' ? body['isActive'] : Number(existing.is_active) === 1;

      if (makeActive && isApproved) {
        db.prepare('UPDATE apk_releases SET is_active = 0 WHERE id != ?').run(id);
      }

      const now = new Date().toISOString();
      db.prepare(
        `UPDATE apk_releases
         SET app_name = ?, version_name = ?, version_code = ?, min_android_version = ?,
             release_notes = ?, external_url = ?, sha256 = ?, is_approved = ?, is_active = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        appName,
        versionName,
        versionCode,
        minAndroidVersion,
        releaseNotes,
        externalUrl,
        sha256,
        isApproved ? 1 : 0,
        makeActive && isApproved ? 1 : 0,
        now,
        id
      );

      const updated = db
        .prepare(
          `SELECT r.*, (SELECT COUNT(*) FROM apk_downloads d WHERE d.release_id = r.id) AS download_count
           FROM apk_releases r WHERE r.id = ? LIMIT 1`
        )
        .get(id) as unknown as RawApkReleaseRow;
      res.json({ ok: true, release: mapReleaseRow(updated) });
    } catch {
      res.status(500).json({ error: 'Unable to update APK release.' });
    }
  });

  // ADMIN: Stream raw APK binary upload (validates ZIP/APK magic bytes, computes real SHA-256)
  app.put('/api/admin/apk/releases/:id/file', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const id = String(req.params['id'] ?? '');
    if (!RELEASE_ID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid release identifier.' });
      return;
    }
    const existing = db.prepare('SELECT * FROM apk_releases WHERE id = ? LIMIT 1').get(id) as
      | RawApkReleaseRow
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'APK release not found.' });
      return;
    }

    const rawOrigName = String(req.headers['x-file-name'] ?? 'app.apk');
    const origName = path.basename(decodeURIComponent(rawOrigName)).slice(0, 120);
    if (!origName.toLowerCase().endsWith('.apk')) {
      res.status(400).json({ error: 'Only .apk files are allowed.' });
      return;
    }

    ensureStorageDir();
    const tempName = `tmp_${crypto.randomUUID()}.apk`;
    const finalName = `apk_${crypto.randomUUID()}.apk`;
    const tempPath = safeResolveStorageFile(tempName);
    const finalPath = safeResolveStorageFile(finalName);
    if (!tempPath || !finalPath) {
      res.status(500).json({ error: 'Unable to prepare secure APK storage path.' });
      return;
    }

    const writeStream = fs.createWriteStream(tempPath, { flags: 'wx' });
    const hasher = crypto.createHash('sha256');
    let totalBytes = 0;
    let firstChunk = Buffer.alloc(0);
    let aborted = false;

    const fail = (status: number, message: string) => {
      if (aborted) return;
      aborted = true;
      req.unpipe(writeStream);
      writeStream.destroy();
      try {
        if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
      } catch {
        // ignore
      }
      if (!res.headersSent) {
        res.status(status).json({ error: message });
      }
    };

    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_APK_BYTES) {
        fail(413, 'APK file exceeds the maximum allowed size of 250 MB.');
        req.destroy();
        return;
      }
      if (firstChunk.length < 4) {
        const needed = 4 - firstChunk.length;
        firstChunk = Buffer.concat([firstChunk, chunk.subarray(0, needed)]);
      }
      hasher.update(chunk);
      if (!writeStream.write(chunk)) {
        req.pause();
        writeStream.once('drain', () => req.resume());
      }
    });

    req.on('error', () => {
      fail(400, 'Upload interrupted before completion.');
    });

    req.on('end', () => {
      if (aborted) return;
      if (totalBytes < 1024 || !isZipMagic(firstChunk)) {
        fail(400, 'Invalid APK file. Uploaded binary must be a valid signed Android APK archive.');
        return;
      }
      writeStream.end(() => {
        if (aborted) return;
        try {
          fs.renameSync(tempPath, finalPath);
          const sha256 = hasher.digest('hex');
          const oldFile = existing.stored_file_name;
          const now = new Date().toISOString();
          const makeActive = req.headers['x-make-active'] === '1' && Number(existing.is_approved) === 1;

          if (makeActive) {
            db.prepare('UPDATE apk_releases SET is_active = 0 WHERE id != ?').run(id);
          }

          db.prepare(
            `UPDATE apk_releases
             SET original_file_name = ?, stored_file_name = ?, file_size_bytes = ?, sha256 = ?,
                 is_active = CASE WHEN ? = 1 THEN 1 ELSE is_active END, updated_at = ?
             WHERE id = ?`
          ).run(origName, finalName, totalBytes, sha256, makeActive ? 1 : 0, now, id);

          if (oldFile && oldFile !== finalName) {
            deleteStoredFileQuietly(oldFile);
          }

          const updated = db
            .prepare(
              `SELECT r.*, (SELECT COUNT(*) FROM apk_downloads d WHERE d.release_id = r.id) AS download_count
               FROM apk_releases r WHERE r.id = ? LIMIT 1`
            )
            .get(id) as unknown as RawApkReleaseRow;
          res.json({ ok: true, release: mapReleaseRow(updated) });
        } catch {
          fail(500, 'Failed to finalize APK upload.');
        }
      });
    });

    writeStream.on('error', () => {
      fail(500, 'Storage write error while saving APK.');
    });
  });

  // ADMIN: Stream raw icon upload (PNG/JPG/WEBP, max 2 MB)
  app.put('/api/admin/apk/releases/:id/icon', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const id = String(req.params['id'] ?? '');
    if (!RELEASE_ID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid release identifier.' });
      return;
    }
    const existing = db.prepare('SELECT * FROM apk_releases WHERE id = ? LIMIT 1').get(id) as
      | RawApkReleaseRow
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'APK release not found.' });
      return;
    }

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let aborted = false;

    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_ICON_BYTES) {
        aborted = true;
        if (!res.headersSent) {
          res.status(413).json({ error: 'Icon image must be 2 MB or smaller.' });
        }
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (aborted) return;
      const buf = Buffer.concat(chunks);
      const detected = detectImageMime(buf);
      if (!detected) {
        res.status(400).json({ error: 'Icon must be a valid PNG, JPEG, or WebP image.' });
        return;
      }
      try {
        ensureStorageDir();
        const fileName = `icon_${crypto.randomUUID()}.${detected.ext}`;
        const full = safeResolveStorageFile(fileName);
        if (!full) {
          res.status(500).json({ error: 'Unable to save icon safely.' });
          return;
        }
        fs.writeFileSync(full, buf);
        const oldIcon = existing.icon_file_name;
        db.prepare('UPDATE apk_releases SET icon_file_name = ?, icon_mime = ?, updated_at = ? WHERE id = ?').run(
          fileName,
          detected.mime,
          new Date().toISOString(),
          id
        );
        if (oldIcon && oldIcon !== fileName) {
          deleteStoredFileQuietly(oldIcon);
        }
        const updated = db
          .prepare(
            `SELECT r.*, (SELECT COUNT(*) FROM apk_downloads d WHERE d.release_id = r.id) AS download_count
             FROM apk_releases r WHERE r.id = ? LIMIT 1`
          )
          .get(id) as unknown as RawApkReleaseRow;
        res.json({ ok: true, release: mapReleaseRow(updated) });
      } catch {
        res.status(500).json({ error: 'Failed to store icon image.' });
      }
    });
  });

  // ADMIN: Delete release and clean up stored binaries
  app.delete('/api/admin/apk/releases/:id', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const id = String(req.params['id'] ?? '');
    if (!RELEASE_ID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid release identifier.' });
      return;
    }
    const existing = db.prepare('SELECT * FROM apk_releases WHERE id = ? LIMIT 1').get(id) as
      | RawApkReleaseRow
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'APK release not found.' });
      return;
    }
    deleteStoredFileQuietly(existing.stored_file_name);
    deleteStoredFileQuietly(existing.icon_file_name);
    db.prepare('DELETE FROM apk_releases WHERE id = ?').run(id);
    res.json({ ok: true });
  });
}
