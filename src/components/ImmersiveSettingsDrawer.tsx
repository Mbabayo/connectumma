import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Settings, X } from 'lucide-react';

interface ImmersiveSettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  /** 'dark' matches navy/emerald full-screen media players; 'light' adapts to theme canvas. */
  variant?: 'dark' | 'light';
}

/**
 * Reusable top-right Settings slide-over drawer used by full-screen
 * Qur'an Reading, Qur'an Audio, and Qur'an Video modes.
 */
export function ImmersiveSettingsDrawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  variant = 'dark',
}: ImmersiveSettingsDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const isDark = variant === 'dark';

  return createPortal(
    <div
      className="fixed inset-0 z-[55] flex justify-end no-print"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close settings"
        onClick={onClose}
        className="absolute inset-0 bg-black/55 backdrop-blur-[2px] cursor-pointer"
      />

      {/* Slide-over Settings Panel */}
      <aside
        className={`relative z-10 w-[90vw] max-w-[420px] h-[100dvh] flex flex-col shadow-2xl border-l ${
          isDark
            ? 'bg-[#041428] text-white border-[#FACC15]/30'
            : 'uc-surface uc-border'
        }`}
      >
        <div
          className={`shrink-0 px-4 py-3.5 flex items-center justify-between gap-3 border-b ${
            isDark ? 'border-white/10 bg-[#020B1A]/75' : 'uc-border'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-[#0B5D3B] text-[#FACC15] border border-[#FACC15]/40'
                  : 'bg-[#0B5D3B] text-white'
              }`}
            >
              <Settings className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold truncate">{title}</h2>
              {subtitle && (
                <p
                  className={`text-[11px] truncate ${
                    isDark ? 'text-emerald-200/80' : 'uc-text-muted'
                  }`}
                >
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className={`p-2 rounded-xl cursor-pointer transition-colors ${
              isDark
                ? 'bg-white/10 hover:bg-white/20 text-white'
                : 'uc-surface-alt hover:opacity-85'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-5">
          {children}
        </div>
      </aside>
    </div>,
    document.body
  );
}
