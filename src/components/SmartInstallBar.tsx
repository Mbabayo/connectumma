import { useEffect, useMemo, useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { detectDeviceInfo } from '../lib/deviceDetect';
import {
  AndroidIcon,
  SmartInstallModal,
  type PublicApkLatestPayload,
} from './SmartInstallModal';

const DISMISS_STORAGE_KEY = 'uc_install_bar_dismissed_at';
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function wasDismissedRecently(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const at = Number(raw);
    return Number.isFinite(at) && Date.now() - at < DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

interface SmartInstallBarProps {
  hidden?: boolean;
  openTrigger?: number;
  onNotify?: (msg: string) => void;
}

export function SmartInstallBar({ hidden = false, openTrigger = 0, onNotify }: SmartInstallBarProps) {
  const { isInstalled } = usePWAInstall();
  const device = useMemo(() => detectDeviceInfo(), []);

  const [dismissed, setDismissed] = useState<boolean>(() => wasDismissedRecently());
  const [apkInfo, setApkInfo] = useState<PublicApkLatestPayload | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [autoDownload, setAutoDownload] = useState(false);

  useEffect(() => {
    if (openTrigger > 0) {
      setAutoDownload(false);
      setModalOpen(true);
    }
  }, [openTrigger]);

  useEffect(() => {
    let active = true;
    const loadLatest = () => {
      fetch('/api/apk/latest')
        .then(async (res) => {
          if (!res.ok) return null;
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (!ct.includes('application/json')) return null;
          return (await res.json().catch(() => null)) as PublicApkLatestPayload | null;
        })
        .then((data) => {
          if (active && data) setApkInfo(data);
        })
        .catch(() => {
          // Static hosting (GitHub Pages) gracefully keeps PWA install mode active
        });
    };
    loadLatest();
    const handleRefresh = () => loadLatest();
    window.addEventListener('uc:apk-settings-updated', handleRefresh);
    return () => {
      active = false;
      window.removeEventListener('uc:apk-settings-updated', handleRefresh);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
  };

  const handleOpenInstall = () => {
    setAutoDownload(device.isAndroid && Boolean(apkInfo?.hasRelease));
    setModalOpen(true);
  };

  const adminDisabled = apkInfo !== null && apkInfo.enabled === false;
  const showBanner = !hidden && !isInstalled && !dismissed && !adminDisabled;
  const bannerMessage =
    apkInfo?.bannerMessage || 'Install our app for a faster and better experience.';

  return (
    <>
      {showBanner && (
        <aside
          aria-label="Install app banner"
          className="fixed left-2 right-2 bottom-[66px] md:left-1/2 md:right-auto md:-translate-x-1/2 md:bottom-[54px] md:w-full md:max-w-2xl z-35 no-print"
        >
          <div className="rounded-2xl bg-gradient-to-r from-[#044726] via-[#0B5D3B] to-[#071A34] text-white border border-[#FACC15]/70 shadow-2xl px-3 py-2.5 sm:px-4 flex items-center gap-2.5 sm:gap-3.5">
            {/* Android Icon with subtle animated halo */}
            <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/10 border border-[#FACC15]/50 flex items-center justify-center shrink-0">
              <span className="absolute inset-0 rounded-xl bg-[#FACC15]/20 animate-pulse pointer-events-none" />
              <AndroidIcon className="w-5 h-5 sm:w-6 sm:h-6 text-[#FACC15] relative z-10" />
            </div>

            {/* Banner Text */}
            <div className="min-w-0 flex-1">
              <p className="text-[11px] sm:text-xs font-semibold leading-snug line-clamp-2 text-emerald-50">
                {bannerMessage}
              </p>
              {apkInfo?.latest && (
                <p className="text-[10px] text-[#FACC15]/90 font-bold truncate hidden sm:block">
                  Latest APK v{apkInfo.latest.versionName} · Verified Official Release
                </p>
              )}
            </div>

            {/* INSTALL APP CTA Button */}
            <button
              type="button"
              onClick={handleOpenInstall}
              className="px-3 sm:px-4 py-2 rounded-xl bg-[#FACC15] hover:bg-[#fde047] text-[#044726] font-extrabold text-[11px] sm:text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-md active:scale-95 transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>INSTALL APP</span>
            </button>

            {/* Close / Dismiss Button */}
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss install banner"
              className="p-1.5 rounded-lg hover:bg-white/15 text-emerald-100/90 shrink-0 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </aside>
      )}

      <SmartInstallModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setAutoDownload(false);
        }}
        apkInfo={apkInfo}
        autoStartAndroidDownload={autoDownload}
        onNotify={onNotify}
      />
    </>
  );
}
