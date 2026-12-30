import { useState } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';

interface OfflineStreamNoticeProps {
  /** Optional subtitle indicating which live service is paused. */
  serviceLabel?: string;
  /** Optional callback triggered when connectivity is restored. */
  onRetry?: () => void;
  /** Optional compact secondary button (e.g., jump to offline recordings). */
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  /** Dark theme variant for full-screen studio surfaces. */
  dark?: boolean;
}

/**
 * Friendly offline replacement for live internet streaming views
 * (Live FM Radio Broadcast and Facebook Live Watch TV).
 */
export function OfflineStreamNotice({
  serviceLabel,
  onRetry,
  secondaryActionLabel,
  onSecondaryAction,
  dark = false,
}: OfflineStreamNoticeProps) {
  const [checking, setChecking] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const handleRetry = async () => {
    setChecking(true);
    setStatusNote(null);

    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 4500);
      try {
        // Any HTTP response (even 404 on static hosts) confirms live network connectivity
        await fetch(`./manifest.json?uc_online_check=${Date.now()}`, {
          method: 'HEAD',
          cache: 'no-store',
          signal: controller.signal,
        });
      } finally {
        window.clearTimeout(timer);
      }

      if (navigator.onLine) {
        window.dispatchEvent(new Event('online'));
        onRetry?.();
        setStatusNote('Connection restored — reloading live streams…');
      } else {
        setStatusNote('Still offline. Please check your Wi-Fi or mobile data and try again.');
      }
    } catch {
      // Fallback check via /api/health if manifest request was blocked by SW
      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 4000);
        try {
          await fetch(`/api/health?t=${Date.now()}`, {
            cache: 'no-store',
            signal: controller.signal,
          });
          window.dispatchEvent(new Event('online'));
          onRetry?.();
          setStatusNote('Connection restored — reloading live streams…');
          return;
        } finally {
          window.clearTimeout(timer);
        }
      } catch {
        setStatusNote('Still offline. Please check your Wi-Fi or mobile data and try again.');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-3xl border p-7 sm:p-10 text-center shadow-sm space-y-4 ${
        dark
          ? 'bg-[#062417] border-amber-400/35 text-emerald-50'
          : 'bg-white dark:bg-slate-900 border-emerald-200/80 dark:border-emerald-900/60 text-slate-900 dark:text-slate-100'
      }`}
    >
      <div
        className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center border ${
          dark
            ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
            : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-600 dark:text-amber-400'
        }`}
      >
        <WifiOff className="w-8 h-8" />
      </div>

      <div className="space-y-1.5 max-w-md mx-auto">
        {serviceLabel && (
          <div
            className={`text-[11px] font-extrabold uppercase tracking-wider ${
              dark ? 'text-[#FACC15]' : 'text-[#0B5D3B] dark:text-emerald-400'
            }`}
          >
            {serviceLabel}
          </div>
        )}
        <h3 className="text-base sm:text-lg font-extrabold leading-snug">
          Offline Mode
        </h3>
        <p
          className={`text-xs sm:text-sm leading-relaxed ${
            dark ? 'text-emerald-100/85' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          You are currently offline. Please connect to the internet to stream Live FM Radio and TV.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={() => void handleRetry()}
          disabled={checking}
          className="px-5 py-2.5 rounded-full bg-[#044726] hover:bg-[#0A5C32] disabled:opacity-65 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
          {checking ? 'Checking Connection…' : 'Retry Connection'}
        </button>

        {secondaryActionLabel && onSecondaryAction && (
          <button
            type="button"
            onClick={onSecondaryAction}
            className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold border transition-colors cursor-pointer ${
              dark
                ? 'border-white/25 text-emerald-100 hover:bg-white/10'
                : 'border-emerald-200 bg-emerald-50 text-[#044726] hover:bg-emerald-100'
            }`}
          >
            {secondaryActionLabel}
          </button>
        )}
      </div>

      {statusNote && (
        <p
          className={`text-[11px] font-semibold ${
            dark ? 'text-amber-300' : 'text-amber-700 dark:text-amber-400'
          }`}
        >
          {statusNote}
        </p>
      )}
    </div>
  );
}
