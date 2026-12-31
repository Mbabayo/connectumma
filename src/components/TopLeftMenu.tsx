import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Calendar,
  Clapperboard,
  Coins,
  Compass,
  Download,
  GraduationCap,
  Headphones,
  HeartHandshake,
  Home,
  Library,
  MapPin,
  Menu,
  MessageSquareText,
  Mic,
  Moon,
  Radio,
  Scale,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  Video,
  X,
} from 'lucide-react';
import { ActiveRoute, useApp } from '../context/AppContext';
import { TRANSLATIONS } from '../lib/i18n';
import { BrandEmblem } from './IslamicPatterns';

interface MenuItem {
  id: ActiveRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

interface MenuGroup {
  title: string;
  items: MenuItem[];
}

interface TopLeftMenuProps {
  onOpenInstall?: () => void;
}

export function TopLeftMenu({ onOpenInstall }: TopLeftMenuProps) {
  const { route, setRoute, prefs, user, sqlUser, isAdmin, setPreferredAuthMode } = useApp();
  const [open, setOpen] = useState(false);
  const t = TRANSLATIONS[prefs.language];

  const groupTitles = useMemo(() => {
    if (prefs.language === 'ar') {
      return {
        main: 'الرئيسية',
        quran: 'القرآن والتعلم',
        live: 'البث والإعلام',
        worship: 'العبادة والأدوات',
        account: 'الحساب والتطبيق',
        menuLabel: 'القائمة الرئيسية',
        openMenu: 'فتح القائمة',
        closeMenu: 'إغلاق القائمة',
        guest: 'زائر',
        signInSignup: 'تسجيل الدخول / إنشاء حساب',
      };
    }
    if (prefs.language === 'ha') {
      return {
        main: 'Babban Sashe',
        quran: "Alƙur'ani da Ilmantarwa",
        live: 'Watsa Shirye-shirye',
        worship: 'Ibada da Kayan Aiki',
        account: 'Asusu da App',
        menuLabel: 'Babban Menu',
        openMenu: 'Buɗe menu',
        closeMenu: 'Rufe menu',
        guest: 'Baƙo',
        signInSignup: 'Shiga / Yi Rajista',
      };
    }
    return {
      main: 'Main',
      quran: "Qur'an & Learning",
      live: 'Live & Media',
      worship: 'Worship & Tools',
      account: 'Account & App',
      menuLabel: 'All Menus',
      openMenu: 'Open navigation menu',
      closeMenu: 'Close navigation menu',
      guest: 'Guest User',
      signInSignup: 'Sign In / Create Account',
    };
  }, [prefs.language]);

  const groups: MenuGroup[] = useMemo(
    () => [
      {
        title: groupTitles.main,
        items: [
          { id: 'home', label: t.navHome, icon: Home },
          { id: 'linguapath', label: t.modules.linguapath, icon: GraduationCap },
          { id: 'daily', label: t.modules.daily, icon: Sparkles },
          { id: 'ai', label: t.modules.ai, icon: MessageSquareText },
        ],
      },
      {
        title: groupTitles.quran,
        items: [
          { id: 'quran', label: t.modules.quran, icon: BookOpen },
          { id: 'audio', label: t.modules.audio, icon: Headphones },
          { id: 'video-quran', label: t.modules.videoQuran, icon: Clapperboard },
          { id: 'recitation', label: t.modules.recitation, icon: Mic },
          { id: 'hifz', label: t.modules.hifz, icon: GraduationCap },
          { id: 'teachers', label: t.modules.teachers, icon: Users },
          { id: 'courses', label: t.modules.courses, icon: GraduationCap },
          { id: 'library', label: t.modules.library, icon: Library },
          { id: 'family', label: t.modules.family, icon: HeartHandshake },
        ],
      },
      {
        title: groupTitles.live,
        items: [
          { id: 'live-fm', label: t.modules.liveFm, icon: Radio },
          { id: 'fb-live', label: t.modules.fbLive, icon: Video },
        ],
      },
      {
        title: groupTitles.worship,
        items: [
          { id: 'prayers', label: t.modules.prayers, icon: Moon },
          { id: 'azkar', label: t.modules.azkar, icon: Sparkles },
          { id: 'qibla', label: t.modules.qibla, icon: Compass },
          { id: 'calendar', label: t.modules.calendar, icon: Calendar },
          { id: 'masjids', label: t.modules.masjids, icon: MapPin },
          { id: 'inheritance', label: t.modules.inheritance, icon: Scale },
          { id: 'zakat', label: t.modules.zakat, icon: Coins },
        ],
      },
      {
        title: groupTitles.account,
        items: [
          { id: 'profile', label: t.navProfile, icon: User },
          ...(isAdmin
            ? [{ id: 'admin' as ActiveRoute, label: t.modules.admin, icon: ShieldCheck, adminOnly: true }]
            : []),
        ],
      },
    ],
    [groupTitles, isAdmin, t]
  );

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleNavigate = (target: ActiveRoute) => {
    setRoute(target);
    setOpen(false);
  };

  const handleOpenInstallClick = () => {
    setOpen(false);
    onOpenInstall?.();
  };

  const signedInName =
    sqlUser?.fullName || user?.displayName || sqlUser?.email || user?.email || '';
  const signedInSub =
    sqlUser?.email || user?.email || (user || sqlUser ? (isAdmin ? 'Administrator' : 'Member') : '');

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={groupTitles.openMenu}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={groupTitles.menuLabel}
        className="w-9 h-9 md:w-10 md:h-10 rounded-xl uc-surface-alt border uc-border hover:border-[#FACC15]/80 hover:bg-[#0B5D3B]/10 inline-flex items-center justify-center shrink-0 transition-all active:scale-95 cursor-pointer"
        style={{ color: 'var(--uc-primary)' }}
      >
        <Menu className="w-5 h-5" />
      </button>

      {open && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[60] flex no-print"
          role="dialog"
          aria-modal="true"
          aria-label={groupTitles.menuLabel}
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-[1px] transition-opacity"
            onClick={() => setOpen(false)}
          />

          {/* Compact Left Menu List Drawer */}
          <aside className="relative z-10 w-[72vw] max-w-[250px] h-[100dvh] max-h-[100dvh] uc-surface border-r border-[#FACC15]/40 shadow-2xl flex flex-col">
            {/* Compact Branded Header */}
            <div className="bg-gradient-to-br from-[#044726] via-[#0B5D3B] to-[#071A34] text-white px-3 py-3 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleNavigate('home')}
                  className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                >
                  <BrandEmblem className="w-7 h-7 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold tracking-wider uppercase text-[#FACC15] truncate">
                      UMMAH CONNECT
                    </div>
                    <div className="text-[10px] text-emerald-100/85 truncate">
                      {groupTitles.menuLabel}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={groupTitles.closeMenu}
                  className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Compact Account Summary */}
              <button
                type="button"
                onClick={() => {
                  if (!user && !sqlUser) setPreferredAuthMode('login');
                  handleNavigate('profile');
                }}
                className="mt-2.5 w-full px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 flex items-center gap-2 text-left transition-colors cursor-pointer"
              >
                <div className="w-6 h-6 rounded-full bg-[#FACC15]/20 border border-[#FACC15]/60 text-[#FACC15] flex items-center justify-center shrink-0">
                  <User className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold truncate leading-tight">
                    {signedInName || groupTitles.guest}
                  </div>
                  <div className="text-[9px] text-emerald-100/80 truncate leading-tight">
                    {signedInSub || groupTitles.signInSignup}
                  </div>
                </div>
              </button>
            </div>

            {/* Scrollable Compact Menu List */}
            <nav className="flex-1 min-h-0 overflow-y-auto px-2 py-2 space-y-2.5">
              {groups.map((group) => (
                <div key={group.title} className="space-y-0.5">
                  <div className="px-2 pt-0.5 text-[9px] font-extrabold uppercase tracking-wider uc-text-muted">
                    {group.title}
                  </div>
                  <div className="divide-y divide-black/5 dark:divide-white/5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = route === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNavigate(item.id)}
                          aria-current={active ? 'page' : undefined}
                          className={`w-full px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-left text-[12px] font-semibold transition-all cursor-pointer ${
                            active
                              ? 'bg-[#0B5D3B] text-white border-l-3 border-[#FACC15] shadow-xs'
                              : 'hover:bg-[#0B5D3B]/8 dark:hover:bg-white/10'
                          }`}
                        >
                          <Icon
                            className={`w-3.5 h-3.5 shrink-0 ${
                              active
                                ? 'text-[#FACC15]'
                                : item.adminOnly
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'uc-gold-text'
                            }`}
                          />
                          <span className="truncate flex-1">{item.label}</span>
                          {item.adminOnly && !active && (
                            <span className="text-[8px] font-bold uppercase px-1 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                              Admin
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>

            {/* Footer Install Action */}
            {onOpenInstall && (
              <div className="p-2.5 border-t uc-border shrink-0">
                <button
                  type="button"
                  onClick={handleOpenInstallClick}
                  className="w-full py-2 px-3 rounded-lg bg-gradient-to-r from-[#044726] to-[#0B5D3B] hover:opacity-95 text-white border border-[#FACC15]/50 text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition-opacity"
                >
                  <Download className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>{t.installApp}</span>
                </button>
              </div>
            )}
          </aside>
        </div>,
        document.body
      )}
    </>
  );
}
