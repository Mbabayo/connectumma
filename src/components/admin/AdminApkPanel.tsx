import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { formatFileSize } from '../../lib/deviceDetect';
import { AndroidIcon, type PublicApkRelease } from '../SmartInstallModal';

interface ApkSettings {
  enabled: boolean;
  appName: string;
  bannerMessage: string;
  updatedAt: string;
}

interface ApkAnalytics {
  totalApkDownloads: number;
  dailyDownloads: number;
  weeklyDownloads: number;
  monthlyDownloads: number;
  totalPwaInstalls: number;
  dailySeries: Array<{ date: string; label: string; downloads: number }>;
  byDevice: Array<{ device: string; count: number }>;
  byVersion: Array<{ version: string; count: number }>;
  recentHistory: Array<{
    id: string;
    releaseId: string | null;
    versionName: string;
    deviceCategory: string;
    clientLabel: string;
    channel: string;
    createdAt: string;
  }>;
}

interface AdminApkOverview {
  settings: ApkSettings;
  releases: PublicApkRelease[];
  analytics: ApkAnalytics;
}

function uploadBinaryWithProgress(params: {
  url: string;
  token: string;
  file: File;
  headers?: Record<string, string>;
  onProgress?: (pct: number) => void;
}): Promise<{ ok: boolean; error?: string; release?: PublicApkRelease }> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', params.url, true);
    xhr.setRequestHeader('Authorization', `Bearer ${params.token}`);
    xhr.setRequestHeader('Content-Type', params.file.type || 'application/octet-stream');
    if (params.headers) {
      for (const [k, v] of Object.entries(params.headers)) {
        xhr.setRequestHeader(k, v);
      }
    }
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        params.onProgress?.(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
      }
    };
    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText || '{}') as {
          ok?: boolean;
          error?: string;
          release?: PublicApkRelease;
        };
        if (xhr.status >= 200 && xhr.status < 300 && json.ok) {
          resolve({ ok: true, release: json.release });
        } else {
          resolve({ ok: false, error: json.error || `Upload failed (${xhr.status}).` });
        }
      } catch {
        resolve({ ok: false, error: `Upload failed (${xhr.status}).` });
      }
    };
    xhr.onerror = () => resolve({ ok: false, error: 'Network error during file upload.' });
    xhr.send(params.file);
  });
}

export function AdminApkPanel() {
  const { sqlToken, sqlSessionLoading, retryFirebaseSqlSync, user, showToast } = useApp();

  const [overview, setOverview] = useState<AdminApkOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [serverUnavailable, setServerUnavailable] = useState(false);

  // Settings form state
  const [enabled, setEnabled] = useState(true);
  const [appName, setAppName] = useState('UMMAH CONNECT');
  const [bannerMessage, setBannerMessage] = useState('Install our app for a faster and better experience.');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // New Release form state
  const [relAppName, setRelAppName] = useState('UMMAH CONNECT');
  const [versionName, setVersionName] = useState('');
  const [versionCode, setVersionCode] = useState('1');
  const [minAndroid, setMinAndroid] = useState('Android 7.0+');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [manualSha256, setManualSha256] = useState('');
  const [makeActive, setMakeActive] = useState(true);
  const [apkFile, setApkFile] = useState<File | null>(null);
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [busyReleaseId, setBusyReleaseId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    if (!sqlToken) return;
    setLoading(true);
    setErrorMsg(null);
    setServerUnavailable(false);
    try {
      const res = await fetch('/api/admin/apk/overview', {
        headers: { Authorization: `Bearer ${sqlToken}` },
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.status === 404 || res.status === 405 || !ct.includes('application/json')) {
        setServerUnavailable(true);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as Partial<AdminApkOverview> & { error?: string };
      if (!res.ok || !data.settings || !data.releases || !data.analytics) {
        setErrorMsg(data.error || 'Unable to load APK distribution dashboard.');
        return;
      }
      setOverview(data as AdminApkOverview);
      setEnabled(data.settings.enabled);
      setAppName(data.settings.appName);
      setBannerMessage(data.settings.bannerMessage);
      const maxCode = data.releases.reduce((m, r) => Math.max(m, r.versionCode || 0), 0);
      setVersionCode((prev) => (prev === '1' || !prev ? String(maxCode + 1) : prev));
    } catch {
      setErrorMsg('Unable to reach server for APK management.');
    } finally {
      setLoading(false);
    }
  }, [sqlToken]);

  useEffect(() => {
    if (sqlToken) {
      void loadOverview();
    }
  }, [sqlToken, loadOverview]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sqlToken) {
      setSettingsMsg({ type: 'err', text: 'Admin session not connected yet. Click Reconnect Admin Session above.' });
      return;
    }
    setSavingSettings(true);
    setSettingsMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/apk/settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sqlToken}`,
        },
        body: JSON.stringify({ enabled, appName, bannerMessage }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        const msg = data.error || 'Failed to save install banner settings.';
        setSettingsMsg({ type: 'err', text: msg });
        setErrorMsg(msg);
        return;
      }
      setSettingsMsg({ type: 'ok', text: 'Banner settings saved!' });
      showToast('Install banner settings updated');
      window.dispatchEvent(new CustomEvent('uc:apk-settings-updated'));
      await loadOverview();
    } catch {
      const msg = 'Unable to save settings right now.';
      setSettingsMsg({ type: 'err', text: msg });
      setErrorMsg(msg);
    } finally {
      setSavingSettings(false);
    }
  };

  const handlePublishRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sqlToken) return;
    if (!apkFile && !externalUrl.trim()) {
      setErrorMsg('Please upload an .apk file or enter an official HTTPS APK download link.');
      return;
    }
    if (apkFile && !apkFile.name.toLowerCase().endsWith('.apk')) {
      setErrorMsg('Selected file must end with .apk.');
      return;
    }

    setUploading(true);
    setUploadPct(0);
    setErrorMsg(null);

    try {
      const createRes = await fetch('/api/admin/apk/releases', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sqlToken}`,
        },
        body: JSON.stringify({
          appName: relAppName.trim() || 'UMMAH CONNECT',
          versionName: versionName.trim(),
          versionCode: Number(versionCode),
          minAndroidVersion: minAndroid.trim() || 'Android 7.0+',
          releaseNotes: releaseNotes.trim(),
          externalUrl: externalUrl.trim() || undefined,
          sha256: manualSha256.trim() || undefined,
          isApproved: true,
          makeActive: !apkFile && makeActive,
        }),
      });
      const created = (await createRes.json().catch(() => ({}))) as {
        ok?: boolean;
        release?: PublicApkRelease;
        error?: string;
      };
      if (!createRes.ok || !created.ok || !created.release) {
        setErrorMsg(created.error || 'Could not create APK release record.');
        return;
      }

      const relId = created.release.id;

      if (apkFile) {
        const upRes = await uploadBinaryWithProgress({
          url: `/api/admin/apk/releases/${encodeURIComponent(relId)}/file`,
          token: sqlToken,
          file: apkFile,
          headers: {
            'X-File-Name': encodeURIComponent(apkFile.name),
            'X-Make-Active': makeActive ? '1' : '0',
          },
          onProgress: (pct) => setUploadPct(pct),
        });
        if (!upRes.ok) {
          setErrorMsg(upRes.error || 'APK binary upload failed.');
          // Clean up empty draft record if binary failed and no external link exists
          if (!externalUrl.trim()) {
            await fetch(`/api/admin/apk/releases/${encodeURIComponent(relId)}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${sqlToken}` },
            }).catch(() => undefined);
          }
          return;
        }
      }

      if (iconFile) {
        await uploadBinaryWithProgress({
          url: `/api/admin/apk/releases/${encodeURIComponent(relId)}/icon`,
          token: sqlToken,
          file: iconFile,
        });
      }

      showToast(`APK v${versionName.trim()} published!`);
      setVersionName('');
      setReleaseNotes('');
      setExternalUrl('');
      setManualSha256('');
      setApkFile(null);
      setIconFile(null);
      setUploadPct(0);
      window.dispatchEvent(new CustomEvent('uc:apk-settings-updated'));
      await loadOverview();
    } catch {
      setErrorMsg('Unexpected error while publishing APK release.');
    } finally {
      setUploading(false);
    }
  };

  const handlePatchRelease = async (id: string, patch: Record<string, unknown>, doneMsg: string) => {
    if (!sqlToken) return;
    setBusyReleaseId(id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/apk/releases/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sqlToken}`,
        },
        body: JSON.stringify(patch),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Unable to update release.');
        return;
      }
      showToast(doneMsg);
      window.dispatchEvent(new CustomEvent('uc:apk-settings-updated'));
      await loadOverview();
    } finally {
      setBusyReleaseId(null);
    }
  };

  const handleReplaceApk = async (id: string, file: File) => {
    if (!sqlToken) return;
    if (!file.name.toLowerCase().endsWith('.apk')) {
      setErrorMsg('Replacement file must be an .apk file.');
      return;
    }
    setBusyReleaseId(id);
    setUploadPct(0);
    setErrorMsg(null);
    try {
      const upRes = await uploadBinaryWithProgress({
        url: `/api/admin/apk/releases/${encodeURIComponent(id)}/file`,
        token: sqlToken,
        file,
        headers: { 'X-File-Name': encodeURIComponent(file.name) },
        onProgress: setUploadPct,
      });
      if (!upRes.ok) {
        setErrorMsg(upRes.error || 'Failed to replace APK file.');
        return;
      }
      showToast('APK binary replaced & SHA-256 refreshed');
      await loadOverview();
    } finally {
      setBusyReleaseId(null);
      setUploadPct(0);
    }
  };

  const handleReplaceIcon = async (id: string, file: File) => {
    if (!sqlToken) return;
    setBusyReleaseId(id);
    setErrorMsg(null);
    try {
      const upRes = await uploadBinaryWithProgress({
        url: `/api/admin/apk/releases/${encodeURIComponent(id)}/icon`,
        token: sqlToken,
        file,
      });
      if (!upRes.ok) {
        setErrorMsg(upRes.error || 'Failed to upload icon image.');
        return;
      }
      showToast('App icon updated');
      await loadOverview();
    } finally {
      setBusyReleaseId(null);
    }
  };

  const handleDeleteRelease = async (id: string, ver: string) => {
    if (!sqlToken) return;
    setBusyReleaseId(id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/apk/releases/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${sqlToken}` },
      });
      if (!res.ok) {
        setErrorMsg('Unable to delete APK release.');
        return;
      }
      showToast(`Deleted APK v${ver}`);
      window.dispatchEvent(new CustomEvent('uc:apk-settings-updated'));
      await loadOverview();
    } finally {
      setBusyReleaseId(null);
    }
  };

  const handleCopyChecksum = async (id: string, sha256: string) => {
    try {
      await navigator.clipboard.writeText(sha256);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <section className="uc-surface rounded-2xl p-6 space-y-6 border uc-border">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <AndroidIcon className="w-5 h-5 text-[#0B5D3B]" />
            Smart APK &amp; App Distribution Center
          </h2>
          <p className="text-xs uc-text-muted mt-0.5">
            Upload signed Android APK releases, manage SHA-256 verification, control the bottom INSTALL APP banner, and monitor anonymous download analytics.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={loading || !sqlToken}
          className="px-3 py-1.5 rounded-xl uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          Refresh
        </button>
      </div>

      {/* Session / Server States */}
      {!sqlToken && (
        <div className="p-4 rounded-xl uc-surface-alt border uc-border text-xs flex flex-wrap items-center justify-between gap-3">
          <span>
            {sqlSessionLoading
              ? 'Connecting administrator session to APK management server…'
              : 'Sign in with your administrator session to upload and manage official APK releases.'}
          </span>
          {user && !sqlSessionLoading && (
            <button
              type="button"
              onClick={() => void retryFirebaseSqlSync()}
              className="px-3 py-1.5 rounded-lg uc-btn-primary font-semibold cursor-pointer"
            >
              Reconnect Admin Session
            </button>
          )}
        </div>
      )}

      {serverUnavailable && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300/50 text-amber-900 dark:text-amber-100 text-xs">
          APK upload &amp; analytics require the live app server. Static hosting (GitHub Pages) automatically keeps PWA installation active.
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300/40 text-red-700 dark:text-red-200 text-xs font-medium">
          {errorMsg}
        </div>
      )}

      {sqlToken && !serverUnavailable && (
        <>
          {/* Analytics KPI Row */}
          {overview && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { label: 'Total APK Downloads', value: overview.analytics.totalApkDownloads },
                  { label: 'Last 24 Hours', value: overview.analytics.dailyDownloads },
                  { label: 'Last 7 Days', value: overview.analytics.weeklyDownloads },
                  { label: 'Last 30 Days', value: overview.analytics.monthlyDownloads },
                  { label: 'Web App (PWA)', value: overview.analytics.totalPwaInstalls },
                ].map((k) => (
                  <div key={k.label} className="p-3.5 rounded-xl uc-surface-alt border uc-border">
                    <div className="text-[11px] uc-text-muted">{k.label}</div>
                    <div className="text-2xl font-extrabold tabular-nums mt-1" style={{ color: 'var(--uc-primary)' }}>
                      {k.value.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>

              {/* Charts Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl uc-surface-alt border uc-border space-y-2">
                  <div className="text-xs font-bold flex items-center gap-1.5">
                    <BarChart3 className="w-4 h-4 uc-gold-text" /> Daily APK Downloads (14 Days)
                  </div>
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={overview.analytics.dailySeries}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                        <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 10 }} width={28} />
                        <Tooltip />
                        <Bar dataKey="downloads" fill="#0B5D3B" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="p-4 rounded-xl uc-surface-alt border uc-border space-y-2">
                  <div className="text-xs font-bold flex items-center gap-1.5">
                    <BarChart3 className="w-4 h-4 uc-gold-text" /> Devices &amp; Versions
                  </div>
                  {overview.analytics.byDevice.length === 0 ? (
                    <div className="h-48 flex items-center justify-center text-xs uc-text-muted">
                      No download events recorded yet.
                    </div>
                  ) : (
                    <div className="h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={overview.analytics.byDevice}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                          <XAxis dataKey="device" tick={{ fontSize: 10 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 10 }} width={28} />
                          <Tooltip />
                          <Bar dataKey="count" fill="#D4AF37" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Global Install Banner Settings */}
          <form onSubmit={handleSaveSettings} className="p-4 rounded-xl uc-surface-alt border uc-border space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold">Bottom Install Banner Settings</h3>
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                  className="accent-[#0B5D3B] w-4 h-4"
                />
                <span>{enabled ? 'Banner Enabled' : 'Banner Disabled'}</span>
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uc-text-muted mb-1">App Display Name</label>
                <input
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  maxLength={80}
                  className="w-full px-3 py-2 text-xs rounded-xl uc-surface border uc-border"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uc-text-muted mb-1">Banner Message</label>
                <input
                  value={bannerMessage}
                  onChange={(e) => setBannerMessage(e.target.value)}
                  maxLength={180}
                  className="w-full px-3 py-2 text-xs rounded-xl uc-surface border uc-border"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={savingSettings}
                className="px-4 py-2 rounded-xl uc-btn-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {savingSettings ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                Save Banner Settings
              </button>
              {settingsMsg && (
                <span
                  className={`text-xs font-semibold ${
                    settingsMsg.type === 'ok'
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-red-700 dark:text-red-300'
                  }`}
                >
                  {settingsMsg.text}
                </span>
              )}
            </div>
          </form>

          {/* Upload / Publish New APK Release */}
          <form onSubmit={handlePublishRelease} className="p-4 rounded-xl uc-surface-alt border uc-border space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Upload className="w-4 h-4 uc-gold-text" /> Upload &amp; Publish New APK Release
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uc-text-muted mb-1">Application Name</label>
                <input
                  required
                  value={relAppName}
                  onChange={(e) => setRelAppName(e.target.value)}
                  placeholder="UMMAH CONNECT"
                  className="w-full px-3 py-2 text-xs rounded-xl uc-surface border uc-border"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uc-text-muted mb-1">Version Number</label>
                <input
                  required
                  value={versionName}
                  onChange={(e) => setVersionName(e.target.value)}
                  placeholder="e.g. 1.0.0"
                  className="w-full px-3 py-2 text-xs rounded-xl uc-surface border uc-border"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uc-text-muted mb-1">Version Code</label>
                <input
                  required
                  type="number"
                  min={1}
                  value={versionCode}
                  onChange={(e) => setVersionCode(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl uc-surface border uc-border"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uc-text-muted mb-1">Min Android Version</label>
                <input
                  value={minAndroid}
                  onChange={(e) => setMinAndroid(e.target.value)}
                  placeholder="Android 7.0+"
                  className="w-full px-3 py-2 text-xs rounded-xl uc-surface border uc-border"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uc-text-muted mb-1">
                  Upload Signed APK File (.apk, max 250 MB)
                </label>
                <input
                  type="file"
                  accept=".apk,application/vnd.android.package-archive"
                  onChange={(e) => setApkFile(e.target.files?.[0] ?? null)}
                  className="w-full px-3 py-1.5 text-xs rounded-xl uc-surface border uc-border file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-[#0B5D3B] file:text-white file:text-xs file:font-semibold"
                />
                {apkFile && (
                  <p className="text-[11px] uc-text-muted mt-1">
                    Selected: <strong>{apkFile.name}</strong> ({formatFileSize(apkFile.size)})
                  </p>
                )}
              </div>
              <div>
                <label className="block text-[11px] font-semibold uc-text-muted mb-1">
                  App Icon (optional PNG / JPG / WebP, max 2 MB)
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => setIconFile(e.target.files?.[0] ?? null)}
                  className="w-full px-3 py-1.5 text-xs rounded-xl uc-surface border uc-border file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-slate-600 file:text-white file:text-xs file:font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uc-text-muted mb-1">
                  Or External Official HTTPS APK Link (e.g. GitHub Releases)
                </label>
                <input
                  type="url"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://github.com/.../releases/download/.../app.apk"
                  className="w-full px-3 py-2 text-xs rounded-xl uc-surface border uc-border"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uc-text-muted mb-1">
                  SHA-256 Checksum (auto-calculated on upload)
                </label>
                <input
                  value={manualSha256}
                  onChange={(e) => setManualSha256(e.target.value)}
                  placeholder="Optional 64-char hex for external links"
                  className="w-full px-3 py-2 text-xs rounded-xl uc-surface border uc-border font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uc-text-muted mb-1">Release Notes</label>
              <textarea
                rows={2}
                value={releaseNotes}
                onChange={(e) => setReleaseNotes(e.target.value)}
                placeholder="What's new in this release..."
                className="w-full px-3 py-2 text-xs rounded-xl uc-surface border uc-border"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={makeActive}
                  onChange={(e) => setMakeActive(e.target.checked)}
                  className="accent-[#0B5D3B] w-4 h-4"
                />
                <span>Approve &amp; set as default latest download</span>
              </label>
              <button
                type="submit"
                disabled={uploading}
                className="px-5 py-2.5 rounded-xl uc-btn-primary text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {uploading ? `Uploading… ${uploadPct}%` : 'Publish APK Release'}
              </button>
            </div>

            {uploading && uploadPct > 0 && (
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className="h-full bg-[#0B5D3B] transition-all duration-150"
                  style={{ width: `${uploadPct}%` }}
                />
              </div>
            )}
          </form>

          {/* Version History */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold">APK Version History ({overview?.releases.length ?? 0})</h3>
            {!overview || overview.releases.length === 0 ? (
              <p className="text-xs uc-text-muted p-4 rounded-xl uc-surface-alt border uc-border">
                No APK releases uploaded yet. Upload your signed Android APK above to activate direct Android downloads.
              </p>
            ) : (
              <div className="space-y-2.5">
                {overview.releases.map((rel) => {
                  const busy = busyReleaseId === rel.id;
                  return (
                    <div
                      key={rel.id}
                      className={`p-4 rounded-xl uc-surface-alt border space-y-2.5 ${
                        rel.isActive ? 'border-[#0B5D3B] ring-1 ring-[#0B5D3B]/30' : 'uc-border'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-xl uc-surface border uc-border flex items-center justify-center shrink-0 overflow-hidden">
                            {rel.iconUrl ? (
                              <img src={rel.iconUrl} alt={rel.appName} className="w-full h-full object-cover" />
                            ) : (
                              <AndroidIcon className="w-6 h-6 text-[#0B5D3B]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold">{rel.appName} v{rel.versionName}</span>
                              <span className="text-[10px] font-mono uc-text-muted">code {rel.versionCode}</span>
                              {rel.isActive && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#0B5D3B] text-[#FACC15]">
                                  DEFAULT LATEST
                                </span>
                              )}
                              {!rel.isApproved && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300">
                                  DISABLED
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] uc-text-muted mt-0.5">
                              {rel.hasLocalFile ? 'Server-Hosted APK' : 'External HTTPS Link'} · Size:{' '}
                              <strong>{formatFileSize(rel.fileSizeBytes)}</strong> · {rel.minAndroidVersion} ·{' '}
                              <strong>{rel.downloadCount.toLocaleString()}</strong> downloads
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {!rel.isActive && rel.isApproved && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handlePatchRelease(rel.id, { isActive: true }, `v${rel.versionName} set as latest default`)}
                              className="px-2.5 py-1.5 rounded-lg uc-btn-primary text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              <Star className="w-3 h-3" /> Set Default
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handlePatchRelease(
                                rel.id,
                                { isApproved: !rel.isApproved },
                                rel.isApproved ? `v${rel.versionName} disabled` : `v${rel.versionName} approved`
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg uc-surface border uc-border text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                          >
                            {rel.isApproved ? 'Disable' : 'Approve'}
                          </button>
                          <label className="px-2.5 py-1.5 rounded-lg uc-surface border uc-border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer">
                            <Upload className="w-3 h-3" /> Replace APK
                            <input
                              type="file"
                              accept=".apk"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void handleReplaceApk(rel.id, f);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <label className="px-2.5 py-1.5 rounded-lg uc-surface border uc-border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer">
                            <ImagePlus className="w-3 h-3" /> Icon
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void handleReplaceIcon(rel.id, f);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          {rel.downloadUrl && (
                            <a
                              href={rel.isExternal && rel.externalUrl ? rel.externalUrl : `${rel.downloadUrl}?count=0`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 rounded-lg uc-surface border uc-border text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <Download className="w-3 h-3" /> Test
                            </a>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDeleteRelease(rel.id, rel.versionName)}
                            aria-label={`Delete v${rel.versionName}`}
                            className="p-1.5 rounded-lg bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/20 cursor-pointer disabled:opacity-60"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {rel.sha256 && (
                        <div className="flex items-center gap-2 text-[10px] font-mono uc-text-muted">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">SHA-256: {rel.sha256}</span>
                          <button
                            type="button"
                            onClick={() => void handleCopyChecksum(rel.id, rel.sha256!)}
                            className="p-1 rounded uc-surface border uc-border cursor-pointer shrink-0"
                            title="Copy SHA-256"
                          >
                            {copiedId === rel.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Downloads by Version & Anonymous History */}
          {overview && overview.analytics.recentHistory.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl uc-surface-alt border uc-border space-y-2">
                <h4 className="text-xs font-bold">Downloads by Version</h4>
                <div className="divide-y uc-border text-xs">
                  {overview.analytics.byVersion.map((v) => (
                    <div key={v.version} className="py-1.5 flex justify-between">
                      <span className="font-semibold">v{v.version}</span>
                      <span className="tabular-nums font-bold">{v.count.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-2 p-4 rounded-xl uc-surface-alt border uc-border space-y-2 overflow-x-auto">
                <h4 className="text-xs font-bold">Recent Anonymous Download Activity</h4>
                <table className="w-full text-xs text-left">
                  <thead className="uc-text-muted border-b uc-border">
                    <tr>
                      <th className="py-1.5 pr-3">Time</th>
                      <th className="py-1.5 pr-3">Version</th>
                      <th className="py-1.5 pr-3">Device</th>
                      <th className="py-1.5">Channel</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y uc-border">
                    {overview.analytics.recentHistory.slice(0, 15).map((h) => (
                      <tr key={h.id}>
                        <td className="py-1.5 pr-3 whitespace-nowrap uc-text-muted">
                          {new Date(h.createdAt).toLocaleString()}
                        </td>
                        <td className="py-1.5 pr-3 font-semibold">{h.versionName}</td>
                        <td className="py-1.5 pr-3">{h.clientLabel}</td>
                        <td className="py-1.5 uppercase text-[10px] font-bold">
                          {h.channel === 'pwa_web' ? 'PWA' : h.channel === 'apk_external' ? 'APK (HTTPS)' : 'APK'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
