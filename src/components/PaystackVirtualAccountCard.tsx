import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  Copy,
  CreditCard,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export interface PaystackStatusInfo {
  configured: boolean;
  mode: 'live' | 'test' | 'unconfigured';
  preferredBank: string;
  webhookPath: string;
  dvaAvailable?: boolean | null;
  availableProviders?: Array<{ slug: string; bankName: string }>;
  dvaNotice?: string | null;
}

export function usePaystackStatus() {
  const [status, setStatus] = useState<PaystackStatusInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async (force = false) => {
    setLoading(true);
    try {
      const res = await fetch(force ? '/api/paystack/status?refresh=1' : '/api/paystack/status');
      if (!res.ok) return;
      const data = (await res.json()) as PaystackStatusInfo;
      setStatus(data);
    } catch {
      // ignore offline error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload(false);
  }, [reload]);

  return { status, loading, reload };
}

interface PaystackVirtualAccountCardProps {
  compact?: boolean;
  onWalletUpdated?: () => void;
}

export function PaystackVirtualAccountCard({
  compact = false,
  onWalletUpdated,
}: PaystackVirtualAccountCardProps) {
  const { sqlToken, sqlUser, sqlWallet, sqlSessionLoading, refreshSqlWallet, retryFirebaseSqlSync, showToast } =
    useApp();
  const { status: psStatus, loading: psLoading } = usePaystackStatus();

  const [creating, setCreating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err' | 'info'; text: string } | null>(null);

  const [showNeedContact, setShowNeedContact] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');

  const [showInstantPay, setShowInstantPay] = useState(false);
  const [payAmount, setPayAmount] = useState('1000');
  const [payBusy, setPayBusy] = useState(false);
  const [payUrl, setPayUrl] = useState<string | null>(null);
  const [pendingRef, setPendingRef] = useState<string | null>(null);
  const [verifyingRef, setVerifyingRef] = useState(false);

  useEffect(() => {
    if (sqlUser?.email && !emailInput) setEmailInput(sqlUser.email);
    if (sqlUser?.phoneNumber && !phoneInput) setPhoneInput(sqlUser.phoneNumber);
  }, [sqlUser, emailInput, phoneInput]);

  useEffect(() => {
    if (psStatus?.dvaAvailable === false) {
      setShowInstantPay(true);
    }
  }, [psStatus?.dvaAvailable]);

  // Verify redirect callback reference if user returned from Paystack checkout
  useEffect(() => {
    if (!sqlToken) return;
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('paystack_ref') || params.get('reference');
    if (!ref) return;
    let active = true;
    setVerifyingRef(true);
    fetch('/api/wallet/paystack/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sqlToken}`,
      },
      body: JSON.stringify({ reference: ref }),
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          credited?: boolean;
          amount?: number;
          currency?: string;
          error?: string;
        };
        if (!active) return;
        if (res.ok && data.ok) {
          setFeedback({
            type: 'ok',
            text: data.credited
              ? `Payment verified! ${data.currency || 'NGN'} ${Number(data.amount || 0).toLocaleString()} credited to your wallet.`
              : 'Payment was already verified and credited to your wallet.',
          });
          await refreshSqlWallet();
          onWalletUpdated?.();
          showToast('Paystack wallet deposit verified');
          // Clean URL param without reload
          params.delete('paystack_ref');
          params.delete('reference');
          params.delete('trxref');
          const next = params.toString();
          window.history.replaceState({}, '', `${window.location.pathname}${next ? `?${next}` : ''}`);
        } else {
          setFeedback({ type: 'err', text: data.error || 'Could not verify Paystack payment.' });
        }
      })
      .catch(() => {
        if (active) setFeedback({ type: 'err', text: 'Unable to verify Paystack payment right now.' });
      })
      .finally(() => {
        if (active) setVerifyingRef(false);
      });
    return () => {
      active = false;
    };
  }, [sqlToken, refreshSqlWallet, onWalletUpdated, showToast]);

  const accountNumber = sqlWallet?.virtualAccountNumber ?? null;
  const bankName = sqlWallet?.virtualBankName ?? null;
  const accountName = sqlWallet?.virtualAccountName ?? sqlUser?.fullName ?? null;
  const dvaStatus = sqlWallet?.dvaStatus ?? 'none';

  const handleCopy = async () => {
    if (!accountNumber) return;
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopied(true);
      showToast('Account number copied!');
      setTimeout(() => setCopied(false), 2200);
    } catch {
      showToast('Select and copy the account number manually.');
    }
  };

  const handleCreateAccount = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setFeedback(null);

    if (!sqlToken) {
      await retryFirebaseSqlSync();
      return;
    }

    const effectiveEmail = (emailInput || sqlUser?.email || '').trim();
    if (!effectiveEmail) {
      setShowNeedContact(true);
      setFeedback({
        type: 'info',
        text: 'Paystack requires an email address to create your dedicated wallet bank account.',
      });
      return;
    }

    setCreating(true);
    try {
      const res = await fetch('/api/wallet/virtual-account/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sqlToken}`,
        },
        body: JSON.stringify({
          email: effectiveEmail,
          phoneNumber: (phoneInput || sqlUser?.phoneNumber || '').trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        status?: string;
        message?: string;
        error?: string;
        dvaUnavailable?: boolean;
      };
      if (!res.ok) {
        if (data.dvaUnavailable) {
          setShowInstantPay(true);
        }
        setFeedback({ type: data.dvaUnavailable ? 'info' : 'err', text: data.error || 'Could not create Paystack account number.' });
        return;
      }
      setShowNeedContact(false);
      setFeedback({
        type: data.status === 'active' ? 'ok' : 'info',
        text: data.message || 'Paystack virtual account request submitted.',
      });
      await refreshSqlWallet();
      onWalletUpdated?.();
      if (data.status === 'active') {
        showToast('Your Paystack wallet account number is ready!');
      }
    } catch {
      setFeedback({ type: 'err', text: 'Could not reach the server. Please try again.' });
    } finally {
      setCreating(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshSqlWallet();
      onWalletUpdated?.();
    } finally {
      setRefreshing(false);
    }
  };

  const handleStartCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sqlToken) return;
    setFeedback(null);
    setPayUrl(null);
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt < 100) {
      setFeedback({ type: 'err', text: 'Minimum instant funding amount is ₦100.' });
      return;
    }
    const email = (emailInput || sqlUser?.email || '').trim();
    if (!email) {
      setShowNeedContact(true);
      setFeedback({ type: 'err', text: 'Enter your email address for Paystack checkout.' });
      return;
    }
    setPayBusy(true);
    try {
      const res = await fetch('/api/wallet/paystack/initialize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sqlToken}`,
        },
        body: JSON.stringify({ amount: amt, email }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        authorizationUrl?: string;
        reference?: string;
        error?: string;
      };
      if (!res.ok || !data.authorizationUrl) {
        setFeedback({ type: 'err', text: data.error || 'Could not start Paystack payment.' });
        return;
      }
      setPayUrl(data.authorizationUrl);
      setPendingRef(data.reference || null);
      setFeedback({
        type: 'info',
        text: 'Checkout link ready! Complete payment on Paystack, then return and tap Verify Payment.',
      });
    } catch {
      setFeedback({ type: 'err', text: 'Could not reach the server. Please try again.' });
    } finally {
      setPayBusy(false);
    }
  };

  const handleVerifyPendingRef = async () => {
    if (!sqlToken || !pendingRef) return;
    setVerifyingRef(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/wallet/paystack/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sqlToken}`,
        },
        body: JSON.stringify({ reference: pendingRef }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        credited?: boolean;
        amount?: number;
        currency?: string;
        error?: string;
      };
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'Payment not confirmed yet.' });
        return;
      }
      setPayUrl(null);
      setPendingRef(null);
      setFeedback({
        type: 'ok',
        text: data.credited
          ? `Credited ${data.currency || 'NGN'} ${Number(data.amount || 0).toLocaleString()} to your wallet!`
          : 'This payment was already credited to your wallet.',
      });
      await refreshSqlWallet();
      onWalletUpdated?.();
      showToast('Wallet funded via Paystack!');
    } finally {
      setVerifyingRef(false);
    }
  };

  return (
    <div
      className={`rounded-2xl border border-[#0B5D3B]/40 bg-[#044726]/8 dark:bg-[#044726]/35 ${
        compact ? 'p-3.5 space-y-2.5' : 'p-4 space-y-3'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#0B5D3B] dark:text-[#FACC15] inline-flex items-center gap-1.5">
          <Building2 className="w-3.5 h-3.5 shrink-0" />
          My Dedicated Wallet Account (Paystack)
        </div>
        <div className="flex items-center gap-1.5">
          {psStatus?.configured ? (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 uppercase">
              Paystack {psStatus.mode}
            </span>
          ) : !psLoading ? (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-300">
              Setup Needed
            </span>
          ) : null}
          {sqlToken && (
            <button
              type="button"
              onClick={() => void handleRefresh()}
              className="p-1 rounded-md uc-surface border uc-border cursor-pointer"
              title="Refresh wallet account status"
            >
              <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-3 py-2 text-xs border flex items-start gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-600/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : feedback.type === 'err'
              ? 'bg-red-600/10 border-red-500/30 text-red-700 dark:text-red-300'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-200'
          }`}
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{feedback.text}</span>
        </div>
      )}

      {sqlSessionLoading && !sqlToken ? (
        <div className="text-xs uc-text-muted inline-flex items-center gap-2 py-1">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Syncing your wallet account…
        </div>
      ) : accountNumber ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div>
              <div className="text-[10px] uc-text-muted uppercase font-semibold">Bank Name</div>
              <div className="font-bold">{bankName || 'Paystack Partner Bank'}</div>
            </div>
            <div>
              <div className="text-[10px] uc-text-muted uppercase font-semibold">Account Name</div>
              <div className="font-bold">{accountName || '—'}</div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl uc-surface border uc-border px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="text-[10px] uc-text-muted uppercase font-semibold">Your Account Number</div>
              <div className="font-mono-num text-xl font-extrabold tracking-wider select-all break-all">
                {accountNumber}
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
          <p className="text-[11px] uc-text-muted inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300 shrink-0" />
            Transfer to this account number anytime — Paystack automatically credits your wallet balance.
          </p>
        </>
      ) : (
        <div className="space-y-2.5">
          <div className="rounded-xl uc-surface-alt border uc-border px-3.5 py-2.5 text-xs uc-text-muted space-y-1">
            {dvaStatus === 'pending' ? (
              <p>
                Your Paystack virtual bank account assignment is <strong>in progress</strong>. Tap the refresh icon above shortly or wait for confirmation.
              </p>
            ) : !psStatus?.configured ? (
              <p>
                Paystack is not connected yet. Add <strong>PAYSTACK_SECRET_KEY</strong> in <strong>Settings → Secrets</strong> so real bank transfer funding and virtual accounts can run.
              </p>
            ) : psStatus?.dvaAvailable === false ? (
              <p>
                Permanent NUBAN accounts are <strong>not enabled on this Paystack business yet</strong> (Paystack enables them only for approved Registered Businesses). Use <strong>Instant Fund with Paystack</strong> below — Paystack gives you a real bank transfer account number for each deposit and auto-credits your wallet!
              </p>
            ) : (
              <p>
                Generate your personal Paystack virtual bank account number, or fund immediately using <strong>Paystack Bank Transfer / Card</strong> below.
              </p>
            )}
            {sqlWallet?.dvaError && psStatus?.dvaAvailable !== false && (
              <p className="text-[11px] text-amber-800 dark:text-amber-300">
                Paystack note: {sqlWallet.dvaError}
              </p>
            )}
          </div>

          {showNeedContact && (
            <form onSubmit={handleCreateAccount} className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <input
                required
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Your email address (required)"
                className="w-full px-3 py-2 rounded-xl uc-surface border uc-border"
              />
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Phone number (e.g. +234 800...)"
                className="w-full px-3 py-2 rounded-xl uc-surface border uc-border"
              />
            </form>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowInstantPay((v) => !v)}
              className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                psStatus?.dvaAvailable === false
                  ? 'uc-btn-primary'
                  : 'bg-amber-400 hover:bg-amber-300 text-emerald-950'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              {showInstantPay ? 'Hide Instant Funding' : 'Instant Fund with Paystack (Transfer / Card)'}
            </button>
            <button
              type="button"
              disabled={creating}
              onClick={() => void handleCreateAccount()}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                psStatus?.dvaAvailable === false
                  ? 'uc-surface-alt border uc-border'
                  : 'uc-btn-primary'
              }`}
            >
              {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {psStatus?.dvaAvailable === false ? 'Re-check Permanent Account #' : 'Generate My Account Number (Paystack)'}
            </button>
          </div>
        </div>
      )}

      {showInstantPay && (
        <div className="pt-2 border-t uc-border space-y-2.5 text-xs">
          <form onSubmit={handleStartCheckout} className="flex flex-col sm:flex-row gap-2">
            <input
              required
              type="number"
              min={100}
              step="50"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              placeholder="Amount (NGN)"
              className="w-full sm:w-36 px-3 py-2 rounded-xl uc-surface border uc-border font-mono-num"
            />
            <input
              required
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="Receipt email"
              className="flex-1 px-3 py-2 rounded-xl uc-surface border uc-border"
            />
            <button
              type="submit"
              disabled={payBusy}
              className="px-4 py-2 rounded-xl uc-btn-primary font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
            >
              {payBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Pay via Paystack
            </button>
          </form>

          {payUrl && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl uc-surface border uc-border p-3">
              <a
                href={payUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-1.5 rounded-lg bg-[#0B5D3B] text-white font-bold text-xs inline-flex items-center gap-1.5"
              >
                Open Paystack Payment Page
              </a>
              {pendingRef && (
                <button
                  type="button"
                  disabled={verifyingRef}
                  onClick={() => void handleVerifyPendingRef()}
                  className="px-3.5 py-1.5 rounded-lg bg-amber-400 text-emerald-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {verifyingRef && <Loader2 className="w-3 h-3 animate-spin" />}
                  I&apos;ve Paid — Verify &amp; Credit
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
