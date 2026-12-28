import { useCallback, useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Building2, Check, CheckCircle2, Copy, Loader2, RefreshCw, Wallet, XCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { db } from '../../lib/firebase';
import {
  OfficialFundingAccountCard,
  useWalletFundingInfo,
} from '../OfficialFundingAccountCard';
import { usePaystackStatus } from '../PaystackVirtualAccountCard';

interface SqlDepositRow {
  id: string;
  userId: string;
  userName: string;
  username: string | null;
  userEmail: string | null;
  amount: number;
  currency: string;
  paymentMethod: string;
  paymentReference: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote: string;
  createdAt: string;
}

export function AdminWalletAccountPanel() {
  const { sqlToken, user, showToast } = useApp();
  const [refreshTick, setRefreshTick] = useState(0);
  const { info, loading, setInfo } = useWalletFundingInfo(refreshTick);
  const { status: psStatus, reload: reloadPaystack } = usePaystackStatus();
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const [bankName, setBankName] = useState('');
  const [accountName, setAccountName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [currency, setCurrency] = useState('NGN');
  const [instructions, setInstructions] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [deposits, setDeposits] = useState<SqlDepositRow[]>([]);
  const [loadingDeps, setLoadingDeps] = useState(false);
  const [depNotes, setDepNotes] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  useEffect(() => {
    if (!info) return;
    setBankName(info.bankName || '');
    setAccountName(info.accountName || '');
    setAccountNumber(info.accountNumber || '');
    setCurrency(info.currency || 'NGN');
    setInstructions(info.instructions || '');
  }, [info]);

  const loadDeposits = useCallback(async () => {
    if (!sqlToken) return;
    setLoadingDeps(true);
    try {
      const res = await fetch('/api/admin/wallet/deposits', {
        headers: { Authorization: `Bearer ${sqlToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { deposits?: SqlDepositRow[] };
      setDeposits(Array.isArray(data.deposits) ? data.deposits : []);
    } catch {
      // ignore transient error
    } finally {
      setLoadingDeps(false);
    }
  }, [sqlToken]);

  useEffect(() => {
    void loadDeposits();
  }, [loadDeposits]);

  const handleSaveFundingAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMsg(null);
    if (!sqlToken) {
      setSaveMsg({
        type: 'err',
        text: 'Sign in with your built-in administrator account (username/email) to save the official bank account.',
      });
      return;
    }
    const cleanBank = bankName.trim();
    const cleanAccName = accountName.trim();
    const cleanAccNo = accountNumber.trim();
    if (!cleanBank || !cleanAccName || !cleanAccNo) {
      setSaveMsg({
        type: 'err',
        text: 'Bank Name, Account Name, and Account Number are all required.',
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/admin/wallet/funding-info', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sqlToken}`,
        },
        body: JSON.stringify({
          bankName: cleanBank,
          accountName: cleanAccName,
          accountNumber: cleanAccNo,
          currency: currency.trim().toUpperCase() || 'NGN',
          instructions: instructions.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        bankName?: string;
        accountName?: string;
        accountNumber?: string;
        currency?: string;
        instructions?: string;
        error?: string;
      };
      if (!res.ok) {
        setSaveMsg({ type: 'err', text: data.error || 'Could not save bank account details.' });
        return;
      }

      setInfo({
        bankName: data.bankName ?? cleanBank,
        accountName: data.accountName ?? cleanAccName,
        accountNumber: data.accountNumber ?? cleanAccNo,
        currency: data.currency ?? currency,
        instructions: data.instructions ?? instructions,
      });

      // Mirror formatted bank details into Firestore paymentInstructions when Firebase admin is also signed in
      if (user) {
        const formattedInstructions = [
          `Bank: ${cleanBank}`,
          `Account Name: ${cleanAccName}`,
          `Account Number: ${cleanAccNo}`,
          instructions.trim(),
        ]
          .filter(Boolean)
          .join('\n')
          .slice(0, 1000);
        setDoc(
          doc(db, 'appConfig', 'teacherPricing'),
          {
            paymentInstructions: formattedInstructions,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch(() => null);
      }

      setRefreshTick((v) => v + 1);
      setSaveMsg({
        type: 'ok',
        text: 'Official wallet funding account saved! Users can now see and copy it in their wallet.',
      });
      showToast('Wallet funding bank account updated');
    } catch {
      setSaveMsg({ type: 'err', text: 'Server unreachable. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const reviewDeposit = async (dep: SqlDepositRow, decision: 'approved' | 'rejected') => {
    if (!sqlToken) return;
    setReviewingId(dep.id);
    try {
      const res = await fetch(`/api/admin/wallet/deposits/${encodeURIComponent(dep.id)}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sqlToken}`,
        },
        body: JSON.stringify({
          decision,
          reviewNote: (depNotes[dep.id] ?? '').trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        showToast(data.error || 'Could not process deposit.');
        return;
      }
      showToast(
        decision === 'approved'
          ? `Credited ${dep.currency} ${dep.amount.toLocaleString()} to ${dep.userName}'s wallet!`
          : 'Deposit request rejected.'
      );
      await loadDeposits();
    } catch {
      showToast('Server unreachable. Please try again.');
    } finally {
      setReviewingId(null);
    }
  };

  const pendingCount = deposits.filter((d) => d.status === 'pending').length;

  const webhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${psStatus?.webhookPath || '/api/webhooks/paystack'}`
      : psStatus?.webhookPath || '/api/webhooks/paystack';

  const copyWebhookUrl = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopiedWebhook(true);
      showToast('Paystack webhook URL copied');
      setTimeout(() => setCopiedWebhook(false), 2000);
    } catch {
      showToast('Select and copy the webhook URL manually.');
    }
  };

  return (
    <div className="space-y-5">
      {/* PAYSTACK VIRTUAL ACCOUNTS STATUS */}
      <section className="uc-surface rounded-2xl p-5 md:p-6 space-y-3 border uc-border">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <Wallet className="w-4 h-4 uc-gold-text" />
              Paystack Automatic Virtual Accounts
            </h2>
            <p className="text-xs uc-text-muted mt-0.5">
              Each user receives their own dedicated Nigerian bank account number via Paystack. Transfers auto-credit their wallet immediately.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase ${
                psStatus?.configured
                  ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
              }`}
            >
              {psStatus?.configured ? `Connected (${psStatus.mode})` : 'Key Missing'}
            </span>
            <button
              type="button"
              onClick={() => void reloadPaystack(true)}
              className="px-2.5 py-1.5 rounded-lg uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Check
            </button>
          </div>
        </div>

        {!psStatus?.configured ? (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 text-xs space-y-1.5">
            <p className="font-bold text-amber-900 dark:text-amber-200">
              Action needed to activate Paystack wallet funding:
            </p>
            <ol className="list-decimal list-inside space-y-1 uc-text-muted">
              <li>Open <strong>Settings → Secrets</strong> in AI Studio.</li>
              <li>Add <strong>PAYSTACK_SECRET_KEY</strong> (your Paystack secret key starting with <code>sk_live_</code> or <code>sk_test_</code>).</li>
              <li>Optional: add <strong>PAYSTACK_PREFERRED_BANK</strong> (defaults to <code>wema-bank</code> in live mode, <code>test-bank</code> in test mode).</li>
              <li>Paste the webhook URL below into your Paystack Dashboard so transfers auto-credit wallets instantly.</li>
            </ol>
          </div>
        ) : psStatus?.dvaAvailable === false ? (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 text-xs space-y-1.5">
            <p className="font-bold text-amber-900 dark:text-amber-200">
              Paystack Connected — Permanent NUBAN Not Enabled on Your Business Yet
            </p>
            <p className="uc-text-muted leading-relaxed">
              Your Paystack account works right now for <strong>Instant Paystack Bank Transfer Checkout</strong> (Paystack shows a real one-time bank account number for every deposit and auto-credits wallets). To unlock permanent per-user NUBAN accounts, upgrade from <strong>Starter Business</strong> to a <strong>Registered Business</strong> in Paystack Dashboard and request <strong>Dedicated Virtual Accounts</strong> activation from Paystack support, then click <strong>Check</strong> above.
            </p>
          </div>
        ) : (
          <div className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-600/10 border border-emerald-500/30 rounded-xl px-3.5 py-2.5">
            Paystack is connected in <strong>{psStatus.mode.toUpperCase()}</strong> mode (preferred bank: <strong>{psStatus.preferredBank}</strong>). Use <strong>Create Missing Paystack Accounts</strong> in the User Control Panel above to assign account numbers to every user.
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl uc-surface-alt border uc-border px-3.5 py-2.5 text-xs">
          <div className="flex-1 min-w-0">
            <div className="text-[10px] uc-text-muted uppercase font-semibold">Paystack Webhook URL</div>
            <div className="font-mono-num truncate select-all">{webhookUrl}</div>
          </div>
          <button
            type="button"
            onClick={() => void copyWebhookUrl()}
            className="px-3 py-1.5 rounded-lg uc-btn-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            {copiedWebhook ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedWebhook ? 'Copied' : 'Copy Webhook'}
          </button>
        </div>
      </section>

      <section className="uc-surface rounded-2xl p-5 md:p-6 space-y-4 border uc-border">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <Building2 className="w-4 h-4 uc-gold-text" />
              Fallback Official Funding Account (Manual Bank Transfer)
            </h2>
            <p className="text-xs uc-text-muted mt-0.5">
              Enter your official Bank Name, Account Name, and Account Number so users can copy it and fund their wallets.
            </p>
          </div>
          {loading && <Loader2 className="w-4 h-4 animate-spin uc-text-muted" />}
        </div>

        {saveMsg && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs border ${
              saveMsg.type === 'ok'
                ? 'bg-emerald-600/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-red-600/10 border-red-500/30 text-red-700 dark:text-red-300'
            }`}
          >
            {saveMsg.text}
          </div>
        )}

        <form onSubmit={handleSaveFundingAccount} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold uc-text-muted mb-1">Bank Name</label>
              <input
                required
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g., Jaiz Bank / GTBank"
                className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border"
              />
            </div>
            <div>
              <label className="block font-semibold uc-text-muted mb-1">Account Name</label>
              <input
                required
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="e.g., UMMAH CONNECT LTD"
                className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border"
              />
            </div>
            <div>
              <label className="block font-semibold uc-text-muted mb-1">Account Number</label>
              <input
                required
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="Enter official account number"
                className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold uc-text-muted mb-1">Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border"
              >
                <option value="NGN">NGN (₦)</option>
                <option value="USD">USD ($)</option>
                <option value="GBP">GBP (£)</option>
                <option value="EUR">EUR (€)</option>
                <option value="SAR">SAR</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold uc-text-muted mb-1">
              Extra Transfer Instructions (Optional)
            </label>
            <textarea
              rows={2}
              maxLength={1000}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="e.g., Put your @username as the transfer narration, then submit the reference below."
              className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl uc-btn-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Save Official Bank Account
          </button>
        </form>

        <div className="pt-2">
          <div className="text-[11px] font-semibold uc-text-muted mb-2">Live Preview (As Users See It)</div>
          <OfficialFundingAccountCard
            info={{ bankName, accountName, accountNumber, currency, instructions }}
            compact
            onCopied={showToast}
          />
        </div>
      </section>

      {sqlToken && (
        <section className="uc-surface rounded-2xl p-5 md:p-6 space-y-4 border uc-border">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Wallet className="w-4 h-4 uc-gold-text" />
              User Wallet Deposit Requests
            </h2>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uc-gold-text">
                {pendingCount} awaiting credit
              </span>
              <button
                type="button"
                onClick={() => void loadDeposits()}
                className="px-3 py-1.5 rounded-lg uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingDeps ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>

          {deposits.length === 0 ? (
            <p className="text-xs uc-text-muted">No wallet deposit requests submitted yet.</p>
          ) : (
            <div className="space-y-3">
              {deposits.map((dep) => (
                <article
                  key={dep.id}
                  className="p-4 rounded-2xl uc-surface-alt border uc-border space-y-2.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="text-xs space-y-0.5">
                      <div className="text-sm font-bold">{dep.userName}</div>
                      <div className="uc-text-muted">
                        {dep.username ? `@${dep.username}` : dep.userEmail || dep.userId} ·{' '}
                        <strong className="font-mono-num text-[#0B5D3B] dark:text-emerald-300">
                          {dep.currency} {dep.amount.toLocaleString()}
                        </strong>
                      </div>
                      <div>
                        <strong>Reference:</strong>{' '}
                        <span className="font-mono-num">{dep.paymentReference}</span> (
                        {dep.paymentMethod.replace('_', ' ')})
                      </div>
                      {dep.reviewNote && (
                        <div className="uc-text-muted">Note: {dep.reviewNote}</div>
                      )}
                    </div>
                    <span
                      className={`text-[11px] font-bold uppercase px-2.5 py-1 rounded-lg self-start ${
                        dep.status === 'approved'
                          ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                          : dep.status === 'rejected'
                          ? 'bg-red-600/15 text-red-700 dark:text-red-300'
                          : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {dep.status}
                    </span>
                  </div>

                  {dep.status === 'pending' && (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        value={depNotes[dep.id] ?? ''}
                        onChange={(e) =>
                          setDepNotes((prev) => ({ ...prev, [dep.id]: e.target.value }))
                        }
                        maxLength={500}
                        placeholder="Optional verification note"
                        className="flex-1 px-3 py-2 text-xs rounded-xl uc-surface border uc-border"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={reviewingId === dep.id}
                          onClick={() => void reviewDeposit(dep, 'approved')}
                          className="px-3.5 py-2 rounded-xl bg-[#0B5D3B] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve &amp; Credit
                        </button>
                        <button
                          type="button"
                          disabled={reviewingId === dep.id}
                          onClick={() => void reviewDeposit(dep, 'rejected')}
                          className="px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
