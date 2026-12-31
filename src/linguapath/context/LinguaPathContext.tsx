import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider, isAdminEmail } from '../../lib/firebase';
import {
  ARABIC_GRAMMAR_LESSONS,
  ENGLISH_GRAMMAR_LESSONS,
  INITIAL_ADMIN_USERS,
  INITIAL_AUDIO_ROOMS,
  INITIAL_DAILY_CHALLENGES,
  INITIAL_DISCUSSIONS,
  INITIAL_VOCABULARY,
} from '../data/curriculum';
import type {
  AdminManagedUser,
  AppNotification,
  AudioRoom,
  DailyChallengeTask,
  DiscussionPost,
  GrammarLesson,
  LearnerProfile,
  LearningPlanResult,
  LpRouteId,
  TeacherMode,
  UiLang,
  VocabItem,
} from '../types';

const STORAGE_KEY = 'linguapath_ai_state_v1';

interface PersistedState {
  profile: LearnerProfile;
  uiLang: UiLang;
  completedLessons: string[];
  learnedVocabIds: string[];
  completedChallenges: string[];
  xp: number;
  streakDays: number;
  speakingSessions: number;
  customLessons: GrammarLesson[];
  customVocab: VocabItem[];
  rooms: AudioRoom[];
  discussions: DiscussionPost[];
  savedPlan: LearningPlanResult | null;
  notifications: AppNotification[];
  adminUsers: AdminManagedUser[];
  platformSettings: {
    siteTitle: string;
    allowGuestRooms: boolean;
    defaultExplainLang: 'en' | 'ha' | 'ar';
  };
}

const DEFAULT_PROFILE: LearnerProfile = {
  fullName: 'Guest Learner',
  email: '',
  avatarUrl: '',
  country: 'Nigeria',
  explainLanguage: 'en',
  arabicLevel: 'Beginner',
  englishLevel: 'Intermediate',
  arabicDialect: 'msa',
  englishModel: 'british',
  objectives: 'Confident daily, academic, and professional bilingual communication',
  schedule: '25 minutes daily',
  careerGoal: 'Global Tech & Product Leader',
  isRegistered: false,
};

const DEFAULT_NOTIFICATIONS: AppNotification[] = [
  { id: 'n1', title: 'Daily Challenge Ready', message: 'Learn 5 new English or Arabic words to keep your streak growing.', time: 'Just now', read: false },
  { id: 'n2', title: 'Live Room Active', message: 'Arabic Morning Greeting Circle is welcoming speakers right now.', time: '12m ago', read: false },
  { id: 'n3', title: 'AI Mentor Tip', message: 'Try switching your teacher to Bilingual Mode to bridge Arabic and English idioms.', time: '1h ago', read: false },
];

function createDefaultState(): PersistedState {
  return {
    profile: DEFAULT_PROFILE,
    uiLang: 'en',
    completedLessons: ['ar-g-1', 'en-g-1'],
    learnedVocabIds: ['v-ar-1', 'v-ar-2', 'v-en-1'],
    completedChallenges: ['dc-ar-words'],
    xp: 340,
    streakDays: 12,
    speakingSessions: 9,
    customLessons: [],
    customVocab: [],
    rooms: INITIAL_AUDIO_ROOMS,
    discussions: INITIAL_DISCUSSIONS,
    savedPlan: null,
    notifications: DEFAULT_NOTIFICATIONS,
    adminUsers: INITIAL_ADMIN_USERS,
    platformSettings: {
      siteTitle: 'LINGUAPATH AI',
      allowGuestRooms: true,
      defaultExplainLang: 'en',
    },
  };
}

function loadState(): PersistedState {
  const base = createDefaultState();
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      ...base,
      ...parsed,
      profile: { ...base.profile, ...(parsed.profile ?? {}) },
      platformSettings: { ...base.platformSettings, ...(parsed.platformSettings ?? {}) },
      customLessons: Array.isArray(parsed.customLessons) ? parsed.customLessons : [],
      customVocab: Array.isArray(parsed.customVocab) ? parsed.customVocab : [],
      rooms: Array.isArray(parsed.rooms) && parsed.rooms.length ? parsed.rooms : base.rooms,
      discussions: Array.isArray(parsed.discussions) && parsed.discussions.length ? parsed.discussions : base.discussions,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : base.notifications,
      adminUsers: Array.isArray(parsed.adminUsers) && parsed.adminUsers.length ? parsed.adminUsers : base.adminUsers,
    };
  } catch {
    return base;
  }
}

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'error';
}

interface LinguaPathContextValue {
  route: LpRouteId;
  setRoute: (route: LpRouteId) => void;
  teacherModePreset: TeacherMode;
  openAiTeacher: (mode: TeacherMode) => void;
  speakingLangPreset: 'ar' | 'en';
  openSpeakingCoach: (lang: 'ar' | 'en') => void;
  state: PersistedState;
  isAdmin: boolean;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  isSignedIn: boolean;
  allArabicLessons: GrammarLesson[];
  allEnglishLessons: GrammarLesson[];
  allVocab: VocabItem[];
  dailyChallenges: DailyChallengeTask[];
  arabicProgressPct: number;
  englishProgressPct: number;
  earnedBadges: { id: string; title: string; earned: boolean }[];
  updateProfile: (patch: Partial<LearnerProfile>) => void;
  setUiLang: (lang: UiLang) => void;
  toggleLessonComplete: (lessonId: string) => void;
  toggleVocabLearned: (vocabId: string) => void;
  saveCustomVocab: (item: Omit<VocabItem, 'id'>) => void;
  addCustomLesson: (lesson: Omit<GrammarLesson, 'id'>) => void;
  deleteCustomLesson: (id: string) => void;
  recordSpeakingSession: () => void;
  completeChallenge: (id: string, xpReward: number) => void;
  setSavedPlan: (plan: LearningPlanResult | null) => void;
  createRoom: (room: Omit<AudioRoom, 'id' | 'participants'>) => void;
  joinRoom: (roomId: string) => void;
  leaveRoom: (roomId: string) => void;
  toggleRoomHand: (roomId: string) => void;
  createDiscussion: (post: { channel: DiscussionPost['channel']; title: string; body: string }) => void;
  addDiscussionReply: (postId: string, text: string) => void;
  toggleDiscussionLike: (postId: string) => void;
  reportDiscussion: (postId: string) => void;
  deleteDiscussion: (postId: string) => void;
  markAllNotificationsRead: () => void;
  pushNotification: (title: string, message: string) => void;
  updateAdminUser: (id: string, patch: Partial<AdminManagedUser>) => void;
  updatePlatformSettings: (patch: Partial<PersistedState['platformSettings']>) => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
}

const LinguaPathContext = createContext<LinguaPathContextValue | null>(null);

export function LinguaPathProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(loadState);
  const [route, setRoute] = useState<LpRouteId>('home');
  const [teacherModePreset, setTeacherModePreset] = useState<TeacherMode>('bilingual');
  const [speakingLangPreset, setSpeakingLangPreset] = useState<'ar' | 'en'>('ar');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = Date.now();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3200);
  }, []);

  // Persist to localStorage safely
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  // Apply HTML direction and language dynamically for genuine RTL Arabic / LTR English switching
  useEffect(() => {
    document.documentElement.dir = state.uiLang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = state.uiLang;
  }, [state.uiLang]);

  // Sync Firebase Auth user cleanly without forcing guests to sign in
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user) {
        setIsSignedIn(true);
        setState((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            uid: user.uid,
            email: user.email || prev.profile.email,
            fullName:
              prev.profile.fullName === 'Guest Learner'
                ? user.displayName || user.email?.split('@')[0] || 'Learner'
                : prev.profile.fullName,
            avatarUrl: user.photoURL || prev.profile.avatarUrl,
            isRegistered: true,
          },
        }));
      } else {
        setIsSignedIn(false);
      }
    });
    return () => unsub();
  }, []);

  const isAdmin = useMemo(
    () => isAdminEmail(state.profile.email) || (isSignedIn && isAdminEmail(auth.currentUser?.email)),
    [state.profile.email, isSignedIn]
  );

  const allArabicLessons = useMemo(
    () => [...ARABIC_GRAMMAR_LESSONS, ...state.customLessons.filter((l) => l.language === 'ar')],
    [state.customLessons]
  );

  const allEnglishLessons = useMemo(
    () => [...ENGLISH_GRAMMAR_LESSONS, ...state.customLessons.filter((l) => l.language === 'en')],
    [state.customLessons]
  );

  const allVocab = useMemo(
    () => [...INITIAL_VOCABULARY, ...state.customVocab],
    [state.customVocab]
  );

  const arabicProgressPct = useMemo(() => {
    const total = allArabicLessons.length + allVocab.filter((v) => v.language === 'ar').length;
    if (!total) return 0;
    const done =
      allArabicLessons.filter((l) => state.completedLessons.includes(l.id)).length +
      allVocab.filter((v) => v.language === 'ar' && state.learnedVocabIds.includes(v.id)).length;
    return Math.min(100, Math.round((done / total) * 100));
  }, [allArabicLessons, allVocab, state.completedLessons, state.learnedVocabIds]);

  const englishProgressPct = useMemo(() => {
    const total = allEnglishLessons.length + allVocab.filter((v) => v.language === 'en').length;
    if (!total) return 0;
    const done =
      allEnglishLessons.filter((l) => state.completedLessons.includes(l.id)).length +
      allVocab.filter((v) => v.language === 'en' && state.learnedVocabIds.includes(v.id)).length;
    return Math.min(100, Math.round((done / total) * 100));
  }, [allEnglishLessons, allVocab, state.completedLessons, state.learnedVocabIds]);

  const earnedBadges = useMemo(
    () => [
      { id: 'b-start', title: 'First Step', earned: state.completedLessons.length >= 1 },
      { id: 'b-vocab', title: 'Word Builder', earned: state.learnedVocabIds.length >= 5 },
      { id: 'b-voice', title: 'Active Speaker', earned: state.speakingSessions >= 3 },
      { id: 'b-streak', title: '7-Day Habit', earned: state.streakDays >= 7 },
      { id: 'b-bilingual', title: 'Bilingual Bridge', earned: arabicProgressPct >= 20 && englishProgressPct >= 20 },
    ],
    [state.completedLessons.length, state.learnedVocabIds.length, state.speakingSessions, state.streakDays, arabicProgressPct, englishProgressPct]
  );

  const openAiTeacher = useCallback((mode: TeacherMode) => {
    setTeacherModePreset(mode);
    setRoute('ai-teachers');
  }, []);

  const openSpeakingCoach = useCallback((lang: 'ar' | 'en') => {
    setSpeakingLangPreset(lang);
    setRoute('speaking');
  }, []);

  const updateProfile = useCallback((patch: Partial<LearnerProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
  }, []);

  const setUiLang = useCallback((uiLang: UiLang) => {
    setState((prev) => ({ ...prev, uiLang }));
  }, []);

  const toggleLessonComplete = useCallback(
    (lessonId: string) => {
      setState((prev) => {
        const exists = prev.completedLessons.includes(lessonId);
        const completedLessons = exists
          ? prev.completedLessons.filter((id) => id !== lessonId)
          : [...prev.completedLessons, lessonId];
        return {
          ...prev,
          completedLessons,
          xp: exists ? Math.max(0, prev.xp - 25) : prev.xp + 25,
        };
      });
      showToast('Lesson progress updated.');
    },
    [showToast]
  );

  const toggleVocabLearned = useCallback((vocabId: string) => {
    setState((prev) => {
      const exists = prev.learnedVocabIds.includes(vocabId);
      return {
        ...prev,
        learnedVocabIds: exists
          ? prev.learnedVocabIds.filter((id) => id !== vocabId)
          : [...prev.learnedVocabIds, vocabId],
        xp: exists ? Math.max(0, prev.xp - 10) : prev.xp + 10,
      };
    });
  }, []);

  const saveCustomVocab = useCallback(
    (item: Omit<VocabItem, 'id'>) => {
      const id = `v-custom-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        customVocab: [{ ...item, id, isCustom: true }, ...prev.customVocab],
        learnedVocabIds: [...prev.learnedVocabIds, id],
        xp: prev.xp + 10,
      }));
      showToast(`Saved "${item.word}" to Vocabulary.`);
    },
    [showToast]
  );

  const addCustomLesson = useCallback(
    (lesson: Omit<GrammarLesson, 'id'>) => {
      setState((prev) => ({
        ...prev,
        customLessons: [{ ...lesson, id: `custom-${Date.now()}`, isCustom: true }, ...prev.customLessons],
      }));
      showToast('New lesson published to Academy.');
    },
    [showToast]
  );

  const deleteCustomLesson = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        customLessons: prev.customLessons.filter((l) => l.id !== id),
      }));
      showToast('Custom lesson removed.', 'info');
    },
    [showToast]
  );

  const recordSpeakingSession = useCallback(() => {
    setState((prev) => ({
      ...prev,
      speakingSessions: prev.speakingSessions + 1,
      xp: prev.xp + 20,
      completedChallenges: prev.completedChallenges.includes('dc-speak')
        ? prev.completedChallenges
        : [...prev.completedChallenges, 'dc-speak'],
    }));
  }, []);

  const completeChallenge = useCallback(
    (id: string, xpReward: number) => {
      setState((prev) => {
        if (prev.completedChallenges.includes(id)) return prev;
        return {
          ...prev,
          completedChallenges: [...prev.completedChallenges, id],
          xp: prev.xp + xpReward,
        };
      });
      showToast(`Challenge complete! +${xpReward} XP`);
    },
    [showToast]
  );

  const setSavedPlan = useCallback((savedPlan: LearningPlanResult | null) => {
    setState((prev) => ({ ...prev, savedPlan }));
  }, []);

  const createRoom = useCallback(
    (room: Omit<AudioRoom, 'id' | 'participants'>) => {
      const meName = state.profile.fullName || 'Guest Learner';
      const newRoom: AudioRoom = {
        ...room,
        id: `room-${Date.now()}`,
        participants: [
          {
            id: 'me',
            name: meName,
            role: 'moderator',
            muted: true,
            handRaised: false,
            country: state.profile.country || 'Nigeria',
          },
        ],
      };
      setState((prev) => ({ ...prev, rooms: [newRoom, ...prev.rooms] }));
      showToast('Audio room created.');
    },
    [state.profile.fullName, state.profile.country, showToast]
  );

  const joinRoom = useCallback((roomId: string) => {
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((room) => {
        if (room.id !== roomId) return room;
        if (room.participants.some((p) => p.id === 'me')) return room;
        return {
          ...room,
          participants: [
            ...room.participants,
            {
              id: 'me',
              name: prev.profile.fullName || 'Guest Learner',
              role: 'speaker',
              muted: true,
              handRaised: false,
              country: prev.profile.country || 'Nigeria',
            },
          ],
        };
      }),
    }));
  }, []);

  const leaveRoom = useCallback((roomId: string) => {
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((room) =>
        room.id === roomId
          ? { ...room, participants: room.participants.filter((p) => p.id !== 'me') }
          : room
      ),
    }));
  }, []);

  const toggleRoomHand = useCallback((roomId: string) => {
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((room) =>
        room.id === roomId
          ? {
              ...room,
              participants: room.participants.map((p) =>
                p.id === 'me' ? { ...p, handRaised: !p.handRaised } : p
              ),
            }
          : room
      ),
    }));
  }, []);

  const createDiscussion = useCallback(
    (post: { channel: DiscussionPost['channel']; title: string; body: string }) => {
      const entry: DiscussionPost = {
        id: `disc-${Date.now()}`,
        channel: post.channel,
        authorName: state.profile.fullName || 'Guest Learner',
        authorCountry: state.profile.country || 'Nigeria',
        title: post.title,
        body: post.body,
        createdAt: 'Just now',
        likes: 0,
        likedByMe: false,
        replies: [],
      };
      setState((prev) => ({ ...prev, discussions: [entry, ...prev.discussions], xp: prev.xp + 15 }));
      showToast('Discussion posted.');
    },
    [state.profile.fullName, state.profile.country, showToast]
  );

  const addDiscussionReply = useCallback(
    (postId: string, text: string) => {
      setState((prev) => ({
        ...prev,
        discussions: prev.discussions.map((p) =>
          p.id === postId
            ? {
                ...p,
                replies: [
                  ...p.replies,
                  {
                    id: `rep-${Date.now()}`,
                    authorName: prev.profile.fullName || 'Guest Learner',
                    authorCountry: prev.profile.country || 'Nigeria',
                    text,
                    createdAt: 'Just now',
                  },
                ],
              }
            : p
        ),
        xp: prev.xp + 10,
      }));
    },
    []
  );

  const toggleDiscussionLike = useCallback((postId: string) => {
    setState((prev) => ({
      ...prev,
      discussions: prev.discussions.map((p) =>
        p.id === postId
          ? {
              ...p,
              likedByMe: !p.likedByMe,
              likes: p.likedByMe ? Math.max(0, p.likes - 1) : p.likes + 1,
            }
          : p
      ),
    }));
  }, []);

  const reportDiscussion = useCallback(
    (postId: string) => {
      setState((prev) => ({
        ...prev,
        discussions: prev.discussions.map((p) => (p.id === postId ? { ...p, reported: true } : p)),
      }));
      showToast('Post flagged for moderator review.', 'info');
    },
    [showToast]
  );

  const deleteDiscussion = useCallback(
    (postId: string) => {
      setState((prev) => ({
        ...prev,
        discussions: prev.discussions.filter((p) => p.id !== postId),
      }));
      showToast('Discussion removed.', 'info');
    },
    [showToast]
  );

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const pushNotification = useCallback(
    (title: string, message: string) => {
      setState((prev) => ({
        ...prev,
        notifications: [{ id: `n-${Date.now()}`, title, message, time: 'Just now', read: false }, ...prev.notifications],
      }));
      showToast('Announcement sent to learners.');
    },
    [showToast]
  );

  const updateAdminUser = useCallback(
    (id: string, patch: Partial<AdminManagedUser>) => {
      setState((prev) => ({
        ...prev,
        adminUsers: prev.adminUsers.map((u) => (u.id === id ? { ...u, ...patch } : u)),
      }));
      showToast('Learner account updated.');
    },
    [showToast]
  );

  const updatePlatformSettings = useCallback(
    (patch: Partial<PersistedState['platformSettings']>) => {
      setState((prev) => ({
        ...prev,
        platformSettings: { ...prev.platformSettings, ...patch },
      }));
      showToast('Platform settings saved.');
    },
    [showToast]
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      updateProfile({
        uid: cred.user.uid,
        fullName: cred.user.displayName || 'Learner',
        email: cred.user.email || '',
        avatarUrl: cred.user.photoURL || '',
        isRegistered: true,
      });
      setAuthModalOpen(false);
      showToast(`Welcome, ${cred.user.displayName || 'Learner'}!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to sign in right now.', 'error');
    }
  }, [updateProfile, showToast]);

  const signOutUser = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore sign out errors
    }
    setIsSignedIn(false);
    updateProfile({ email: '', uid: undefined, isRegistered: false });
    showToast('Signed out. You can continue exploring as a guest.', 'info');
  }, [updateProfile, showToast]);

  const value: LinguaPathContextValue = {
    route,
    setRoute,
    teacherModePreset,
    openAiTeacher,
    speakingLangPreset,
    openSpeakingCoach,
    state,
    isAdmin,
    authModalOpen,
    setAuthModalOpen,
    isSignedIn,
    allArabicLessons,
    allEnglishLessons,
    allVocab,
    dailyChallenges: INITIAL_DAILY_CHALLENGES,
    arabicProgressPct,
    englishProgressPct,
    earnedBadges,
    updateProfile,
    setUiLang,
    toggleLessonComplete,
    toggleVocabLearned,
    saveCustomVocab,
    addCustomLesson,
    deleteCustomLesson,
    recordSpeakingSession,
    completeChallenge,
    setSavedPlan,
    createRoom,
    joinRoom,
    leaveRoom,
    toggleRoomHand,
    createDiscussion,
    addDiscussionReply,
    toggleDiscussionLike,
    reportDiscussion,
    deleteDiscussion,
    markAllNotificationsRead,
    pushNotification,
    updateAdminUser,
    updatePlatformSettings,
    signInWithGoogle,
    signOutUser,
    toast,
    showToast,
  };

  return <LinguaPathContext.Provider value={value}>{children}</LinguaPathContext.Provider>;
}

export function useLinguaPath(): LinguaPathContextValue {
  const ctx = useContext(LinguaPathContext);
  if (!ctx) throw new Error('useLinguaPath must be used inside LinguaPathProvider');
  return ctx;
}
