import { useEffect, useState } from 'react';
import { Building2, Check, Copy } from 'lucide-react';

export interface WalletFundingInfo {
  bankName: string;
  accountName: string;
  accountNumber: string;
  currency: string;
  instructions: string;
  updatedAt?: string | null;
}

export function useWalletFundingInfo(refreshKey?: number) {
  const [info, setInfo] = useState<WalletFundingInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch('/api/wallet/funding-info')
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as WalletFundingInfo;
      })
      .then((data) => {
        if (active && data) setInfo(data);
      })
      .catch(() => {
        // Fallback silently when running on static-only hosting
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  return { info, loading, setInfo };
}

interface OfficialFundingAccountCardProps {
  info: WalletFundingInfo | null;
  fallbackInstructions?: string;
  compact?: boolean;
  onCopied?: (msg: string) => void;
}

export function OfficialFundingAccountCard({
  info,
  fallbackInstructions,
  compact = false,
  onCopied,
}: OfficialFundingAccountCardProps) {
  const [copied, setCopied] = useState(false);

  const hasAccountNumber = Boolean(info?.accountNumber && info.accountNumber.trim().length > 0);
  const displayInstructions = (info?.instructions || fallbackInstructions || '').trim();

  const handleCopy = async () => {
    if (!info?.accountNumber) return;
    try {
      await navigator.clipboard.writeText(info.accountNumber);
      setCopied(true);
      onCopied?.('Account number copied!');
      setTimeout(() => setCopied(false), 2200);
    } catch {
      onCopied?.('Select and copy the account number manually.');
    }
  };

  return (
    <div
      className={`rounded-2xl border border-[#FACC15]/50 bg-[#044726]/8 dark:bg-[#044726]/35 ${
        compact ? 'p-3.5 space-y-2' : 'p-4 space-y-2.5'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#0B5D3B] dark:text-[#FACC15] inline-flex items-center gap-1.5">
          <Building2 className="w-3.5 h-3.5 shrink-0" />
          Official Wallet Funding Account
        </div>
        {info?.currency && hasAccountNumber && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#0B5D3B]/15 text-[#0B5D3B] dark:text-emerald-300">
            {info.currency}
          </span>
        )}
      </div>

      {hasAccountNumber && info ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div>
              <div className="text-[10px] uc-text-muted uppercase font-semibold">Bank Name</div>
              <div className="font-bold">{info.bankName || '—'}</div>
            </div>
            <div>
              <div className="text-[10px] uc-text-muted uppercase font-semibold">Account Name</div>
              <div className="font-bold">{info.accountName || '—'}</div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl uc-surface border uc-border px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="text-[10px] uc-text-muted uppercase font-semibold">Account Number</div>
              <div className="font-mono-num text-lg font-extrabold tracking-wider select-all break-all">
                {info.accountNumber}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="px-3 py-2 rounded-lg uc-btn-primary text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </>
      ) : (
        <div className="rounded-xl uc-surface-alt border uc-border px-3.5 py-2.5 text-xs uc-text-muted">
          No bank account number has been added yet. An administrator can set the official funding Bank Name, Account Name, and Account Number in <strong>Admin Dashboard → Wallet Funding Account</strong>.
        </div>
      )}

      {displayInstructions && (
        <p className="text-[11px] uc-text-muted leading-relaxed whitespace-pre-line">
          {displayInstructions}
        </p>
      )}
    </div>
  );
}
