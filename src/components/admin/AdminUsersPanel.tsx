import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Building2,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AppLanguage } from '../../lib/themes';

interface AdminUserRow {
  id: string;
  fullName: string;
  username: string | null;
  email: string | null;
  phoneNumber: string | null;
  role: 'user' | 'admin';
  language: AppLanguage;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  walletBalance: number;
  walletCurrency: string;
  virtualBankName: string | null;
  virtualAccountNumber: string | null;
  virtualAccountName: string | null;
  dvaStatus: 'none' | 'pending' | 'active' | 'error';
  dvaError: string | null;
  activityCount: number;
  activeSessions: number;
}

interface AdminSummary {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  adminCount: number;
  totalActivities: number;
  todayActivities: number;
}

interface ActivityRow {
  id: string;
  userId: string | null;
  actorLabel: string;
  userDeleted: boolean;
  action: string;
  category: string;
  target: string | null;
  details: string | null;
  ipAddress: string | null;
  createdAt: string;
}

const ACTIVITY_CATEGORIES = [
  'all',
  'auth',
  'admin',
  'navigation',
  'quran',
  'calculation',
  'bookmark',
  'profile',
  'audio',
  'radio',
  'prayer',
  'ai',
  'library',
  'general',
] as const;

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function categoryBadgeClass(category: string): string {
  switch (category) {
    case 'admin':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300';
    case 'auth':
      return 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300';
    case 'calculation':
      return 'bg-blue-500/15 text-blue-700 dark:text-blue-300';
    case 'quran':
    case 'bookmark':
      return 'bg-teal-500/15 text-teal-700 dark:text-teal-300';
    default:
      return 'bg-slate-500/15 text-slate-700 dark:text-slate-300';
  }
}

export function AdminUsersPanel() {
  const { sqlToken, sqlUser, sqlSessionLoading, retryFirebaseSqlSync, syncSqlUser, showToast } = useApp();
  const [subTab, setSubTab] = useState<'users' | 'activities'>('users');
  const [provisioningUserId, setProvisioningUserId] = useState<string | null>(null);
  const [bulkProvisioning, setBulkProvisioning] = useState(false);
  const [bulkFeedback, setBulkFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Users state
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [summary, setSummary] = useState<AdminSummary>({
    totalUsers: 0,
    activeUsers: 0,
    suspendedUsers: 0,
    adminCount: 0,
    totalActivities: 0,
    todayActivities: 0,
  });
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'user' | 'admin'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');

  // Activities state
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [activityUserId, setActivityUserId] = useState<string>('all');
  const [activityCategory, setActivityCategory] = useState<string>('all');
  const [activitySearch, setActivitySearch] = useState('');
  const [activityLimit, setActivityLimit] = useState<number>(150);

  // Edit profile modal
  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhoneNumber, setEditPhoneNumber] = useState('');
  const [editLanguage, setEditLanguage] = useState<AppLanguage>('en');
  const [editRole, setEditRole] = useState<'user' | 'admin'>('user');
  const [editIsActive, setEditIsActive] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Change password modal
  const [passwordTarget, setPasswordTarget] = useState<AdminUserRow | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [requireChangeOnLogin, setRequireChangeOnLogin] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Reset password modal
  const [resetTarget, setResetTarget] = useState<AdminUserRow | null>(null);
  const [resettingPassword, setResettingPassword] = useState(false);
  const [tempPasswordResult, setTempPasswordResult] = useState<string | null>(null);
  const [copiedTemp, setCopiedTemp] = useState(false);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<AdminUserRow | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);

  const authHeaders = useCallback((): HeadersInit => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (sqlToken) headers.Authorization = `Bearer ${sqlToken}`;
    return headers;
  }, [sqlToken]);

  const loadUsers = useCallback(async () => {
    if (!sqlToken) return;
    setLoadingUsers(true);
    setUsersError(null);
    try {
      const qs = new URLSearchParams();
      if (userSearch.trim()) qs.set('search', userSearch.trim());
      if (roleFilter !== 'all') qs.set('role', roleFilter);
      if (statusFilter !== 'all') qs.set('status', statusFilter);

      const res = await fetch(`/api/admin/users?${qs.toString()}`, {
        headers: authHeaders(),
      });
      const data = (await res.json().catch(() => ({}))) as {
        users?: AdminUserRow[];
        summary?: AdminSummary;
        error?: string;
      };
      if (!res.ok) {
        setUsersError(data.error || 'Unable to load users.');
        return;
      }
      setUsers(Array.isArray(data.users) ? data.users : []);
      if (data.summary) setSummary(data.summary);
    } catch {
      setUsersError('Could not reach the server to load user accounts.');
    } finally {
      setLoadingUsers(false);
    }
  }, [sqlToken, authHeaders, userSearch, roleFilter, statusFilter]);

  const loadActivities = useCallback(async () => {
    if (!sqlToken) return;
    setLoadingActivities(true);
    setActivityError(null);
    try {
      const qs = new URLSearchParams();
      if (activityUserId && activityUserId !== 'all') qs.set('userId', activityUserId);
      if (activityCategory !== 'all') qs.set('category', activityCategory);
      if (activitySearch.trim()) qs.set('search', activitySearch.trim());
      qs.set('limit', String(activityLimit));

      const res = await fetch(`/api/admin/activities?${qs.toString()}`, {
        headers: authHeaders(),
      });
      const data = (await res.json().catch(() => ({}))) as {
        activities?: ActivityRow[];
        error?: string;
      };
      if (!res.ok) {
        setActivityError(data.error || 'Unable to load activity log.');
        return;
      }
      setActivities(Array.isArray(data.activities) ? data.activities : []);
    } catch {
      setActivityError('Could not reach the server to load activities.');
    } finally {
      setLoadingActivities(false);
    }
  }, [sqlToken, authHeaders, activityUserId, activityCategory, activitySearch, activityLimit]);

  useEffect(() => {
    if (!sqlToken) return;
    const t = setTimeout(() => {
      void loadUsers();
    }, 150);
    return () => clearTimeout(t);
  }, [sqlToken, loadUsers]);

  useEffect(() => {
    if (!sqlToken || subTab !== 'activities') return;
    const t = setTimeout(() => {
      void loadActivities();
    }, 150);
    return () => clearTimeout(t);
  }, [sqlToken, subTab, loadActivities]);

  const openEditModal = (u: AdminUserRow) => {
    setModalError(null);
    setEditingUser(u);
    setEditFullName(u.fullName);
    setEditUsername(u.username ?? '');
    setEditEmail(u.email ?? '');
    setEditPhoneNumber(u.phoneNumber ?? '');
    setEditLanguage(u.language);
    setEditRole(u.role);
    setEditIsActive(u.isActive);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setModalError(null);
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(editingUser.id)}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          fullName: editFullName.trim(),
          username: editUsername.trim(),
          email: editEmail.trim(),
          phoneNumber: editPhoneNumber.trim(),
          language: editLanguage,
          role: editRole,
          isActive: editIsActive,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: {
          id: string;
          fullName: string;
          username: string | null;
          email: string | null;
          phoneNumber?: string | null;
          role: 'user' | 'admin';
          language: AppLanguage;
          isActive?: boolean;
          mustChangePassword?: boolean;
          lastLoginAt?: string | null;
          createdAt: string;
        };
        error?: string;
      };
      if (!res.ok) {
        setModalError(data.error || 'Could not save user profile changes.');
        return;
      }
      if (data.user && data.user.id === sqlUser?.id) {
        syncSqlUser(data.user);
      }
      setEditingUser(null);
      showToast(`Updated profile for ${editFullName.trim()}`);
      await loadUsers();
      if (subTab === 'activities') await loadActivities();
    } catch {
      setModalError('Server unreachable. Please try again.');
    } finally {
      setSavingEdit(false);
    }
  };

  const openPasswordModal = (u: AdminUserRow) => {
    setModalError(null);
    setPasswordTarget(u);
    setNewPassword('');
    setConfirmPassword('');
    setShowNewPassword(false);
    setRequireChangeOnLogin(false);
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordTarget) return;
    setModalError(null);
    if (newPassword.length < 8) {
      setModalError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setModalError('Passwords do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(passwordTarget.id)}/password`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ newPassword, mustChangePassword: requireChangeOnLogin }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setModalError(data.error || 'Unable to change user password.');
        return;
      }
      setPasswordTarget(null);
      showToast(`Password updated for ${passwordTarget.fullName}`);
      await loadUsers();
      if (subTab === 'activities') await loadActivities();
    } catch {
      setModalError('Server unreachable. Please try again.');
    } finally {
      setSavingPassword(false);
    }
  };

  const openResetModal = (u: AdminUserRow) => {
    setModalError(null);
    setResetTarget(u);
    setTempPasswordResult(null);
    setCopiedTemp(false);
  };

  const handleConfirmReset = async () => {
    if (!resetTarget) return;
    setModalError(null);
    setResettingPassword(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(resetTarget.id)}/reset-password`, {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = (await res.json().catch(() => ({}))) as {
        temporaryPassword?: string;
        error?: string;
      };
      if (!res.ok || !data.temporaryPassword) {
        setModalError(data.error || 'Unable to reset user password.');
        return;
      }
      setTempPasswordResult(data.temporaryPassword);
      showToast(`Password reset for ${resetTarget.fullName}`);
      await loadUsers();
    } catch {
      setModalError('Server unreachable. Please try again.');
    } finally {
      setResettingPassword(false);
    }
  };

  const handleCopyTemp = async () => {
    if (!tempPasswordResult) return;
    try {
      await navigator.clipboard.writeText(tempPasswordResult);
      setCopiedTemp(true);
      showToast('Temporary password copied');
      setTimeout(() => setCopiedTemp(false), 2500);
    } catch {
      showToast('Select and copy the temporary password manually.');
    }
  };

  const handleRevokeSessions = async (u: AdminUserRow) => {
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(u.id)}/revoke-sessions`, {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = (await res.json().catch(() => ({}))) as { revokedCount?: number; error?: string };
      if (!res.ok) {
        showToast(data.error || 'Unable to sign out user sessions.');
        return;
      }
      showToast(`Signed out ${data.revokedCount ?? 0} session(s) for ${u.fullName}`);
      await loadUsers();
    } catch {
      showToast('Server unreachable. Please try again.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setModalError(null);
    setDeletingUser(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setModalError(data.error || 'Unable to delete user account.');
        return;
      }
      const deletedName = deleteTarget.fullName;
      setDeleteTarget(null);
      if (activityUserId === deleteTarget.id) setActivityUserId('all');
      showToast(`Deleted account: ${deletedName}`);
      await loadUsers();
      if (subTab === 'activities') await loadActivities();
    } catch {
      setModalError('Server unreachable. Please try again.');
    } finally {
      setDeletingUser(false);
    }
  };

  const openUserActivities = (u: AdminUserRow) => {
    setActivityUserId(u.id);
    setSubTab('activities');
  };

  const handleProvisionUserAccount = async (u: AdminUserRow) => {
    setProvisioningUserId(u.id);
    setBulkFeedback(null);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(u.id)}/virtual-account`, {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = (await res.json().catch(() => ({}))) as {
        status?: string;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setBulkFeedback({ type: 'err', text: `${u.fullName}: ${data.error || 'Could not create Paystack account.'}` });
        showToast(data.error || 'Could not create Paystack account');
        return;
      }
      setBulkFeedback({ type: 'ok', text: `${u.fullName}: ${data.message || 'Virtual account updated.'}` });
      showToast(data.status === 'active' ? `Account number ready for ${u.fullName}!` : `Requested account for ${u.fullName}`);
      await loadUsers();
    } catch {
      setBulkFeedback({ type: 'err', text: 'Server unreachable while creating Paystack account.' });
    } finally {
      setProvisioningUserId(null);
    }
  };

  const handleBulkProvisionMissing = async () => {
    setBulkProvisioning(true);
    setBulkFeedback(null);
    try {
      const res = await fetch('/api/admin/paystack/provision-missing', {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = (await res.json().catch(() => ({}))) as {
        created?: number;
        pending?: number;
        skipped?: number;
        errors?: Array<{ name: string; error: string }>;
        error?: string;
      };
      if (!res.ok) {
        setBulkFeedback({ type: 'err', text: data.error || 'Could not provision Paystack accounts.' });
        return;
      }
      const summaryText = `Paystack check complete — Created: ${data.created ?? 0}, Pending: ${data.pending ?? 0}, Skipped: ${data.skipped ?? 0}${
        data.errors && data.errors.length > 0 ? `. First note: ${data.errors[0].name} (${data.errors[0].error})` : '.'
      }`;
      setBulkFeedback({ type: (data.created ?? 0) > 0 || (data.pending ?? 0) > 0 ? 'ok' : 'err', text: summaryText });
      showToast('Paystack batch check completed');
      await loadUsers();
    } catch {
      setBulkFeedback({ type: 'err', text: 'Server unreachable while provisioning Paystack accounts.' });
    } finally {
      setBulkProvisioning(false);
    }
  };

  if (!sqlToken) {
    return (
      <section className="uc-surface rounded-2xl p-6 space-y-3 border uc-border">
        <h2 className="text-base font-bold flex items-center gap-2">
          <Users className="w-4 h-4 uc-gold-text" />
          User Control Panel
        </h2>
        {sqlSessionLoading ? (
          <p className="text-xs uc-text-muted inline-flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Activating administrator User Control Panel…
          </p>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs uc-text-muted">
              Click below to connect your verified administrator session and activate full user editing, password resets, activity tracking, and Paystack account creation.
            </p>
            <button
              type="button"
              onClick={() => void retryFirebaseSqlSync()}
              className="px-4 py-2 rounded-xl uc-btn-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Activate User Control Panel
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="uc-surface rounded-2xl p-5 md:p-6 space-y-5 border uc-border">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Users className="w-5 h-5 uc-gold-text" />
            User Control Panel
          </h2>
          <p className="text-xs uc-text-muted mt-0.5">
            Manage all users (including admin): edit full names, phone numbers, emails, usernames, change or reset passwords, delete users, and inspect every recorded action.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSubTab('users')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'users' ? 'uc-btn-primary' : 'uc-surface-alt border uc-border'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            All Users ({summary.totalUsers})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('activities')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'activities' ? 'uc-btn-primary' : 'uc-surface-alt border uc-border'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            All Activities ({summary.totalActivities})
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Users', value: summary.totalUsers, tone: '' },
          { label: 'Active', value: summary.activeUsers, tone: 'text-emerald-700 dark:text-emerald-300' },
          { label: 'Suspended', value: summary.suspendedUsers, tone: 'text-red-700 dark:text-red-300' },
          { label: 'Admins', value: summary.adminCount, tone: 'uc-gold-text' },
          { label: 'Total Activities', value: summary.totalActivities, tone: '' },
          { label: 'Today Events', value: summary.todayActivities, tone: 'text-emerald-700 dark:text-emerald-300' },
        ].map((item) => (
          <div key={item.label} className="rounded-xl uc-surface-alt border uc-border px-3.5 py-3">
            <div className="text-[11px] uc-text-muted">{item.label}</div>
            <div className={`font-mono-num text-xl font-bold mt-0.5 ${item.tone}`}>{item.value}</div>
          </div>
        ))}
      </div>

      {/* ALL USERS TAB */}
      {subTab === 'users' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 uc-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name, phone, account #, @username, email, or user ID..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border"
              />
            </div>
            <button
              type="button"
              disabled={bulkProvisioning}
              onClick={() => void handleBulkProvisionMissing()}
              className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
              title="Create Paystack virtual bank account numbers for all users who don't have one yet"
            >
              {bulkProvisioning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Create Missing Paystack Accounts
            </button>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | 'user' | 'admin')}
              className="px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border"
            >
              <option value="all">All Roles</option>
              <option value="user">Users Only</option>
              <option value="admin">Admins Only</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'suspended')}
              className="px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
            <button
              type="button"
              onClick={() => void loadUsers()}
              className="px-3.5 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingUsers ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {bulkFeedback && (
            <div
              className={`rounded-xl border text-xs px-4 py-3 ${
                bulkFeedback.type === 'ok'
                  ? 'bg-emerald-600/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-200'
              }`}
            >
              {bulkFeedback.text}
            </div>
          )}

          {usersError && (
            <div className="rounded-xl bg-red-600/10 border border-red-500/30 text-red-700 dark:text-red-300 text-xs px-4 py-3">
              {usersError}
            </div>
          )}

          {loadingUsers && users.length === 0 ? (
            <div className="py-10 text-center text-xs uc-text-muted inline-flex items-center justify-center gap-2 w-full">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading user accounts…
            </div>
          ) : users.length === 0 ? (
            <div className="py-10 text-center text-xs uc-text-muted">
              No users match the current filter.
            </div>
          ) : (
            <div className="space-y-3">
              {users.map((u) => {
                const isSelf = u.id === sqlUser?.id;
                return (
                  <article
                    key={u.id}
                    className="rounded-2xl uc-surface-alt border uc-border p-4 space-y-3"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold truncate">{u.fullName}</span>
                          {isSelf && (
                            <span className="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-700 dark:text-blue-300 text-[10px] font-bold uppercase">
                              You
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                              u.role === 'admin'
                                ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                : 'bg-slate-500/15 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {u.role}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase inline-flex items-center gap-1 ${
                              u.isActive
                                ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-red-600/15 text-red-700 dark:text-red-300'
                            }`}
                          >
                            {u.isActive ? <UserCheck className="w-3 h-3" /> : <UserX className="w-3 h-3" />}
                            {u.isActive ? 'Active' : 'Suspended'}
                          </span>
                          {u.mustChangePassword && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                              Reset Pending
                            </span>
                          )}
                        </div>

                        <div className="text-xs uc-text-muted flex flex-wrap gap-x-3 gap-y-0.5">
                          <span>{u.username ? `@${u.username}` : 'No username'}</span>
                          <span>{u.email || 'No email'}</span>
                          <span>{u.phoneNumber || 'No phone'}</span>
                          <span>Lang: {u.language.toUpperCase()}</span>
                          <span className="font-mono-num">
                            Wallet: {u.walletCurrency} {u.walletBalance.toLocaleString()}
                          </span>
                        </div>

                        <div className="text-[11px] flex flex-wrap items-center gap-2">
                          {u.virtualAccountNumber ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 font-mono-num font-bold">
                              <Building2 className="w-3 h-3" />
                              {u.virtualBankName || 'Paystack'}: {u.virtualAccountNumber}
                            </span>
                          ) : u.dvaStatus === 'pending' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 font-semibold">
                              Paystack Account Pending
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-500/15 text-slate-700 dark:text-slate-300">
                              No wallet account # yet
                            </span>
                          )}
                        </div>

                        <div className="text-[11px] uc-text-muted flex flex-wrap gap-x-3 gap-y-0.5">
                          <span>Joined: {formatDateShort(u.createdAt)}</span>
                          <span>Last login: {formatDateTime(u.lastLoginAt)}</span>
                          <span className="font-semibold">
                            {u.activityCount} activity event{u.activityCount === 1 ? '' : 's'}
                          </span>
                          <span>
                            {u.activeSessions} active session{u.activeSessions === 1 ? '' : 's'}
                          </span>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {!u.virtualAccountNumber && (
                          <button
                            type="button"
                            disabled={provisioningUserId === u.id}
                            onClick={() => void handleProvisionUserAccount(u)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0B5D3B] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:opacity-90 disabled:opacity-50"
                            title="Create a Paystack virtual bank account number for this user"
                          >
                            {provisioningUserId === u.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                            )}
                            Create Account #
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openUserActivities(u)}
                          className="px-2.5 py-1.5 rounded-lg uc-surface border uc-border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                          title="View all activities for this user"
                        >
                          <Activity className="w-3.5 h-3.5 uc-gold-text" />
                          Activity
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          className="px-2.5 py-1.5 rounded-lg uc-surface border uc-border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                          title="Edit user profile"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openPasswordModal(u)}
                          className="px-2.5 py-1.5 rounded-lg uc-surface border uc-border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                          title="Set a new password"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          Password
                        </button>
                        <button
                          type="button"
                          onClick={() => openResetModal(u)}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                          title="Generate temporary reset password"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reset
                        </button>
                        {u.activeSessions > 0 && (
                          <button
                            type="button"
                            onClick={() => void handleRevokeSessions(u)}
                            className="px-2.5 py-1.5 rounded-lg uc-surface border uc-border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                            title="Force sign-out on all devices"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            Sign Out
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => {
                            setModalError(null);
                            setDeleteTarget(u);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-red-600/15 text-red-700 dark:text-red-300 border border-red-500/30 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                          title={isSelf ? 'Cannot delete your own account' : 'Delete user account'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ALL ACTIVITIES TAB */}
      {subTab === 'activities' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_180px_160px_110px_auto] gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 uc-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={activitySearch}
                onChange={(e) => setActivitySearch(e.target.value)}
                placeholder="Search user, action, target, or details..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border"
              />
            </div>

            <select
              value={activityUserId}
              onChange={(e) => setActivityUserId(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border"
            >
              <option value="all">All Users</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} {u.username ? `(@${u.username})` : ''}
                </option>
              ))}
            </select>

            <select
              value={activityCategory}
              onChange={(e) => setActivityCategory(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border"
            >
              {ACTIVITY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'all' ? 'All Categories' : cat.charAt(0).toUpperCase() + cat.slice(1)}
                </option>
              ))}
            </select>

            <select
              value={activityLimit}
              onChange={(e) => setActivityLimit(Number(e.target.value))}
              className="px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border"
            >
              <option value={50}>Last 50</option>
              <option value={150}>Last 150</option>
              <option value={300}>Last 300</option>
            </select>

            <button
              type="button"
              onClick={() => void loadActivities()}
              className="px-3.5 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingActivities ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {activityUserId !== 'all' && (
            <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl uc-surface-alt border uc-border text-xs">
              <span>
                Showing activity for:{' '}
                <strong>
                  {users.find((u) => u.id === activityUserId)?.fullName || activityUserId}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => setActivityUserId('all')}
                className="text-[11px] font-bold uc-gold-text cursor-pointer"
              >
                Show all users
              </button>
            </div>
          )}

          {activityError && (
            <div className="rounded-xl bg-red-600/10 border border-red-500/30 text-red-700 dark:text-red-300 text-xs px-4 py-3">
              {activityError}
            </div>
          )}

          {loadingActivities && activities.length === 0 ? (
            <div className="py-10 text-center text-xs uc-text-muted inline-flex items-center justify-center gap-2 w-full">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading activity log…
            </div>
          ) : activities.length === 0 ? (
            <div className="py-10 text-center text-xs uc-text-muted">
              No activities recorded for the current filter yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border uc-border">
              <table className="w-full text-left text-xs min-w-[680px]">
                <thead className="uc-surface-alt border-b uc-border text-[11px] uc-text-muted uppercase">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Time</th>
                    <th className="px-3.5 py-2.5 font-semibold">User</th>
                    <th className="px-3.5 py-2.5 font-semibold">Category</th>
                    <th className="px-3.5 py-2.5 font-semibold">Action &amp; Details</th>
                    <th className="px-3.5 py-2.5 font-semibold">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y uc-border">
                  {activities.map((a) => (
                    <tr key={a.id} className="hover:bg-black/3 dark:hover:bg-white/3">
                      <td className="px-3.5 py-2.5 whitespace-nowrap font-mono-num uc-text-muted">
                        {formatDateTime(a.createdAt)}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="font-semibold">{a.actorLabel}</div>
                        {a.userDeleted && (
                          <div className="text-[10px] text-red-600 dark:text-red-400">Deleted user</div>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${categoryBadgeClass(
                            a.category
                          )}`}
                        >
                          {a.category}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="font-semibold">{a.action}</div>
                        {(a.target || a.details) && (
                          <div className="text-[11px] uc-text-muted mt-0.5 break-words">
                            {a.target ? <span>Target: {a.target}</span> : null}
                            {a.target && a.details ? ' · ' : ''}
                            {a.details ? <span>{a.details}</span> : null}
                          </div>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono-num text-[11px] uc-text-muted whitespace-nowrap">
                        {a.ipAddress || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* EDIT PROFILE MODAL */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="uc-surface border uc-border rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold flex items-center gap-2">
                <Pencil className="w-4 h-4 uc-gold-text" />
                Edit User Profile
              </h3>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1.5 rounded-lg uc-surface-alt cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="rounded-xl bg-red-600/10 border border-red-500/30 text-red-700 dark:text-red-300 text-xs px-3 py-2">
                {modalError}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold uc-text-muted mb-1">Full Name</label>
                <input
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold uc-text-muted mb-1">Username</label>
                  <input
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    placeholder="username"
                    className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border"
                  />
                </div>
                <div>
                  <label className="block font-semibold uc-text-muted mb-1">Language</label>
                  <select
                    value={editLanguage}
                    onChange={(e) => setEditLanguage(e.target.value as AppLanguage)}
                    className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border"
                  >
                    <option value="en">English (EN)</option>
                    <option value="ha">Hausa (HA)</option>
                    <option value="ar">Arabic (AR)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold uc-text-muted mb-1">Email Address</label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="Optional email address"
                    className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border"
                  />
                </div>
                <div>
                  <label className="block font-semibold uc-text-muted mb-1">Phone Number</label>
                  <input
                    type="tel"
                    maxLength={24}
                    value={editPhoneNumber}
                    onChange={(e) => setEditPhoneNumber(e.target.value)}
                    placeholder="+234 800 000 0000"
                    className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold uc-text-muted mb-1">Role</label>
                  <select
                    value={editRole}
                    disabled={editingUser.id === sqlUser?.id}
                    onChange={(e) => setEditRole(e.target.value as 'user' | 'admin')}
                    className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border disabled:opacity-60"
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold uc-text-muted mb-1">Account Status</label>
                  <select
                    value={editIsActive ? 'active' : 'suspended'}
                    disabled={editingUser.id === sqlUser?.id}
                    onChange={(e) => setEditIsActive(e.target.value === 'active')}
                    className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border disabled:opacity-60"
                  >
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-4 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 rounded-xl uc-btn-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CHANGE PASSWORD MODAL */}
      {passwordTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSavePassword}
            className="uc-surface border uc-border rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold flex items-center gap-2">
                <KeyRound className="w-4 h-4 uc-gold-text" />
                Change Password
              </h3>
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                className="p-1.5 rounded-lg uc-surface-alt cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs uc-text-muted">
              Set a new password for <strong>{passwordTarget.fullName}</strong>. All their other active sessions will be signed out immediately.
            </p>

            {modalError && (
              <div className="rounded-xl bg-red-600/10 border border-red-500/30 text-red-700 dark:text-red-300 text-xs px-3 py-2">
                {modalError}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold uc-text-muted mb-1">New Password (min 8 chars)</label>
                <div className="relative">
                  <input
                    required
                    minLength={8}
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3 py-2 pr-9 rounded-xl uc-surface-alt border uc-border"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 uc-text-muted cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block font-semibold uc-text-muted mb-1">Confirm New Password</label>
                <input
                  required
                  minLength={8}
                  type={showNewPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border"
                />
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireChangeOnLogin}
                  onChange={(e) => setRequireChangeOnLogin(e.target.checked)}
                  className="accent-[#0B5D3B] w-4 h-4"
                />
                <span>Prompt user to change password on next sign-in</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                className="px-4 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingPassword}
                className="px-4 py-2 rounded-xl uc-btn-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {savingPassword && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Update Password
              </button>
            </div>
          </form>
        </div>
      )}

      {/* RESET PASSWORD MODAL */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="uc-surface border uc-border rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold flex items-center gap-2">
                <RotateCcw className="w-4 h-4 uc-gold-text" />
                Reset User Password
              </h3>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1.5 rounded-lg uc-surface-alt cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="rounded-xl bg-red-600/10 border border-red-500/30 text-red-700 dark:text-red-300 text-xs px-3 py-2">
                {modalError}
              </div>
            )}

            {!tempPasswordResult ? (
              <>
                <p className="text-xs uc-text-muted leading-relaxed">
                  Generate a one-time temporary password for <strong>{resetTarget.fullName}</strong>. Their current password will stop working and all active sessions will be signed out. They will be prompted to set a new password after signing in.
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setResetTarget(null)}
                    className="px-4 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={resettingPassword}
                    onClick={() => void handleConfirmReset()}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-emerald-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {resettingPassword && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Generate Temporary Password
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <p className="text-xs uc-text-muted">
                  Share this temporary password securely with <strong>{resetTarget.fullName}</strong>. For security, it is only shown once and cannot be retrieved again.
                </p>
                <div className="flex items-center gap-2 p-3 rounded-xl uc-surface-alt border border-[#FACC15]/50">
                  <code className="flex-1 text-sm font-bold font-mono-num select-all break-all">
                    {tempPasswordResult}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyTemp()}
                    className="px-3 py-1.5 rounded-lg uc-btn-primary text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {copiedTemp ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedTemp ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setResetTarget(null)}
                    className="px-4 py-2 rounded-xl uc-btn-primary text-xs font-bold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* DELETE USER CONFIRMATION MODAL */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="uc-surface border uc-border rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-red-700 dark:text-red-300 flex items-center gap-2">
                <Trash2 className="w-4 h-4" />
                Delete User Account
              </h3>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="p-1.5 rounded-lg uc-surface-alt cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="rounded-xl bg-red-600/10 border border-red-500/30 text-red-700 dark:text-red-300 text-xs px-3 py-2">
                {modalError}
              </div>
            )}

            <p className="text-xs leading-relaxed">
              Permanently delete <strong>{deleteTarget.fullName}</strong>{' '}
              ({deleteTarget.username ? `@${deleteTarget.username}` : deleteTarget.email || deleteTarget.id})?
              Their wallet and active sessions will be removed. Historical activity entries remain in the audit log marked as deleted user.
            </p>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingUser}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {deletingUser && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="text-[11px] uc-text-muted flex items-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300 shrink-0" />
        All admin changes are verified server-side, passwords are never stored in plain text, and every action is recorded in the activity log.
      </div>
    </section>
  );
}
