import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  FolderOpen,
  Globe,
  GraduationCap,
  Headphones,
  Home,
  Languages,
  Menu,
  MessageSquare,
  Mic,
  Settings,
  Shield,
  Trophy,
  UserCircle2,
  X,
} from 'lucide-react';
import { LinguaPathProvider, useLinguaPath } from './context/LinguaPathContext';
import { HomeDashboardView } from './components/HomeDashboardView';
import { AcademyView } from './components/AcademyView';
import { AiTeacherView } from './components/AiTeacherView';
import { SpeakingAssessmentView } from './components/SpeakingAssessmentView';
import { AudioRoomsView } from './components/AudioRoomsView';
import { DiscussionsView } from './components/DiscussionsView';
import { VocabularyView } from './components/VocabularyView';
import { ProgressAndPlanView } from './components/ProgressAndPlanView';
import { ResourcesView, SettingsView } from './components/ResourcesSettingsView';
import { AdminPanelView } from './components/AdminPanelView';
import type { LpRouteId } from './types';

function LinguaPathShell({ onBackToUmmah }: { onBackToUmmah?: () => void }) {
  const {
    route,
    setRoute,
    state,
    setUiLang,
    isAdmin,
    isSignedIn,
    authModalOpen,
    setAuthModalOpen,
    signInWithGoogle,
    markAllNotificationsRead,
    toast,
  } = useLinguaPath();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const isAr = state.uiLang === 'ar';
  const unreadCount = state.notifications.filter((n) => !n.read).length;

  const navItems: { id: LpRouteId; label: string; sub: string; icon: typeof Home }[] = [
    { id: 'home', label: isAr ? 'الرئيسية' : 'Home', sub: isAr ? 'لوحة التعلّم' : 'Dashboard', icon: Home },
    { id: 'arabic', label: isAr ? 'أكاديمية العربية' : 'Arabic Academy', sub: 'تعلم العربية', icon: Languages },
    { id: 'english', label: isAr ? 'أكاديمية الإنجليزية' : 'English Academy', sub: 'Learn English', icon: Globe },
    { id: 'ai-teachers', label: isAr ? 'المعلم الذكي' : 'AI Teachers', sub: 'Talk to AI', icon: Bot },
    { id: 'speaking', label: isAr ? 'مدرب النطق' : 'Speaking Coach', sub: 'Voice Feedback', icon: Mic },
    { id: 'audio-rooms', label: isAr ? 'غرف الصوت' : 'Audio Rooms', sub: 'Join Live Rooms', icon: Headphones },
    { id: 'discussions', label: isAr ? 'النقاشات' : 'Discussions', sub: 'Text Community', icon: MessageSquare },
    { id: 'vocabulary', label: isAr ? 'المفردات' : 'Vocabulary', sub: 'Words & Phrases', icon: BookOpen },
    { id: 'progress', label: isAr ? 'تقدّمي' : 'My Progress', sub: 'Track Progress', icon: BarChart3 },
    { id: 'resources', label: isAr ? 'المصادر' : 'Resources', sub: 'Learning Material', icon: FolderOpen },
    { id: 'settings', label: isAr ? 'الإعدادات' : 'Settings', sub: 'Profile & Levels', icon: Settings },
  ];

  if (isAdmin) {
    navItems.push({ id: 'admin', label: 'Admin', sub: 'Manage Platform', icon: Shield });
  }

  const navigate = (id: LpRouteId) => {
    setRoute(id);
    setMobileMenuOpen(false);
  };

  const renderPage = () => {
    switch (route) {
      case 'home':
        return <HomeDashboardView />;
      case 'arabic':
        return <AcademyView language="ar" />;
      case 'english':
        return <AcademyView language="en" />;
      case 'ai-teachers':
        return <AiTeacherView />;
      case 'speaking':
        return <SpeakingAssessmentView />;
      case 'audio-rooms':
        return <AudioRoomsView />;
      case 'discussions':
        return <DiscussionsView />;
      case 'vocabulary':
        return <VocabularyView />;
      case 'progress':
        return <ProgressAndPlanView />;
      case 'resources':
        return <ResourcesView />;
      case 'settings':
        return <SettingsView />;
      case 'admin':
        return isAdmin ? <AdminPanelView /> : <HomeDashboardView />;
      default:
        return <HomeDashboardView />;
    }
  };

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-gradient-to-b from-[#06122E] via-[#0A1D47] to-[#08173A] p-3.5 text-white">
      <div className="space-y-4 overflow-y-auto qt-no-scrollbar">
        <div className="flex items-center gap-2.5 px-2 pt-1 pb-2 border-b border-white/10">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#16A34A] to-[#1D4ED8] shadow-md">
            <GraduationCap className="h-6 w-6 text-white" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-extrabold tracking-tight">LINGUAPATH AI</div>
            <div className="truncate text-[10px] text-emerald-300">Arabic &amp; English Fluency</div>
          </div>
        </div>

        {onBackToUmmah && (
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onBackToUmmah();
            }}
            className="flex w-full items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" />
            <span className="truncate">Back to Ummah Connect</span>
          </button>
        )}

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition ${
                  active
                    ? 'bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] text-white shadow-md'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold leading-tight">{item.label}</div>
                  <div className="truncate text-[10px] text-slate-300/80">{item.sub}</div>
                </div>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Trophy Motivation Card */}
      <button
        type="button"
        onClick={() => navigate('progress')}
        className="mt-3 rounded-2xl border border-amber-400/40 bg-gradient-to-br from-[#0F2A61] to-[#06122E] p-3.5 text-center transition hover:border-amber-300"
      >
        <Trophy className="mx-auto h-7 w-7 text-[#FACC15]" />
        <div className="mt-1 text-xs font-extrabold text-[#FACC15]">Keep Learning!</div>
        <div className="text-[10px] text-slate-300">
          {state.streakDays}-day streak · {state.xp} XP
        </div>
      </button>
    </div>
  );

  return (
    <div className="min-h-screen overflow-y-auto h-[100dvh] bg-[#EDF3FA] text-[#0A1D47] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen shadow-xl z-20">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 h-full w-72 max-w-[82vw] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-3 z-20 rounded-full bg-white/15 p-1.5 text-white hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#0A1D47] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            {onBackToUmmah && (
              <button
                type="button"
                onClick={onBackToUmmah}
                aria-label="Back to Ummah Connect"
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-bold text-[#0B5D3B] hover:bg-emerald-100 shrink-0 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
                <span className="hidden sm:inline">Ummah Connect</span>
              </button>
            )}
            <div className="min-w-0">
              <div className="truncate text-base sm:text-xl font-extrabold tracking-tight text-[#0A1D47]">
                LINGUAPATH <span className="text-[#1D4ED8]">AI</span>
              </div>
              <p className="hidden sm:block truncate text-[11px] font-medium text-slate-500">
                Speak with confidence. Communicate Without Limits.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Language Switcher (EN LTR / AR RTL) */}
            <div className="flex items-center rounded-full border border-slate-200 bg-slate-100 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setUiLang('en')}
                className={`rounded-full px-3 py-1.5 transition ${
                  !isAr ? 'bg-[#1D4ED8] text-white shadow-xs' : 'text-slate-600 hover:text-[#0A1D47]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setUiLang('ar')}
                className={`font-arabic rounded-full px-3 py-1.5 transition ${
                  isAr ? 'bg-[#15803D] text-white shadow-xs' : 'text-slate-600 hover:text-[#0A1D47]'
                }`}
              >
                العربية
              </button>
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  if (!notifOpen) markAllNotificationsRead();
                }}
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-[#0A1D47] hover:bg-slate-50"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl z-40">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <span className="text-xs font-extrabold text-[#0A1D47]">Notifications</span>
                    <button type="button" onClick={() => setNotifOpen(false)} className="text-xs text-slate-400">Close</button>
                  </div>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {state.notifications.map((n) => (
                      <div key={n.id} className="rounded-xl bg-slate-50 p-2.5 text-xs">
                        <div className="font-bold text-[#0A1D47]">{n.title}</div>
                        <p className="mt-0.5 text-slate-600">{n.message}</p>
                        <div className="mt-1 text-[10px] text-slate-400">{n.time}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile / Sign In */}
            <button
              type="button"
              onClick={() => (isSignedIn ? setRoute('settings') : setAuthModalOpen(true))}
              className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-left transition hover:bg-slate-50"
            >
              {state.profile.avatarUrl ? (
                <img
                  src={state.profile.avatarUrl}
                  alt={state.profile.fullName}
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded-full object-cover"
                />
              ) : (
                <UserCircle2 className="h-7 w-7 text-[#1D4ED8]" />
              )}
              <div className="hidden md:block leading-tight pr-1">
                <div className="text-xs font-bold text-[#0A1D47] truncate max-w-[110px]">
                  {state.profile.fullName}
                </div>
                <div className="text-[10px] text-slate-500">{isSignedIn ? 'Learner' : 'Guest · Sign In'}</div>
              </div>
            </button>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 pt-5 sm:px-6">
          {renderPage()}
        </main>
      </div>

      {/* Sign In / Guest Welcome Modal */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-[#0A1D47]">Join LINGUAPATH AI</h2>
              <button type="button" onClick={() => setAuthModalOpen(false)} className="rounded-full p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              Sign in with Google to personalize your dashboard, save progress across sessions, or continue exploring public lessons freely as a guest.
            </p>
            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full rounded-full bg-[#1D4ED8] py-3 text-sm font-bold text-white transition hover:bg-blue-800"
            >
              Continue with Google
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthModalOpen(false);
                setRoute('settings');
              }}
              className="w-full rounded-full border border-slate-300 py-2.5 text-xs font-bold text-[#0A1D47] hover:bg-slate-50"
            >
              Customize Profile &amp; Levels First
            </button>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-2xl bg-[#0A1D47] px-4 py-3 text-xs font-bold text-white shadow-xl border border-white/10">
          {toast.text}
        </div>
      )}
    </div>
  );
}

export function LinguaPathApp({ onBackToUmmah }: { onBackToUmmah?: () => void }) {
  useEffect(() => {
    const prevDir = document.documentElement.dir || 'ltr';
    const prevLang = document.documentElement.lang || 'en';
    return () => {
      document.documentElement.dir = prevDir;
      document.documentElement.lang = prevLang;
    };
  }, []);

  return (
    <LinguaPathProvider>
      <LinguaPathShell onBackToUmmah={onBackToUmmah} />
    </LinguaPathProvider>
  );
}

export default LinguaPathApp;
