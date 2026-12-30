import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Laptop,
  Loader2,
  ShieldCheck,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import {
  detectDeviceInfo,
  formatFileSize,
  isValidSafeHttpsUrl,
  type DeviceInfo,
} from '../lib/deviceDetect';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export interface PublicApkRelease {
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
  updatedAt: string;
}

export interface PublicApkLatestPayload {
  enabled: boolean;
  appName: string;
  bannerMessage: string;
  hasRelease: boolean;
  latest: PublicApkRelease | null;
  totalDownloads: number;
}

export function AndroidIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M17.523 15.341a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Zm-11.046 0a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM17.99 10.7l1.503-2.603a.42.42 0 0 0-.728-.42L17.24 10.32a8.425 8.425 0 0 0-10.48 0L5.235 7.677a.42.42 0 1 0-.728.42L6.01 10.7A7.96 7.96 0 0 0 2 17.5h20a7.96 7.96 0 0 0-4.01-6.8Z" />
    </svg>
  );
}

function bufferToHex(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export async function trackInstallEvent(payload: {
  releaseId?: string | null;
  channel: 'apk_direct' | 'apk_external' | 'pwa_web';
  device: DeviceInfo;
}): Promise<void> {
  try {
    await fetch('/api/apk/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        releaseId: payload.releaseId || undefined,
        channel: payload.channel,
        deviceCategory: payload.device.category,
        clientLabel: payload.device.clientLabel,
      }),
    });
  } catch {
    // Analytics must never interrupt downloads
  }
}

interface SmartInstallModalProps {
  open: boolean;
  onClose: () => void;
  apkInfo: PublicApkLatestPayload | null;
  autoStartAndroidDownload?: boolean;
  onNotify?: (msg: string) => void;
}

type DownloadPhase = 'idle' | 'downloading' | 'completed' | 'error';

export function SmartInstallModal({
  open,
  onClose,
  apkInfo,
  autoStartAndroidDownload = false,
  onNotify,
}: SmartInstallModalProps) {
  const device = useMemo(() => detectDeviceInfo(), []);
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const [phase, setPhase] = useState<DownloadPhase>('idle');
  const [progressPct, setProgressPct] = useState<number>(0);
  const [bytesLoaded, setBytesLoaded] = useState<number>(0);
  const [bytesTotal, setBytesTotal] = useState<number>(0);
  const [downloadErr, setDownloadErr] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [verifiedMatch, setVerifiedMatch] = useState<boolean | null>(null);
  const [showChecksum, setShowChecksum] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);
  const [pwaInstalling, setPwaInstalling] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const autoStartedRef = useRef(false);

  const release = apkInfo?.latest ?? null;
  const appName = release?.appName || apkInfo?.appName || 'UMMAH CONNECT';
  const hasApk = Boolean(release && (release.hasLocalFile || isValidSafeHttpsUrl(release.externalUrl)));

  const cleanupBlob = useCallback(() => {
    setBlobUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      cleanupBlob();
    };
  }, [cleanupBlob]);

  useEffect(() => {
    if (!open) {
      autoStartedRef.current = false;
    }
  }, [open]);

  const notifyDownloadComplete = useCallback(
    (fileLabel: string) => {
      const msg = `${fileLabel} download complete! Tap the notification or Open button to install.`;
      onNotify?.(msg);
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(`${appName} APK Ready`, {
            body: 'Download complete. Open the APK file from your Downloads to install.',
            icon: release?.iconUrl || './pwa-192x192.png',
          });
        } catch {
          // ignore notification errors in restricted browsers
        }
      }
    },
    [appName, onNotify, release?.iconUrl]
  );

  const triggerSaveAnchor = (href: string, fileName: string) => {
    const a = document.createElement('a');
    a.href = href;
    a.download = fileName;
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const startApkDownload = useCallback(async () => {
    if (!release || !hasApk) return;
    if (!isOnline) {
      setPhase('error');
      setDownloadErr('You are offline. Connect to the internet to download the official Android APK.');
      return;
    }

    const safeFileName = `${appName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-v${release.versionName}.apk`;

    // External HTTPS release (e.g., GitHub Releases / Cloud Storage): stream directly via browser download manager for maximum reliability on mobile networks
    if (release.isExternal && release.externalUrl && isValidSafeHttpsUrl(release.externalUrl)) {
      setPhase('downloading');
      setProgressPct(100);
      setDownloadErr(null);
      setVerifiedMatch(null);
      void trackInstallEvent({ releaseId: release.id, channel: 'apk_external', device });
      triggerSaveAnchor(release.externalUrl, safeFileName);
      setPhase('completed');
      notifyDownloadComplete(safeFileName);
      return;
    }

    // Local server-hosted APK: stream with real-time progress bar + client-side SHA-256 verification
    if (!release.downloadUrl) return;
    abortRef.current?.abort();
    cleanupBlob();
    const controller = new AbortController();
    abortRef.current = controller;

    setPhase('downloading');
    setProgressPct(0);
    setBytesLoaded(0);
    setBytesTotal(release.fileSizeBytes || 0);
    setDownloadErr(null);
    setVerifiedMatch(null);

    try {
      const resp = await fetch(release.downloadUrl, { signal: controller.signal });
      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (!resp.ok || contentType.includes('text/html')) {
        throw new Error('Official APK download is unavailable right now. Please try again shortly.');
      }

      const expectedHash = (resp.headers.get('x-checksum-sha256') || release.sha256 || '').trim().toLowerCase();
      const totalHeader = Number(resp.headers.get('content-length') || '0');
      const total = totalHeader > 0 ? totalHeader : release.fileSizeBytes || 0;
      setBytesTotal(total);

      if (!resp.body) {
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        setBlobUrl(url);
        setBytesLoaded(blob.size);
        setProgressPct(100);
        triggerSaveAnchor(url, safeFileName);
        setPhase('completed');
        notifyDownloadComplete(safeFileName);
        return;
      }

      const reader = resp.body.getReader();
      const chunks: BlobPart[] = [];
      let received = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          received += value.byteLength;
          setBytesLoaded(received);
          if (total > 0) {
            setProgressPct(Math.min(100, Math.round((received / total) * 100)));
          }
        }
      }

      const blob = new Blob(chunks, { type: 'application/vnd.android.package-archive' });

      // Verify SHA-256 checksum on device when subtle crypto is available (HTTPS / localhost)
      if (expectedHash && typeof crypto !== 'undefined' && crypto.subtle && blob.size <= 150 * 1024 * 1024) {
        try {
          const buf = await blob.arrayBuffer();
          const digest = bufferToHex(await crypto.subtle.digest('SHA-256', buf));
          const matched = digest.toLowerCase() === expectedHash;
          setVerifiedMatch(matched);
          if (!matched) {
            throw new Error(
              'Download integrity check failed (SHA-256 mismatch). Please retry the download on a stable connection.'
            );
          }
        } catch (verifyErr) {
          if (verifyErr instanceof Error && verifyErr.message.includes('SHA-256 mismatch')) {
            throw verifyErr;
          }
        }
      }

      const url = URL.createObjectURL(blob);
      setBlobUrl(url);
      setProgressPct(100);
      setBytesLoaded(blob.size);
      triggerSaveAnchor(url, safeFileName);
      setPhase('completed');
      notifyDownloadComplete(safeFileName);
    } catch (err) {
      if (controller.signal.aborted) return;
      setPhase('error');
      setDownloadErr(
        err instanceof Error ? err.message : 'Download interrupted. Please check your connection and retry.'
      );
    }
  }, [appName, cleanupBlob, device, hasApk, isOnline, notifyDownloadComplete, release]);

  // Automatically start the official APK download on Android when user explicitly clicks INSTALL APP
  useEffect(() => {
    if (open && autoStartAndroidDownload && !autoStartedRef.current && device.isAndroid && hasApk && isOnline) {
      autoStartedRef.current = true;
      void startApkDownload();
    }
  }, [autoStartAndroidDownload, device.isAndroid, hasApk, isOnline, open, startApkDownload]);

  const handleInstallWebApp = async () => {
    setPwaInstalling(true);
    try {
      const ok = await install();
      if (ok) {
        void trackInstallEvent({ releaseId: null, channel: 'pwa_web', device });
        onNotify?.('UMMAH CONNECT Web App installed!');
        onClose();
      }
    } finally {
      setPwaInstalling(false);
    }
  };

  const handleCopySha = async () => {
    if (!release?.sha256) return;
    try {
      await navigator.clipboard.writeText(release.sha256);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  if (!open) return null;

  const safeFileName = release
    ? `${appName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-v${release.versionName}.apk`
    : 'ummah-connect.apk';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-xs p-0 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="smart-install-heading"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl uc-surface border border-[#FACC15]/40 shadow-2xl">
        {/* Top Hero Header */}
        <div className="bg-gradient-to-br from-[#044726] via-[#0B5D3B] to-[#071A34] text-white p-5 sm:p-6 relative">
          <button
            type="button"
            onClick={() => {
              abortRef.current?.abort();
              onClose();
            }}
            aria-label="Close install dialog"
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 inline-flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-4 pr-8">
            <div className="w-16 h-16 rounded-2xl bg-white/10 border border-[#FACC15]/50 flex items-center justify-center shrink-0 overflow-hidden shadow-lg">
              {release?.iconUrl ? (
                <img src={release.iconUrl} alt={appName} className="w-full h-full object-cover" />
              ) : device.isAndroid ? (
                <AndroidIcon className="w-9 h-9 text-[#FACC15]" />
              ) : (
                <img src="./pwa-192x192.png" alt={appName} className="w-full h-full object-cover" />
              )}
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                {device.isAndroid ? (
                  <Smartphone className="w-3.5 h-3.5" />
                ) : device.isIOS ? (
                  <Smartphone className="w-3.5 h-3.5" />
                ) : device.isDesktop ? (
                  <Laptop className="w-3.5 h-3.5" />
                ) : (
                  <Globe className="w-3.5 h-3.5" />
                )}
                <span>Detected: {device.clientLabel}</span>
              </div>
              <h2 id="smart-install-heading" className="text-lg sm:text-xl font-extrabold tracking-tight mt-0.5">
                INSTALL OUR MOBILE APP
              </h2>
              <p className="text-xs text-emerald-100/90 mt-1">
                Enjoy faster access, better performance, and convenient navigation.
              </p>
            </div>
          </div>

          {/* Latest Version Meta Strip */}
          {release && (
            <div className="mt-4 pt-3 border-t border-white/15 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-emerald-100">
              <span>
                Latest Version: <strong className="text-[#FACC15]">v{release.versionName}</strong>
              </span>
              {release.fileSizeBytes > 0 && (
                <span>Size: <strong>{formatFileSize(release.fileSizeBytes)}</strong></span>
              )}
              <span>Requires: <strong>{release.minAndroidVersion}</strong></span>
              {apkInfo && apkInfo.totalDownloads > 0 && (
                <span>Downloads: <strong>{apkInfo.totalDownloads.toLocaleString()}</strong></span>
              )}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-4">
          {!isOnline && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300/60 text-amber-900 dark:text-amber-100 text-xs flex items-start gap-2">
              <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
              <span>You are currently offline. Downloading a new APK requires an internet connection.</span>
            </div>
          )}

          {/* Primary Action Buttons */}
          <div className="space-y-2.5">
            {/* Android-ONLY Direct Official APK Download */}
            {device.isAndroid && hasApk && release && (
              <button
                type="button"
                onClick={() => void startApkDownload()}
                disabled={phase === 'downloading' || !isOnline}
                className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#0B5D3B] to-[#044726] hover:opacity-95 text-white border border-[#FACC15]/50 font-extrabold text-sm inline-flex items-center justify-center gap-2.5 shadow-md cursor-pointer disabled:opacity-60 transition-all"
              >
                {phase === 'downloading' ? (
                  <Loader2 className="w-5 h-5 animate-spin text-[#FACC15]" />
                ) : (
                  <AndroidIcon className="w-5 h-5 text-[#FACC15]" />
                )}
                <span>
                  {phase === 'downloading'
                    ? `DOWNLOADING APK… ${progressPct}%`
                    : phase === 'completed'
                    ? 'DOWNLOAD ANDROID APK AGAIN'
                    : 'DOWNLOAD ANDROID APK'}
                </span>
                <Download className="w-4 h-4" />
              </button>
            )}

            {/* Android when no APK has been uploaded yet by Admin */}
            {device.isAndroid && !hasApk && (
              <div className="p-3.5 rounded-xl uc-surface-alt border uc-border text-xs space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AndroidIcon className="w-4 h-4 text-[#0B5D3B]" /> Official Android APK Coming Soon
                </div>
                <p className="uc-text-muted">
                  The administrator has not published an APK build yet. You can install the fast Web App right now using the button below.
                </p>
              </div>
            )}

            {/* Native PWA Install Button (Shown whenever browser supports it) */}
            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={() => void handleInstallWebApp()}
                disabled={pwaInstalling}
                className={`w-full py-3 px-4 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-60 ${
                  device.isAndroid && hasApk
                    ? 'uc-surface-alt border-2 border-[#0B5D3B]/40 text-[#0B5D3B] dark:text-emerald-300 hover:opacity-90'
                    : 'bg-gradient-to-r from-[#0B5D3B] to-[#044726] text-white border border-[#FACC15]/50 shadow-md hover:opacity-95'
                }`}
              >
                {pwaInstalling ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                <span>INSTALL WEB APP</span>
              </button>
            )}

            {/* Desktop direct APK secondary link ONLY if desktop user explicitly wants the APK file to transfer to an Android phone */}
            {device.isDesktop && hasApk && release && (
              <a
                href={release.isExternal && release.externalUrl ? release.externalUrl : release.downloadUrl || '#'}
                download={safeFileName}
                rel="noopener noreferrer"
                onClick={() => {
                  void trackInstallEvent({
                    releaseId: release.id,
                    channel: release.isExternal ? 'apk_external' : 'apk_direct',
                    device,
                  });
                }}
                className="w-full py-2.5 px-4 rounded-xl uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90"
              >
                <AndroidIcon className="w-4 h-4 text-[#0B5D3B]" />
                <span>Download Android APK for Phone (v{release.versionName})</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-60" />
              </a>
            )}
          </div>

          {/* Live Download Progress & Completion (Android) */}
          {device.isAndroid && phase !== 'idle' && (
            <div className="p-4 rounded-2xl uc-surface-alt border uc-border space-y-2.5">
              {phase === 'downloading' && (
                <>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>Downloading official APK…</span>
                    <span>
                      {bytesTotal > 0
                        ? `${formatFileSize(bytesLoaded)} / ${formatFileSize(bytesTotal)} (${progressPct}%)`
                        : `${formatFileSize(bytesLoaded)}`}
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#0B5D3B] via-[#16A34A] to-[#FACC15] transition-all duration-200"
                      style={{ width: `${Math.max(4, progressPct)}%` }}
                    />
                  </div>
                  <p className="text-[11px] uc-text-muted">
                    Optimized for mobile networks. Keep this page open until the download completes.
                  </p>
                </>
              )}

              {phase === 'completed' && (
                <div className="space-y-2.5">
                  <div className="flex items-start gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Download complete! {verifiedMatch === true ? 'SHA-256 checksum verified.' : 'Check your browser Downloads or notification shade.'}
                    </span>
                  </div>
                  {blobUrl && (
                    <a
                      href={blobUrl}
                      download={safeFileName}
                      className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Open Downloaded APK
                    </a>
                  )}
                </div>
              )}

              {phase === 'error' && (
                <div className="space-y-2 text-xs text-red-700 dark:text-red-300">
                  <p>{downloadErr || 'Download could not finish.'}</p>
                  <button
                    type="button"
                    onClick={() => void startApkDownload()}
                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
                  >
                    Retry Download
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Platform-Specific Installation Instructions */}
          <div className="p-4 rounded-2xl uc-surface-alt border uc-border space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider" style={{ color: 'var(--uc-primary)' }}>
              {device.isAndroid
                ? 'How to Install on Android'
                : device.isIOS
                ? 'How to Install on iPhone / iPad'
                : 'How to Install on Computer'}
            </h3>

            {device.isAndroid && (
              <ol className="text-xs uc-text-muted space-y-1.5 list-decimal list-inside leading-relaxed">
                <li>Tap <strong>DOWNLOAD ANDROID APK</strong> above and wait for completion.</li>
                <li>Open the downloaded <strong>.apk</strong> file from your notification bar or <strong>Downloads</strong> folder.</li>
                <li>If Android asks, tap <strong>Settings</strong> and allow <strong>Install unknown apps</strong> for your browser.</li>
                <li>Tap <strong>Install</strong>, then open <strong>{appName}</strong> from your home screen.</li>
              </ol>
            )}

            {device.isIOS && (
              <ol className="text-xs uc-text-muted space-y-1.5 list-decimal list-inside leading-relaxed">
                <li>Open this website in <strong>Safari</strong> (iPhone &amp; iPad do not install Android APK files).</li>
                <li>Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> in the top corner to install <strong>{appName}</strong> for fast offline access.</li>
              </ol>
            )}

            {!device.isAndroid && !device.isIOS && (
              <ol className="text-xs uc-text-muted space-y-1.5 list-decimal list-inside leading-relaxed">
                <li>Click <strong>INSTALL WEB APP</strong> above (when supported by your browser).</li>
                <li>Or in Chrome / Edge, click the <strong>Install</strong> icon inside the address bar.</li>
                <li>Launch <strong>{appName}</strong> directly from your desktop or taskbar like a native app.</li>
              </ol>
            )}
          </div>

          {/* Release Notes */}
          {release?.releaseNotes && (
            <div className="p-3.5 rounded-xl uc-surface-alt border uc-border space-y-1">
              <div className="text-xs font-bold">Release Notes — v{release.versionName}</div>
              <p className="text-xs uc-text-muted whitespace-pre-line leading-relaxed">
                {release.releaseNotes}
              </p>
            </div>
          )}

          {/* Security & SHA-256 Verification */}
          {release?.sha256 && (
            <div className="rounded-xl border uc-border p-3 space-y-2">
              <button
                type="button"
                onClick={() => setShowChecksum((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-semibold cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="w-4 h-4" /> Verified Official Build · SHA-256
                </span>
                <span className="uc-text-muted">{showChecksum ? 'Hide' : 'Show'}</span>
              </button>
              {showChecksum && (
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-[10px] font-mono break-all p-2 rounded-lg uc-surface-alt select-all">
                    {release.sha256}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopySha()}
                    aria-label="Copy SHA-256 checksum"
                    className="p-2 rounded-lg uc-surface-alt border uc-border cursor-pointer shrink-0"
                  >
                    {copiedHash ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
