import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CameraOff,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CloudDownload,
  Download,
  HardDrive,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Palette,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Settings,
  SkipBack,
  SkipForward,
  Subtitles,
  Trash2,
  Type,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  fetchSurahWithTranslations,
  getInstantSurahVerses,
  QuranVerse,
  stripLeadingBismillah,
  SURAHS,
} from '../data/quranMeta';
import {
  cacheUrl,
  deleteCachedUrl,
  deleteVideoSurahOffline,
  downloadVideoSurahOffline,
  downloadVideoSurahsBatch,
  getAllCachedVideoSurahs,
  getCachedBlobUrl,
  getVideoAyahAudioUrl,
  isUrlCached,
  QURAN_AUDIO_CACHE,
  QURAN_VIDEO_AYAH_CACHE,
  SHORT_SURAHS_PACK,
} from '../lib/offlineMedia';
import {
  fetchMp3QuranAyahTimings,
  findSegmentIndexAtMs,
  getCachedMp3QuranAyahTimings,
  type AyahTimingSegment,
} from '../lib/mp3quranSync';
import {
  AyahRef,
  GaplessQuranAudioEngine,
  QuranRepeatMode,
} from '../lib/gaplessQuranAudio';
import { downloadShareableCard } from '../lib/pdfExport';
import { MosqueSilhouette } from './IslamicPatterns';
import { ImmersiveSettingsDrawer } from './ImmersiveSettingsDrawer';

interface VideoReciter {
  id: string;
  name: string;
  arabicName: string;
  style: string;
  folder: string;
  /** Optional full-Surah MP3 base URL paired with optional official MP3Quran ayah timing ID. */
  surahAudioBase?: string;
  mp3quranReadId?: number;
  /** Optional list of Surah numbers available when a reciter archive is a curated collection. */
  availableSurahs?: number[];
}

const pad3 = (n: number) => String(n).padStart(3, '0');
const getSyncedSurahAudioUrl = (r: VideoReciter, surahNum: number) =>
  r.surahAudioBase ? `${r.surahAudioBase}${pad3(surahNum)}.mp3` : '';

// Shared verse URL helper imported from ../lib/offlineMedia

const VERSE_RECITERS: VideoReciter[] = [
  { id: 'alafasy', name: 'Mishary Rashid Alafasy', arabicName: 'مشاري راشد العفاسي', style: 'Murattal', folder: 'Alafasy_128kbps' },
  {
    id: 'raad-kurdi',
    name: "Ra'ad Al-Kurdi",
    arabicName: 'رعد محمد الكردي',
    style: 'Murattal',
    folder: 'Raad_Al_Kurdi',
    mp3quranReadId: 221,
    surahAudioBase: 'https://cdn.mp3quran.net/audio/raad-kurdi/r1/',
  },
  {
    id: 'afif-taju',
    name: 'Sheikh Afif Taju (Ethiopia)',
    arabicName: 'الشيخ عفيف محمد تاج',
    style: 'Murattal',
    folder: 'Afif_Taju',
    surahAudioBase: 'https://archive.org/download/018_20221109/',
    availableSurahs: [1, 2, 12, 18, 19, 30, 31, 36, 44, 48, 49, 52, 55, 58, 59, 67, 68, 84, 91, 93, 97, 112],
  },
  { id: 'sudais', name: 'Abdul Rahman Al-Sudais', arabicName: 'عبد الرحمن السديس', style: 'Haramain', folder: 'Abdurrahmaan_As-Sudais_192kbps' },
  { id: 'abdulbasit', name: 'Abdul Basit Abdus Samad', arabicName: 'عبد الباسط عبد الصمد', style: 'Murattal', folder: 'Abdul_Basit_Murattal_192kbps' },
  { id: 'husary', name: 'Mahmoud Khalil Al-Husary', arabicName: 'محمود خليل الحصري', style: 'Teaching', folder: 'Husary_128kbps' },
  { id: 'minshawi', name: 'Muhammad Siddiq Al-Minshawi', arabicName: 'محمد صديق المنشاوي', style: 'Murattal', folder: 'Minshawy_Murattal_128kbps' },
  { id: 'maher', name: 'Maher Al-Muaiqly', arabicName: 'ماهر المعيقلي', style: 'Murattal', folder: 'MaherAlMuaiqly128kbps' },
  { id: 'shuraim', name: 'Saud Al-Shuraim', arabicName: 'سعود الشريم', style: 'Haramain', folder: 'Saood_ash-Shuraym_128kbps' },
  { id: 'dosari', name: 'Yasser Al-Dosari', arabicName: 'ياسر الدوسري', style: 'Murattal', folder: 'Yasser_Ad-Dussary_128kbps' },
  { id: 'shatri', name: 'Abu Bakr Al-Shatri', arabicName: 'أبو بكر الشاطري', style: 'Murattal', folder: 'Abu_Bakr_Ash-Shaatree_128kbps' },
  { id: 'ghamdi', name: 'Saad Al-Ghamdi', arabicName: 'سعد الغامدي', style: 'Murattal', folder: 'Ghamadi_40kbps' },
];

interface ArabicFontStyle {
  id: string;
  name: string;
  styleTag: string;
  family: string;
  lineHeight: number;
  weight: number;
  sizeFactor: number;
}

const ARABIC_FONT_STYLES: ArabicFontStyle[] = [
  { id: 'amiri', name: 'Classic Uthmani', styleTag: 'Amiri', family: "'Amiri', 'Traditional Arabic', serif", lineHeight: 2.25, weight: 400, sizeFactor: 1 },
  { id: 'scheherazade', name: 'Madinah Mushaf', styleTag: 'Scheherazade', family: "'Scheherazade New', 'Amiri', serif", lineHeight: 2.35, weight: 400, sizeFactor: 1.08 },
  { id: 'noto-naskh', name: 'Crisp Print Naskh', styleTag: 'Noto Naskh', family: "'Noto Naskh Arabic', 'Amiri', serif", lineHeight: 2.2, weight: 500, sizeFactor: 0.96 },
  { id: 'reem-kufi', name: 'Royal Kufic', styleTag: 'Reem Kufi', family: "'Reem Kufi', sans-serif", lineHeight: 2.15, weight: 600, sizeFactor: 0.92 },
  { id: 'aref-ruqaa', name: "Calligraphic Ruq'ah", styleTag: 'Aref Ruqaa', family: "'Aref Ruqaa', serif", lineHeight: 2.3, weight: 400, sizeFactor: 1.02 },
  { id: 'cairo', name: 'Modern Clean', styleTag: 'Cairo', family: "'Cairo', sans-serif", lineHeight: 2.1, weight: 600, sizeFactor: 0.9 },
];

interface VideoTheme {
  id: string;
  name: string;
  swatch: string;
  bgStyle: React.CSSProperties;
  textColor: string;
  subTextColor: string;
  accentColor: string;
  borderColor: string;
  badgeBg: string;
  barColor: string;
  particleColor: string;
  showMosque: boolean;
  isLight?: boolean;
}

const VIDEO_THEMES: VideoTheme[] = [
  {
    id: 'emerald-mosque',
    name: 'Emerald Mosque',
    swatch: 'linear-gradient(135deg,#0B5D3B,#042417)',
    bgStyle: {
      background:
        'radial-gradient(ellipse at 50% 18%, rgba(201,158,56,0.22) 0%, rgba(11,93,59,0.94) 45%, #041F14 100%)',
    },
    textColor: '#FFFDF5',
    subTextColor: 'rgba(236,253,245,0.88)',
    accentColor: '#F6CF65',
    borderColor: 'rgba(246,207,101,0.38)',
    badgeBg: 'rgba(246,207,101,0.16)',
    barColor: '#F6CF65',
    particleColor: 'rgba(246,207,101,0.35)',
    showMosque: true,
  },
  {
    id: 'makkah-gold',
    name: 'Royal Makkah Gold',
    swatch: 'linear-gradient(135deg,#2D230B,#0A0A0A)',
    bgStyle: {
      background:
        'radial-gradient(circle at 50% 30%, rgba(212,175,55,0.26) 0%, rgba(24,20,12,0.98) 58%, #070604 100%)',
    },
    textColor: '#FFF8DC',
    subTextColor: 'rgba(255,244,204,0.82)',
    accentColor: '#E5B94C',
    borderColor: 'rgba(229,185,76,0.48)',
    badgeBg: 'rgba(229,185,76,0.18)',
    barColor: '#E5B94C',
    particleColor: 'rgba(245,208,97,0.42)',
    showMosque: true,
  },
  {
    id: 'madinah-dawn',
    name: 'Madinah Dawn',
    swatch: 'linear-gradient(135deg,#115E59,#1E1B4B)',
    bgStyle: {
      background:
        'linear-gradient(160deg, #0F172A 0%, #134E4A 48%, #0E3A3C 78%, #1E1B4B 100%)',
    },
    textColor: '#F0FDFA',
    subTextColor: 'rgba(204,251,241,0.86)',
    accentColor: '#5EEAD4',
    borderColor: 'rgba(94,234,212,0.38)',
    badgeBg: 'rgba(94,234,212,0.16)',
    barColor: '#5EEAD4',
    particleColor: 'rgba(153,246,228,0.35)',
    showMosque: true,
  },
  {
    id: 'classic-mushaf',
    name: 'Classic Mushaf',
    swatch: 'linear-gradient(135deg,#FBF3DC,#E6D19E)',
    bgStyle: {
      background:
        'radial-gradient(ellipse at 50% 45%, #FFFDF7 0%, #F7ECCE 68%, #E7D39F 100%)',
    },
    textColor: '#1E2921',
    subTextColor: '#4B4433',
    accentColor: '#8B2635',
    borderColor: 'rgba(139,38,53,0.38)',
    badgeBg: 'rgba(139,38,53,0.1)',
    barColor: '#8B2635',
    particleColor: 'rgba(180,130,30,0.2)',
    showMosque: false,
    isLight: true,
  },
  {
    id: 'sunset-noor',
    name: 'Sunset Noor',
    swatch: 'linear-gradient(135deg,#9A3412,#3B0764)',
    bgStyle: {
      background:
        'linear-gradient(170deg, #1E1028 0%, #581C47 36%, #9A3412 76%, #C2410C 100%)',
    },
    textColor: '#FFF7ED',
    subTextColor: 'rgba(255,237,213,0.9)',
    accentColor: '#FDBA74',
    borderColor: 'rgba(253,186,116,0.42)',
    badgeBg: 'rgba(253,186,116,0.18)',
    barColor: '#FDBA74',
    particleColor: 'rgba(254,215,170,0.36)',
    showMosque: true,
  },
  {
    id: 'sapphire-stars',
    name: 'Celestial Sapphire',
    swatch: 'linear-gradient(135deg,#1E3A8A,#020617)',
    bgStyle: {
      background:
        'radial-gradient(ellipse at 50% 22%, rgba(56,189,248,0.22) 0%, #0F2357 48%, #020617 100%)',
    },
    textColor: '#F0F9FF',
    subTextColor: 'rgba(224,242,254,0.86)',
    accentColor: '#7DD3FC',
    borderColor: 'rgba(125,211,252,0.38)',
    badgeBg: 'rgba(125,211,252,0.16)',
    barColor: '#7DD3FC',
    particleColor: 'rgba(224,242,254,0.45)',
    showMosque: true,
  },
];

type TranslationDisplay = 'both' | 'en' | 'ha' | 'ar';
const THEME_KEY = 'uc_quran_video_theme_v1';
const RECITER_KEY = 'uc_quran_video_reciter_v1';
const FONT_KEY = 'uc_quran_video_font_v1';

const getAyahAudioUrl = getVideoAyahAudioUrl;

const STAR_SEEDS = Array.from({ length: 18 }, (_, i) => ({
  left: ((i * 37 + 13) % 94) + 3,
  top: ((i * 23 + 7) % 86) + 5,
  size: (i % 3) + 2,
  delay: (i * 0.45).toFixed(2),
  duration: 3 + (i % 4),
}));

export function QuranVideoRecitationView() {
  const { activeQuranSurah, setActiveQuranSurah, prefs, showToast, goBack } = useApp();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const BackIcon = prefs.language === 'ar' ? ArrowRight : ArrowLeft;

  const [surahNumber, setSurahNumber] = useState<number>(activeQuranSurah || 1);
  const [reciterId, setReciterId] = useState<string>(() => {
    try { return localStorage.getItem(RECITER_KEY) || VERSE_RECITERS[0].id; } catch { return VERSE_RECITERS[0].id; }
  });
  const [themeId, setThemeId] = useState<string>(() => {
    try { return localStorage.getItem(THEME_KEY) || VIDEO_THEMES[0].id; } catch { return VIDEO_THEMES[0].id; }
  });
  const [fontId, setFontId] = useState<string>(() => {
    try { return localStorage.getItem(FONT_KEY) || ARABIC_FONT_STYLES[0].id; } catch { return ARABIC_FONT_STYLES[0].id; }
  });
  const [transMode, setTransMode] = useState<TranslationDisplay>(
    prefs.language === 'ha' ? 'ha' : prefs.language === 'ar' ? 'ar' : 'en'
  );
  const [fontScale, setFontScale] = useState<number>(1);
  const [speed, setSpeed] = useState<number>(1);
  const [repeatMode, setRepeatMode] = useState<QuranRepeatMode>(() => {
    try {
      const saved = localStorage.getItem('uc_quran_video_repeat');
      if (saved === 'off' || saved === 'all' || saved === 'one') return saved;
    } catch { /* ignore */ }
    return 'off';
  });
  const [volume, setVolumeState] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('uc_quran_video_volume');
      const n = raw === null ? NaN : Number(raw);
      if (Number.isFinite(n)) return Math.max(0, Math.min(1, n));
    } catch { /* ignore */ }
    return 0.9;
  });
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handleVolumeChange = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.9));
    setVolumeState(clamped);
    if (clamped > 0) setMuted(false);
  }, []);

  const [verses, setVerses] = useState<QuranVerse[]>(() => getInstantSurahVerses(surahNumber) ?? []);
  const [loadingVerses, setLoadingVerses] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [slideDir, setSlideDir] = useState<'next' | 'prev'>('next');
  const [exitingVerse, setExitingVerse] = useState<{
    key: string;
    verse: QuranVerse;
    dir: 'next' | 'prev';
  } | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const swipeStartXRef = useRef<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [smoothRatio, setSmoothRatio] = useState(0);

  // Optional live camera PiP overlay
  const [camPipOn, setCamPipOn] = useState(false);
  const [camPipError, setCamPipError] = useState<string | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const camVideoRef = useRef<HTMLVideoElement | null>(null);

  // PRIMARY ENGINE: Sample-accurate Web Audio API gapless crossfade sequencer
  const gaplessEngineRef = useRef<GaplessQuranAudioEngine | null>(null);
  const usingWebAudioRef = useRef<boolean>(false);

  // FALLBACK: Dual-buffer A/B HTML <audio> decks if Web Audio decoding is unavailable
  const deckARef = useRef<HTMLAudioElement | null>(null);
  const deckBRef = useRef<HTMLAudioElement | null>(null);
  const syncedAudioRef = useRef<HTMLAudioElement | null>(null);
  const syncedSrcRef = useRef<string>('');
  const syncedBlobRef = useRef<string | null>(null);
  const syncedSegmentsRef = useRef<AyahTimingSegment[]>([]);
  const syncedLoadTokenRef = useRef<number>(0);
  const activeDeckRef = useRef<0 | 1>(0);
  const deckSrcRef = useRef<[string, string]>(['', '']);
  const deckBlobRef = useRef<[string | null, string | null]>([null, null]);
  const deckLoadTokenRef = useRef<[number, number]>([0, 0]);
  const advancingLockRef = useRef<boolean>(false);
  const playingRef = useRef<boolean>(false);
  const repeatModeRef = useRef<QuranRepeatMode>(repeatMode);
  const activeIdxRef = useRef<number>(0);
  const surahNumRef = useRef<number>(surahNumber);
  const versesRef = useRef<QuranVerse[]>(verses);
  const speedRef = useRef<number>(speed);
  const volumeRef = useRef<number>(volume);
  const mutedRef = useRef<boolean>(muted);

  // Offline Video Qur'an state
  const [cachedVideoCounts, setCachedVideoCounts] = useState<Record<number, number>>({});
  const [videoDlProgress, setVideoDlProgress] = useState<{
    surahDone: number;
    surahTotal: number;
    ayahDone: number;
    ayahTotal: number;
    label: string;
  } | null>(null);
  const videoDlAbortRef = useRef<AbortController | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const verseFlowRef = useRef<HTMLDivElement | null>(null);
  const activeVerseBlockRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const reciter = useMemo(
    () => VERSE_RECITERS.find((r) => r.id === reciterId) ?? VERSE_RECITERS[0],
    [reciterId]
  );
  const theme = useMemo(
    () => VIDEO_THEMES.find((t) => t.id === themeId) ?? VIDEO_THEMES[0],
    [themeId]
  );
  const fontStyle = useMemo(
    () => ARABIC_FONT_STYLES.find((f) => f.id === fontId) ?? ARABIC_FONT_STYLES[0],
    [fontId]
  );
  const surah = useMemo(
    () => SURAHS.find((s) => s.number === surahNumber) ?? SURAHS[0],
    [surahNumber]
  );

  const isSyncedSurahMode = Boolean(reciter.surahAudioBase);
  const availableSurahList = useMemo(
    () =>
      reciter.availableSurahs && reciter.availableSurahs.length > 0
        ? SURAHS.filter((s) => reciter.availableSurahs!.includes(s.number))
        : SURAHS,
    [reciter.availableSurahs]
  );

  const [syncedSurahCached, setSyncedSurahCached] = useState(false);

  const refreshCachedVideo = useCallback(async () => {
    if (reciter.surahAudioBase) {
      const cached = await isUrlCached(
        QURAN_AUDIO_CACHE,
        getSyncedSurahAudioUrl(reciter, surahNumber)
      );
      setSyncedSurahCached(cached);
      setCachedVideoCounts(cached ? { [surahNumber]: surah.ayahs } : {});
      return;
    }
    setSyncedSurahCached(false);
    const counts = await getAllCachedVideoSurahs(reciter.folder);
    setCachedVideoCounts(counts);
  }, [reciter, surah.ayahs, surahNumber]);

  useEffect(() => {
    void refreshCachedVideo();
  }, [refreshCachedVideo]);

  // Fetch & cache official MP3Quran ayah timings for synced Surah-stream reciters (e.g. Ra'ad Al-Kurdi)
  useEffect(() => {
    if (!reciter.mp3quranReadId) {
      syncedSegmentsRef.current = [];
      return;
    }
    const readId = reciter.mp3quranReadId;
    const cached = getCachedMp3QuranAyahTimings(readId, surahNumber);
    if (cached) {
      syncedSegmentsRef.current = cached;
      return;
    }
    const controller = new AbortController();
    let alive = true;
    fetchMp3QuranAyahTimings(readId, surahNumber, controller.signal).then((segs) => {
      if (!alive) return;
      syncedSegmentsRef.current = segs;
    });
    return () => {
      alive = false;
      controller.abort();
    };
  }, [reciter.mp3quranReadId, surahNumber]);

  const transitionToVerse = useCallback(
    (nextSurah: number, nextIdx: number, dir: 'next' | 'prev') => {
      const prevSurah = surahNumRef.current;
      const prevIdx = activeIdxRef.current;
      const prevVerse = versesRef.current[prevIdx];
      if (prevVerse && (nextSurah !== prevSurah || nextIdx !== prevIdx)) {
        if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
        setExitingVerse({
          key: `exit-${prevSurah}-${prevVerse.numberInSurah}-${Date.now()}`,
          verse: prevVerse,
          dir,
        });
        exitTimerRef.current = window.setTimeout(() => {
          setExitingVerse(null);
          exitTimerRef.current = null;
        }, 500);
      }
      setSlideDir(dir);
      if (nextSurah !== prevSurah) {
        setSurahNumber(nextSurah);
        surahNumRef.current = nextSurah;
      }
      setActiveIdx(nextIdx);
      activeIdxRef.current = nextIdx;
    },
    []
  );

  // Initialize sample-accurate Web Audio gapless engine once
  useEffect(() => {
    const engine = new GaplessQuranAudioEngine({
      resolveNextRef: (cur: AyahRef, mode: QuranRepeatMode): AyahRef | null => {
        const meta = SURAHS.find((s) => s.number === cur.surah);
        const totalInSurah = meta?.ayahs ?? versesRef.current.length;
        // Silently preload next Surah text when approaching the end of current Surah
        if (
          mode !== 'one' &&
          cur.ayahNumber >= totalInSurah - 1 &&
          (mode === 'all' || cur.surah < 114)
        ) {
          const upcomingSurah = cur.surah < 114 ? cur.surah + 1 : 1;
          void fetchSurahWithTranslations(upcomingSurah).catch(() => null);
        }
        if (cur.ayahNumber < totalInSurah) {
          return {
            surah: cur.surah,
            ayahIndex: cur.ayahIndex + 1,
            ayahNumber: cur.ayahNumber + 1,
          };
        }
        if (mode === 'all') {
          if (cur.surah < 114) {
            return { surah: cur.surah + 1, ayahIndex: 0, ayahNumber: 1 };
          }
          return { surah: 1, ayahIndex: 0, ayahNumber: 1 };
        }
        if (mode === 'off' && cur.surah < 114) {
          return { surah: cur.surah + 1, ayahIndex: 0, ayahNumber: 1 };
        }
        return null;
      },
      onBoundary: (ref, entry) => {
        const changed =
          ref.surah !== surahNumRef.current || ref.ayahIndex !== activeIdxRef.current;
        if (changed) {
          transitionToVerse(ref.surah, ref.ayahIndex, 'next');
        }
        setSmoothRatio(0);
        setProgress(0);
        setDuration(entry.trimmedDuration);
      },
      onPlaybackComplete: () => {
        setPlaying(false);
      },
    });
    gaplessEngineRef.current = engine;

    return () => {
      videoDlAbortRef.current?.abort();
      if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
      engine.dispose();
      gaplessEngineRef.current = null;
      if (syncedBlobRef.current) {
        URL.revokeObjectURL(syncedBlobRef.current);
        syncedBlobRef.current = null;
      }
      deckBlobRef.current.forEach((b) => {
        if (b) URL.revokeObjectURL(b);
      });
      deckBlobRef.current = [null, null];
    };
  }, [transitionToVerse]);

  const currentSurahCachedAyahs = isSyncedSurahMode
    ? syncedSurahCached
      ? surah.ayahs
      : 0
    : cachedVideoCounts[surahNumber] ?? 0;
  const currentSurahOfflineComplete = isSyncedSurahMode
    ? syncedSurahCached
    : currentSurahCachedAyahs >= surah.ayahs && surah.ayahs > 0;
  const offlineCompleteSurahCount = useMemo(
    () =>
      SURAHS.filter((s) => (cachedVideoCounts[s.number] ?? 0) >= s.ayahs).length,
    [cachedVideoCounts]
  );

  // Keep refs fresh for gapless audio callbacks
  playingRef.current = playing;
  repeatModeRef.current = repeatMode;
  activeIdxRef.current = activeIdx;
  surahNumRef.current = surahNumber;
  versesRef.current = verses;
  speedRef.current = speed;
  volumeRef.current = volume;
  mutedRef.current = muted;

  const getDeck = (idx: 0 | 1) => (idx === 0 ? deckARef.current : deckBRef.current);
  const getActiveDeck = () => getDeck(activeDeckRef.current);

  const loadDeckUrl = useCallback((idx: 0 | 1, url: string): Promise<void> => {
    const el = getDeck(idx);
    if (!el || !url) return Promise.resolve();
    if (deckSrcRef.current[idx] === url) return Promise.resolve();
    deckSrcRef.current[idx] = url;
    const token = ++deckLoadTokenRef.current[idx];

    // Check Cache API immediately so offline verses play from local Blob URL with zero network
    return getCachedBlobUrl(QURAN_VIDEO_AYAH_CACHE, url)
      .then((blobUrl) => {
        if (deckLoadTokenRef.current[idx] !== token) {
          if (blobUrl) URL.revokeObjectURL(blobUrl);
          return;
        }
        const prevBlob = deckBlobRef.current[idx];
        if (prevBlob) {
          URL.revokeObjectURL(prevBlob);
          deckBlobRef.current[idx] = null;
        }
        const targetEl = getDeck(idx);
        if (!targetEl) {
          if (blobUrl) URL.revokeObjectURL(blobUrl);
          return;
        }
        if (blobUrl) {
          deckBlobRef.current[idx] = blobUrl;
          targetEl.src = blobUrl;
        } else {
          // Stream directly without a duplicate background fetch to reduce online data consumption
          targetEl.src = url;
        }
        targetEl.preload = 'none';
        targetEl.playbackRate = speedRef.current;
        targetEl.volume = mutedRef.current ? 0 : volumeRef.current;
        targetEl.muted = mutedRef.current;
        targetEl.load();
      })
      .catch(() => undefined);
  }, []);

  const loadSyncedSurahUrl = useCallback(async (targetReciter: VideoReciter, sNum: number): Promise<HTMLAudioElement | null> => {
    const el = syncedAudioRef.current;
    const url = getSyncedSurahAudioUrl(targetReciter, sNum);
    if (!el || !url) return null;
    if (syncedSrcRef.current === url && el.src) return el;

    syncedSrcRef.current = url;
    const token = ++syncedLoadTokenRef.current;
    const blobUrl = await getCachedBlobUrl(QURAN_AUDIO_CACHE, url);
    if (syncedLoadTokenRef.current !== token) {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      return null;
    }
    if (syncedBlobRef.current) {
      URL.revokeObjectURL(syncedBlobRef.current);
      syncedBlobRef.current = null;
    }
    if (blobUrl) {
      syncedBlobRef.current = blobUrl;
      el.src = blobUrl;
    } else {
      el.src = url;
    }
    el.preload = 'none';
    el.playbackRate = speedRef.current;
    el.volume = mutedRef.current ? 0 : volumeRef.current;
    el.muted = mutedRef.current;
    el.load();
    return el;
  }, []);

  const preloadNextFor = useCallback(
    (sNum: number, vIdx: number) => {
      const standbyIdx: 0 | 1 = activeDeckRef.current === 0 ? 1 : 0;
      const list = versesRef.current;
      let nextUrl = '';
      if (vIdx + 1 < list.length) {
        nextUrl = getAyahAudioUrl(reciter.folder, sNum, list[vIdx + 1].numberInSurah);
      } else if (
        repeatModeRef.current === 'all' ||
        (repeatModeRef.current === 'off' && sNum < 114)
      ) {
        const nextSurahNum = sNum < 114 ? sNum + 1 : 1;
        nextUrl = getAyahAudioUrl(reciter.folder, nextSurahNum, 1);
      }
      if (nextUrl) loadDeckUrl(standbyIdx, nextUrl);
    },
    [loadDeckUrl, reciter.folder]
  );

  const handleDownloadCurrentSurahOffline = useCallback(async () => {
    if (videoDlProgress) return;
    if (!navigator.onLine) {
      showToast('Connect to the internet to save this Surah for offline video play.');
      return;
    }
    const controller = new AbortController();
    videoDlAbortRef.current = controller;
    setVideoDlProgress({
      surahDone: 0,
      surahTotal: 1,
      ayahDone: 0,
      ayahTotal: isSyncedSurahMode ? 1 : surah.ayahs,
      label: `Surah ${surah.name}`,
    });
    if (isSyncedSurahMode) {
      const url = getSyncedSurahAudioUrl(reciter, surahNumber);
      const tasks: Promise<unknown>[] = [
        cacheUrl(QURAN_AUDIO_CACHE, url, controller.signal),
        fetchSurahWithTranslations(surahNumber, { signal: controller.signal }).catch(() => null),
      ];
      if (reciter.mp3quranReadId) {
        tasks.push(fetchMp3QuranAyahTimings(reciter.mp3quranReadId, surahNumber, controller.signal));
      }
      const [ok] = await Promise.all(tasks);
      videoDlAbortRef.current = null;
      setVideoDlProgress(null);
      await refreshCachedVideo();
      showToast(
        ok
          ? `Surah ${surah.name} (${reciter.name}) saved offline`
          : `Could not save Surah ${surah.name} offline — check connection`
      );
      return;
    }
    const res = await downloadVideoSurahOffline(
      reciter.folder,
      surahNumber,
      (done, total) => {
        setVideoDlProgress({
          surahDone: done >= total ? 1 : 0,
          surahTotal: 1,
          ayahDone: done,
          ayahTotal: total,
          label: `Surah ${surah.name}`,
        });
      },
      controller.signal
    );
    videoDlAbortRef.current = null;
    setVideoDlProgress(null);
    await refreshCachedVideo();
    if (controller.signal.aborted) {
      showToast(`Paused offline save (${res.cached}/${res.total} verses cached)`);
    } else {
      showToast(
        `Surah ${surah.name} saved offline (${res.cached}/${res.total} verses${res.textReady ? ' + text' : ''})`
      );
    }
  }, [isSyncedSurahMode, reciter, refreshCachedVideo, showToast, surah.ayahs, surah.name, surahNumber, videoDlProgress]);

  const handleDownloadShortSurahsVideo = useCallback(async () => {
    if (videoDlProgress) return;
    if (!navigator.onLine) {
      showToast('Connect to the internet to save the Short Surahs video pack.');
      return;
    }
    const controller = new AbortController();
    videoDlAbortRef.current = controller;
    setVideoDlProgress({
      surahDone: 0,
      surahTotal: SHORT_SURAHS_PACK.length,
      ayahDone: 0,
      ayahTotal: 0,
      label: "Short Surahs (1, 78–114)",
    });
    const res = await downloadVideoSurahsBatch(
      reciter.folder,
      SHORT_SURAHS_PACK,
      (sDone, sTotal, curName, aDone, aTotal) => {
        setVideoDlProgress({
          surahDone: sDone,
          surahTotal: sTotal,
          ayahDone: aDone,
          ayahTotal: aTotal,
          label: `${curName}`,
        });
      },
      controller.signal
    );
    videoDlAbortRef.current = null;
    setVideoDlProgress(null);
    await refreshCachedVideo();
    showToast(
      controller.signal.aborted
        ? `Download paused (${res.completedSurahs} Surahs ready offline)`
        : `Offline Video Pack ready: ${res.completedSurahs}/${res.totalSurahs} Surahs saved`
    );
  }, [reciter.folder, refreshCachedVideo, showToast, videoDlProgress]);

  const handleRemoveCurrentSurahOffline = useCallback(async () => {
    if (isSyncedSurahMode) {
      await deleteCachedUrl(QURAN_AUDIO_CACHE, getSyncedSurahAudioUrl(reciter, surahNumber));
    } else {
      await deleteVideoSurahOffline(reciter.folder, surahNumber, surah.ayahs);
    }
    await refreshCachedVideo();
    showToast(`Removed offline video audio for Surah ${surah.name}`);
  }, [isSyncedSurahMode, reciter, refreshCachedVideo, showToast, surah.ayahs, surah.name, surahNumber]);

  const currentVerse = verses[activeIdx] ?? null;

  // Persist user preferences
  useEffect(() => {
    try { localStorage.setItem(THEME_KEY, themeId); } catch { /* ignore */ }
  }, [themeId]);
  useEffect(() => {
    try { localStorage.setItem(RECITER_KEY, reciterId); } catch { /* ignore */ }
  }, [reciterId]);
  useEffect(() => {
    try { localStorage.setItem(FONT_KEY, fontId); } catch { /* ignore */ }
  }, [fontId]);
  useEffect(() => {
    try { localStorage.setItem('uc_quran_video_volume', String(volume)); } catch { /* ignore */ }
  }, [volume]);
  useEffect(() => {
    try { localStorage.setItem('uc_quran_video_repeat', repeatMode); } catch { /* ignore */ }
  }, [repeatMode]);

  // Load Surah verses (Arabic + English + Hausa)
  useEffect(() => {
    const controller = new AbortController();
    let mounted = true;
    const instant = getInstantSurahVerses(surahNumber);
    if (instant && instant.length > 0) {
      setVerses(instant);
      versesRef.current = instant;
      setLoadingVerses(false);
    } else {
      setLoadingVerses(true);
    }
    setActiveQuranSurah(surahNumber);
    fetchSurahWithTranslations(surahNumber, { signal: controller.signal })
      .then((res) => {
        if (!mounted) return;
        if (res.verses.length > 0) {
          setVerses(res.verses);
          versesRef.current = res.verses;
        }
        setLoadingVerses(false);
      })
      .catch(() => {
        if (mounted) setLoadingVerses(false);
      });
    return () => {
      mounted = false;
      controller.abort();
    };
  }, [surahNumber, setActiveQuranSurah]);

  // Sync audio playback rate, volume, mute, repeat mode & reciter folder to BOTH Web Audio engine and fallback decks
  useEffect(() => {
    const engine = gaplessEngineRef.current;
    if (engine) {
      engine.setSpeed(speed);
      engine.setVolume(volume);
      engine.setMuted(muted);
      engine.setRepeatMode(repeatMode);
      engine.setFolder(reciter.folder);
    }
    [deckARef.current, deckBRef.current, syncedAudioRef.current].forEach((el) => {
      if (!el) return;
      el.playbackRate = speed;
      el.volume = muted ? 0 : volume;
      el.muted = muted;
    });
  }, [speed, volume, muted, repeatMode, reciter.folder]);

  // Instantaneous Gapless Swap to Next Verse using pre-buffered standby deck
  const triggerGaplessAdvance = useCallback(() => {
    if (advancingLockRef.current) return;
    advancingLockRef.current = true;

    const currentDeck = getActiveDeck();
    if (repeatModeRef.current === 'one' && currentDeck) {
      currentDeck.currentTime = 0;
      setSmoothRatio(0);
      setProgress(0);
      currentDeck
        .play()
        .then(() => {
          advancingLockRef.current = false;
        })
        .catch(() => {
          setPlaying(false);
          advancingLockRef.current = false;
        });
      return;
    }

    const curIdx = activeIdxRef.current;
    const curSurah = surahNumRef.current;
    const list = versesRef.current;

    let nextSurah = curSurah;
    let nextIdx = curIdx + 1;
    let nextAyahNumber = list[nextIdx]?.numberInSurah ?? 0;

    if (nextIdx >= list.length) {
      if (
        repeatModeRef.current === 'all' ||
        (repeatModeRef.current === 'off' && curSurah < 114)
      ) {
        nextSurah = curSurah < 114 ? curSurah + 1 : 1;
        nextIdx = 0;
        nextAyahNumber = 1;
      } else {
        setPlaying(false);
        advancingLockRef.current = false;
        return;
      }
    }

    const nextUrl = getAyahAudioUrl(reciter.folder, nextSurah, nextAyahNumber);
    const standbyIdx: 0 | 1 = activeDeckRef.current === 0 ? 1 : 0;
    const standbyDeck = getDeck(standbyIdx);

    if (currentDeck) {
      currentDeck.pause();
    }

    if (standbyDeck) {
      if (deckSrcRef.current[standbyIdx] !== nextUrl) {
        loadDeckUrl(standbyIdx, nextUrl);
      }
      standbyDeck.currentTime = 0;
      standbyDeck.playbackRate = speedRef.current;
      standbyDeck.volume = mutedRef.current ? 0 : volumeRef.current;
      standbyDeck.muted = mutedRef.current;
      activeDeckRef.current = standbyIdx;

      setSmoothRatio(0);
      setProgress(0);
      setDuration(Number.isFinite(standbyDeck.duration) ? standbyDeck.duration : 0);

      transitionToVerse(nextSurah, nextIdx, 'next');

      standbyDeck
        .play()
        .then(() => {
          setPlaying(true);
          setBuffering(false);
          advancingLockRef.current = false;
          // Immediately pre-buffer the verse AFTER this one
          preloadNextFor(nextSurah, nextIdx);
        })
        .catch(() => {
          setPlaying(false);
          setBuffering(false);
          advancingLockRef.current = false;
        });
    } else {
      advancingLockRef.current = false;
    }
  }, [loadDeckUrl, preloadNextFor, reciter.folder]);

  // High-precision 60fps RAF loop synchronized to Web Audio clock, MP3Quran synced Surah stream, or fallback HTML <audio>
  useEffect(() => {
    if (!playing) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      return;
    }
    const tick = () => {
      if (isSyncedSurahMode) {
        const el = syncedAudioRef.current;
        if (el) {
          const curSec = el.currentTime;
          const curMs = curSec * 1000;
          const segs = syncedSegmentsRef.current;
          if (segs.length > 0) {
            const segIdx = findSegmentIndexAtMs(segs, curMs);
            if (segIdx >= 0) {
              const seg = segs[segIdx];
              const targetIdx = Math.max(0, Math.min(versesRef.current.length - 1, seg.ayah - 1));
              if (repeatModeRef.current === 'one' && curMs >= seg.end_time - 60 && activeIdxRef.current === targetIdx) {
                el.currentTime = seg.start_time / 1000;
              } else if (
                repeatModeRef.current !== 'one' &&
                targetIdx !== activeIdxRef.current &&
                versesRef.current.length > 0
              ) {
                transitionToVerse(
                  surahNumRef.current,
                  targetIdx,
                  targetIdx > activeIdxRef.current ? 'next' : 'prev'
                );
              }
              const activeSeg =
                segs[Math.min(segs.length - 1, activeIdxRef.current)] ?? seg;
              const segDur = Math.max(0.25, (activeSeg.end_time - activeSeg.start_time) / 1000);
              const segElapsed = Math.max(0, Math.min(segDur, (curMs - activeSeg.start_time) / 1000));
              setProgress(segElapsed);
              setDuration(segDur);
              setSmoothRatio(Math.min(1, Math.max(0, segElapsed / segDur)));
            }
          } else if (el.duration > 0 && Number.isFinite(el.duration)) {
            setProgress(curSec);
            setDuration(el.duration);
            setSmoothRatio(Math.min(1, Math.max(0, curSec / el.duration)));
          }
        }
      } else if (usingWebAudioRef.current && gaplessEngineRef.current) {
        const snap = gaplessEngineRef.current.tick();
        if (snap) {
          setProgress(snap.elapsed);
          setDuration(snap.duration);
          setSmoothRatio(snap.ratio);
        }
      } else {
        const el = getActiveDeck();
        if (el && el.duration > 0 && Number.isFinite(el.duration)) {
          const cur = el.currentTime;
          const dur = el.duration;
          setProgress(cur);
          setDuration(dur);
          setSmoothRatio(Math.min(1, Math.max(0, cur / dur)));

          // Fallback early swap before trailing silence
          if (!advancingLockRef.current && repeatModeRef.current !== 'one' && dur > 0.6 && dur - cur <= 0.08) {
            triggerGaplessAdvance();
          }
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [isSyncedSurahMode, playing, transitionToVerse, triggerGaplessAdvance]);

  // Only pre-buffer the upcoming verse while actively playing to minimize idle online data usage
  useEffect(() => {
    if (!playing || isSyncedSurahMode || !currentVerse) return;
    const engine = gaplessEngineRef.current;
    if (engine) {
      engine.setFolder(reciter.folder);
      if (activeIdx + 1 < verses.length) {
        engine.prefetch({
          surah: surahNumber,
          ayahIndex: activeIdx + 1,
          ayahNumber: verses[activeIdx + 1].numberInSurah,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, isSyncedSurahMode, reciter.folder, activeIdx, surahNumber]);

  // Single-verse slide view keeps the active verse centered automatically (no multi-verse scroll list needed)

  // Fullscreen & camera cleanup
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);
  useEffect(() => {
    return () => {
      if (camStreamRef.current) {
        camStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const seekToRatio = useCallback((ratio: number) => {
    const clamped = Math.max(0, Math.min(0.99, ratio));
    setSmoothRatio(clamped);
    if (isSyncedSurahMode) {
      const el = syncedAudioRef.current;
      const seg = syncedSegmentsRef.current[activeIdxRef.current];
      if (el && seg) {
        const segDur = Math.max(0.25, (seg.end_time - seg.start_time) / 1000);
        el.currentTime = seg.start_time / 1000 + clamped * segDur;
      } else if (el && el.duration > 0 && Number.isFinite(el.duration)) {
        el.currentTime = clamped * el.duration;
      }
      return;
    }
    if (usingWebAudioRef.current && gaplessEngineRef.current) {
      gaplessEngineRef.current.seekRatio(clamped);
      return;
    }
    const el = getActiveDeck();
    if (el && duration > 0) {
      el.currentTime = clamped * duration;
    }
  }, [duration, isSyncedSurahMode]);

  const jumpToVerse = useCallback(
    async (targetIdx: number, autoPlay?: boolean) => {
      const list = versesRef.current;
      const clamped = Math.max(0, Math.min(list.length - 1, targetIdx));
      const verse = list[clamped];
      if (!verse) return;

      const shouldPlay = autoPlay ?? playingRef.current;
      const dir: 'next' | 'prev' = clamped < activeIdxRef.current ? 'prev' : 'next';
      transitionToVerse(surahNumber, clamped, dir);
      setSmoothRatio(0);
      setProgress(0);
      setDuration(0);

      // Pause fallback decks when jumping
      deckARef.current?.pause();
      deckBRef.current?.pause();

      if (isSyncedSurahMode) {
        gaplessEngineRef.current?.pause();
        const el = await loadSyncedSurahUrl(reciter, surahNumber);
        if (reciter.mp3quranReadId) {
          let segs = syncedSegmentsRef.current;
          if (!segs.length) {
            segs = await fetchMp3QuranAyahTimings(reciter.mp3quranReadId, surahNumber);
            syncedSegmentsRef.current = segs;
          }
          const seg = segs.find((s) => s.ayah === verse.numberInSurah) ?? segs[clamped];
          if (el && seg) {
            el.currentTime = seg.start_time / 1000;
          }
        } else if (el && el.duration > 0 && Number.isFinite(el.duration) && list.length > 0) {
          el.currentTime = (clamped / list.length) * el.duration;
        }
        if (shouldPlay && el) {
          setBuffering(true);
          try {
            await el.play();
            setPlaying(true);
          } catch {
            setPlaying(false);
          } finally {
            setBuffering(false);
          }
        }
        return;
      }

      if (shouldPlay) {
        setBuffering(true);
        const engine = gaplessEngineRef.current;
        if (engine) {
          engine.setFolder(reciter.folder);
          const started = await engine.playVerse(
            { surah: surahNumber, ayahIndex: clamped, ayahNumber: verse.numberInSurah },
            0
          );
          if (started) {
            usingWebAudioRef.current = true;
            setPlaying(true);
            setBuffering(false);
            return;
          }
        }
        // Fallback to HTML <audio> decks if Web Audio decode failed
        usingWebAudioRef.current = false;
        const url = getAyahAudioUrl(reciter.folder, surahNumber, verse.numberInSurah);
        const otherIdx: 0 | 1 = activeDeckRef.current === 0 ? 1 : 0;
        await loadDeckUrl(otherIdx, url);
        activeDeckRef.current = otherIdx;
        const newDeck = getDeck(otherIdx);
        if (newDeck) {
          try {
            newDeck.currentTime = 0;
            await newDeck.play();
            setPlaying(true);
          } catch {
            setPlaying(false);
          } finally {
            setBuffering(false);
          }
        } else {
          setBuffering(false);
        }
        preloadNextFor(surahNumber, clamped);
      } else {
        gaplessEngineRef.current?.pause();
      }
    },
    [isSyncedSurahMode, loadDeckUrl, loadSyncedSurahUrl, preloadNextFor, reciter, surahNumber, transitionToVerse]
  );

  const togglePlay = useCallback(async () => {
    if (!currentVerse) return;
    if (playing) {
      gaplessEngineRef.current?.pause();
      deckARef.current?.pause();
      deckBRef.current?.pause();
      syncedAudioRef.current?.pause();
      setPlaying(false);
      return;
    }

    if (isSyncedSurahMode) {
      gaplessEngineRef.current?.pause();
      deckARef.current?.pause();
      deckBRef.current?.pause();
      setBuffering(true);
      try {
        const el = await loadSyncedSurahUrl(reciter, surahNumber);
        if (!el) throw new Error('Audio unavailable');
        if (reciter.mp3quranReadId) {
          let segs = syncedSegmentsRef.current;
          if (!segs.length) {
            segs = await fetchMp3QuranAyahTimings(reciter.mp3quranReadId, surahNumber);
            syncedSegmentsRef.current = segs;
          }
          const seg = segs.find((s) => s.ayah === currentVerse.numberInSurah) ?? segs[activeIdx];
          if (seg && (el.currentTime * 1000 < seg.start_time - 250 || el.currentTime * 1000 > seg.end_time + 250)) {
            el.currentTime = seg.start_time / 1000;
          }
        }
        await el.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
        showToast(
          !navigator.onLine
            ? 'Offline — save this Surah in Settings while online to play offline.'
            : `Could not stream ${reciter.name} — check connection and try again.`
        );
      } finally {
        setBuffering(false);
      }
      return;
    }

    setBuffering(true);
    const engine = gaplessEngineRef.current;
    if (engine) {
      engine.setFolder(reciter.folder);
      const started = await engine.playVerse(
        { surah: surahNumber, ayahIndex: activeIdx, ayahNumber: currentVerse.numberInSurah },
        smoothRatio > 0.02 && smoothRatio < 0.95 ? smoothRatio : 0
      );
      if (started) {
        usingWebAudioRef.current = true;
        setPlaying(true);
        setBuffering(false);
        return;
      }
    }

    // Fallback to dual-buffer HTML <audio> decks
    usingWebAudioRef.current = false;
    const activeEl = getActiveDeck();
    if (!activeEl) {
      setBuffering(false);
      return;
    }
    const url = getAyahAudioUrl(reciter.folder, surahNumber, currentVerse.numberInSurah);
    try {
      if (deckSrcRef.current[activeDeckRef.current] !== url || !activeEl.src) {
        deckSrcRef.current[activeDeckRef.current] = '';
        await loadDeckUrl(activeDeckRef.current, url);
      }
      await activeEl.play();
      setPlaying(true);
      preloadNextFor(surahNumber, activeIdx);
    } catch {
      setPlaying(false);
      showToast(
        !navigator.onLine
          ? 'Offline — save this Surah below while online to play offline.'
          : 'Tap Play again to start continuous recitation.'
      );
    } finally {
      setBuffering(false);
    }
  }, [activeIdx, currentVerse, isSyncedSurahMode, loadDeckUrl, loadSyncedSurahUrl, playing, preloadNextFor, reciter, showToast, smoothRatio, surahNumber]);

  const handleSurahChange = (nextSurah: number) => {
    const keepPlaying = playingRef.current;
    gaplessEngineRef.current?.pause();
    deckARef.current?.pause();
    deckBRef.current?.pause();
    syncedAudioRef.current?.pause();
    deckSrcRef.current = ['', ''];
    syncedSrcRef.current = '';
    syncedSegmentsRef.current = reciter.mp3quranReadId
      ? getCachedMp3QuranAyahTimings(reciter.mp3quranReadId, nextSurah) ?? []
      : [];
    transitionToVerse(nextSurah, 0, 'next');
    setSmoothRatio(0);
    setProgress(0);
    setDuration(0);
    if (keepPlaying) {
      if (isSyncedSurahMode) {
        if (reciter.mp3quranReadId) {
          const readId = reciter.mp3quranReadId;
          void Promise.all([
            loadSyncedSurahUrl(reciter, nextSurah),
            fetchMp3QuranAyahTimings(readId, nextSurah),
          ]).then(([el, segs]) => {
            syncedSegmentsRef.current = segs;
            if (el) {
              el.currentTime = 0;
              el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
            }
          });
        } else {
          void loadSyncedSurahUrl(reciter, nextSurah).then((el) => {
            if (el) {
              el.currentTime = 0;
              el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
            }
          });
        }
        return;
      }
      const engine = gaplessEngineRef.current;
      if (engine) {
        engine.setFolder(reciter.folder);
        void engine
          .playVerse({ surah: nextSurah, ayahIndex: 0, ayahNumber: 1 }, 0)
          .then((ok) => {
            if (ok) {
              usingWebAudioRef.current = true;
              setPlaying(true);
            } else {
              usingWebAudioRef.current = false;
              const url = getAyahAudioUrl(reciter.folder, nextSurah, 1);
              void loadDeckUrl(activeDeckRef.current, url).then(() => {
                getActiveDeck()?.play().catch(() => setPlaying(false));
              });
            }
          });
      }
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && stageRef.current) {
        await stageRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      showToast('Fullscreen mode is not supported on this screen.');
    }
  };

  const toggleCamPip = async () => {
    setCamPipError(null);
    if (camPipOn) {
      if (camStreamRef.current) {
        camStreamRef.current.getTracks().forEach((t) => t.stop());
        camStreamRef.current = null;
      }
      if (camVideoRef.current) camVideoRef.current.srcObject = null;
      setCamPipOn(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });
      camStreamRef.current = stream;
      setCamPipOn(true);
      setTimeout(() => {
        if (camVideoRef.current && camStreamRef.current) {
          camVideoRef.current.srcObject = camStreamRef.current;
          camVideoRef.current.play().catch(() => null);
        }
      }, 60);
      showToast('Camera overlay enabled');
    } catch {
      setCamPipError('Camera permission blocked. Allow camera access in browser settings.');
    }
  };

  const handleDownloadCard = async () => {
    if (!currentVerse) return;
    await downloadShareableCard({
      kicker: `Surah ${surah.name} (${surah.number}:${currentVerse.numberInSurah})`,
      arabic: currentVerse.arabic,
      translation:
        transMode === 'ha'
          ? currentVerse.hausa || currentVerse.english
          : currentVerse.english || currentVerse.hausa,
      reference: `${reciter.name} · UMMAH CONNECT`,
    });
    showToast('Verse card downloaded');
  };

  const pct = duration > 0 ? Math.min(100, (progress / duration) * 100) : 0;

  return (
    <div className="h-[100dvh] w-full overflow-hidden">
      {/* Dual-buffer A/B Audio Decks for TRUE zero-gap continuous playback (preload=none to save data) */}
      <audio
        ref={deckARef}
        preload="none"
        onPlaying={() => {
          if (activeDeckRef.current === 0) {
            setPlaying(true);
            setBuffering(false);
          }
        }}
        onEnded={() => {
          if (activeDeckRef.current === 0) triggerGaplessAdvance();
        }}
        onError={() => {
          if (activeDeckRef.current === 0) {
            setBuffering(false);
            setPlaying(false);
            showToast('Could not stream this ayah — check connection or try another reciter.');
          }
        }}
      />
      <audio
        ref={deckBRef}
        preload="none"
        onPlaying={() => {
          if (activeDeckRef.current === 1) {
            setPlaying(true);
            setBuffering(false);
          }
        }}
        onEnded={() => {
          if (activeDeckRef.current === 1) triggerGaplessAdvance();
        }}
        onError={() => {
          if (activeDeckRef.current === 1) {
            setBuffering(false);
            setPlaying(false);
          }
        }}
      />
      {/* Ayah-synced full-Surah audio stream (used for Ra'ad Al-Kurdi via MP3Quran timings) */}
      <audio
        ref={syncedAudioRef}
        preload="none"
        onPlaying={() => {
          setPlaying(true);
          setBuffering(false);
        }}
        onEnded={() => {
          const curSurah = surahNumRef.current;
          if (repeatModeRef.current === 'one' && syncedAudioRef.current) {
            const seg = syncedSegmentsRef.current[activeIdxRef.current];
            syncedAudioRef.current.currentTime = seg ? seg.start_time / 1000 : 0;
            syncedAudioRef.current.play().catch(() => setPlaying(false));
            return;
          }
          if (repeatModeRef.current === 'all' || (repeatModeRef.current === 'off' && curSurah < 114)) {
            const avail = reciter.availableSurahs;
            let nextS = curSurah < 114 ? curSurah + 1 : 1;
            if (avail && avail.length > 0) {
              const curIdx = avail.indexOf(curSurah);
              nextS = curIdx >= 0 && curIdx + 1 < avail.length ? avail[curIdx + 1] : avail[0];
            }
            handleSurahChange(nextS);
          } else {
            setPlaying(false);
          }
        }}
        onError={() => {
          setBuffering(false);
          setPlaying(false);
          showToast('Could not stream recitation — check connection or save offline in Settings.');
        }}
      />

      {/* ============== FULL-SCREEN CONTINUOUS VIDEO STAGE ============== */}
      <div
        ref={stageRef}
        className="relative overflow-hidden flex flex-col justify-between transition-all duration-700 w-full h-[100dvh]"
        style={{
          ...theme.bgStyle,
          color: theme.textColor,
        }}
      >
        <div className="absolute inset-0 islamic-tile-pattern opacity-40 pointer-events-none" />
        {theme.showMosque && (
          <MosqueSilhouette className="absolute bottom-0 right-0 w-full md:w-3/4 h-2/3 opacity-20 pointer-events-none" />
        )}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {STAR_SEEDS.map((st, idx) => (
            <span
              key={idx}
              className="absolute rounded-full animate-pulse"
              style={{
                left: `${st.left}%`,
                top: `${st.top}%`,
                width: `${st.size}px`,
                height: `${st.size}px`,
                backgroundColor: theme.particleColor,
                animationDelay: `${st.delay}s`,
                animationDuration: `${st.duration}s`,
              }}
            />
          ))}
        </div>

        {/* Ornamental Frame */}
        <div
          className="absolute inset-2.5 md:inset-3.5 rounded-2xl pointer-events-none"
          style={{ border: `1px solid ${theme.borderColor}` }}
        />

        {/* Optional Live Camera PiP */}
        {camPipOn && (
          <div
            className="absolute top-18 right-5 md:right-7 z-20 w-24 sm:w-28 aspect-square rounded-2xl overflow-hidden shadow-xl"
            style={{ border: `2px solid ${theme.accentColor}` }}
          >
            <video
              ref={camVideoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover scale-x-[-1]"
            />
          </div>
        )}

        {/* Minimal Integrated Full-Screen Header: Back (top-left) + Settings (top-right) */}
        <header className="relative z-10 px-4 sm:px-6 pt-4 pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={goBack}
              aria-label="Back"
              className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 cursor-pointer"
              style={{
                backgroundColor: theme.badgeBg,
                color: theme.textColor,
                border: `1px solid ${theme.borderColor}`,
              }}
            >
              <BackIcon className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 truncate">
                <span className="text-sm sm:text-base font-extrabold truncate">
                  {surah.number}. {surah.name}
                </span>
                <span
                  className="hidden sm:inline text-lg shrink-0"
                  style={{ fontFamily: fontStyle.family, color: theme.accentColor }}
                >
                  {surah.arabic}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px]" style={{ color: theme.subTextColor }}>
                <span className="font-mono-num font-bold" style={{ color: theme.accentColor }}>
                  {currentVerse?.numberInSurah ?? 1} / {surah.ayahs}
                </span>
                <span className="truncate hidden sm:inline">· {reciter.name}</span>
                {currentSurahOfflineComplete && (
                  <span
                    className="inline-flex items-center gap-1 font-bold"
                    style={{ color: theme.accentColor }}
                    title="Saved offline"
                  >
                    <CheckCircle2 className="w-3 h-3" /> Offline
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Video recitation settings"
            className="px-3 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer shadow-sm"
            style={{
              backgroundColor: theme.badgeBg,
              color: theme.accentColor,
              border: `1px solid ${theme.borderColor}`,
            }}
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">Settings</span>
          </button>
        </header>

        {/* SLIDING SINGLE-VERSE STAGE — displays ONLY the currently recited verse */}
        <div
          ref={verseFlowRef}
          onTouchStart={(e) => {
            swipeStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (swipeStartXRef.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? swipeStartXRef.current;
            const dx = endX - swipeStartXRef.current;
            swipeStartXRef.current = null;
            if (Math.abs(dx) > 55) {
              if (dx < 0 && activeIdx < verses.length - 1) jumpToVerse(activeIdx + 1);
              else if (dx > 0 && activeIdx > 0) jumpToVerse(activeIdx - 1);
            }
          }}
          className="relative z-10 flex-1 overflow-y-auto uc-no-scrollbar flex items-center justify-center px-5 sm:px-10 md:px-14 py-6"
        >
          {loadingVerses && !currentVerse ? (
            <div className="flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin" style={{ color: theme.accentColor }} />
              <span className="text-sm" style={{ color: theme.subTextColor }}>
                Loading Surah {surah.name}...
              </span>
            </div>
          ) : currentVerse ? (
            <div className="relative w-full max-w-5xl mx-auto flex items-center justify-center min-h-[220px]">
              {/* Simultaneous outgoing verse layer dissolves smoothly as the next verse glides in */}
              {exitingVerse && (
                <div
                  key={exitingVerse.key}
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2 sm:px-6 ${
                    exitingVerse.dir === 'prev' ? 'uc-slide-out-prev' : 'uc-slide-out-next'
                  }`}
                >
                  {exitingVerse.verse.numberInSurah === 1 && surahNumber !== 1 && surahNumber !== 9 && (
                    <p
                      dir="rtl"
                      className="mb-3 text-center opacity-90"
                      style={{
                        fontFamily: fontStyle.family,
                        color: theme.accentColor,
                        fontSize: `clamp(1.25rem, ${2.2 * fontScale}vw, ${1.9 * fontScale}rem)`,
                      }}
                    >
                      بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                    </p>
                  )}
                  <p
                    dir="rtl"
                    className="flex flex-wrap justify-center items-center gap-x-2.5 gap-y-2.5 drop-shadow-sm"
                    style={{
                      fontFamily: fontStyle.family,
                      fontWeight: fontStyle.weight,
                      lineHeight: fontStyle.lineHeight,
                      fontSize: `clamp(1.85rem, ${3.8 * fontScale * fontStyle.sizeFactor}vw, ${3.45 * fontScale * fontStyle.sizeFactor}rem)`,
                    }}
                  >
                    <span>
                      {stripLeadingBismillah(
                        exitingVerse.verse.arabic,
                        surahNumber,
                        exitingVerse.verse.numberInSurah
                      )}
                    </span>
                    <span
                      className="inline-block mx-1.5 text-[0.52em] font-mono-num px-2.5 py-0.5 rounded-full align-middle"
                      style={{
                        color: theme.accentColor,
                        border: `1.5px solid ${theme.borderColor}`,
                      }}
                    >
                      {exitingVerse.verse.numberInSurah}
                    </span>
                  </p>
                  {(transMode === 'en' || transMode === 'both') && exitingVerse.verse.english && (
                    <p
                      className="mt-5 text-sm sm:text-base md:text-lg leading-relaxed max-w-3xl mx-auto"
                      style={{ color: theme.subTextColor }}
                    >
                      {exitingVerse.verse.english}
                    </p>
                  )}
                  {(transMode === 'ha' || transMode === 'both') && exitingVerse.verse.hausa && (
                    <p
                      className="mt-2 text-sm sm:text-base italic leading-relaxed max-w-3xl mx-auto"
                      style={{ color: theme.subTextColor, opacity: 0.92 }}
                    >
                      {exitingVerse.verse.hausa}
                    </p>
                  )}
                </div>
              )}

              <div
                key={`${surahNumber}-${currentVerse.numberInSurah}`}
                ref={activeVerseBlockRef}
                className={`w-full text-center px-2 sm:px-6 my-auto ${
                  slideDir === 'prev' ? 'uc-slide-prev' : 'uc-slide-next'
                }`}
              >
                {currentVerse.numberInSurah === 1 && surahNumber !== 1 && surahNumber !== 9 && (
                  <p
                    dir="rtl"
                    className="mb-3 text-center opacity-95"
                    style={{
                      fontFamily: fontStyle.family,
                      color: theme.accentColor,
                      fontSize: `clamp(1.25rem, ${2.2 * fontScale}vw, ${1.9 * fontScale}rem)`,
                    }}
                  >
                    بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                  </p>
                )}
                <p
                  dir="rtl"
                  className="flex flex-wrap justify-center items-center gap-x-2.5 gap-y-2.5 drop-shadow-sm"
                  style={{
                    color: theme.textColor,
                    fontFamily: fontStyle.family,
                    fontWeight: fontStyle.weight,
                    lineHeight: fontStyle.lineHeight,
                    fontSize: `clamp(1.85rem, ${3.8 * fontScale * fontStyle.sizeFactor}vw, ${3.45 * fontScale * fontStyle.sizeFactor}rem)`,
                  }}
                >
                  <span>
                    {stripLeadingBismillah(
                      currentVerse.arabic,
                      surahNumber,
                      currentVerse.numberInSurah
                    )}
                  </span>
                  <span
                    className="inline-block mx-1.5 text-[0.52em] font-mono-num px-2.5 py-0.5 rounded-full align-middle"
                    style={{
                      color: theme.accentColor,
                      border: `1.5px solid ${theme.borderColor}`,
                    }}
                  >
                    {currentVerse.numberInSurah}
                  </span>
                </p>

                {/* Translation displayed cleanly under the single active verse */}
                {(transMode === 'en' || transMode === 'both') && currentVerse.english && (
                  <p
                    className="mt-5 text-sm sm:text-base md:text-lg leading-relaxed max-w-3xl mx-auto"
                    style={{ color: theme.subTextColor }}
                  >
                    {currentVerse.english}
                  </p>
                )}
                {(transMode === 'ha' || transMode === 'both') && currentVerse.hausa && (
                  <p
                    className="mt-2 text-sm sm:text-base italic leading-relaxed max-w-3xl mx-auto"
                    style={{ color: theme.subTextColor, opacity: 0.92 }}
                  >
                    {currentVerse.hausa}
                  </p>
                )}
              </div>
            </div>
          ) : null}
        </div>

        {/* Minimal Full-Screen Transport Footer: Progress + Prev / Play / Next */}
        <footer className="relative z-10 px-4 sm:px-7 pb-5 pt-2 space-y-3">
          {camPipError && (
            <div className="text-[11px] px-3 py-1 rounded-lg bg-red-900/75 text-red-100 text-center">
              {camPipError}
            </div>
          )}

          <div
            className="max-w-2xl mx-auto w-full h-1.5 rounded-full overflow-hidden cursor-pointer"
            style={{
              backgroundColor: theme.isLight ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.18)',
            }}
            onClick={(e) => {
              if (!duration) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              seekToRatio(ratio);
            }}
          >
            <div
              className="h-full rounded-full transition-all duration-100"
              style={{ width: `${pct}%`, backgroundColor: theme.barColor }}
            />
          </div>

          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => jumpToVerse(activeIdx - 1)}
              disabled={activeIdx <= 0}
              aria-label="Previous verse"
              className="p-3 rounded-full disabled:opacity-35 cursor-pointer"
              style={{ backgroundColor: theme.badgeBg }}
            >
              <SkipBack className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause recitation' : 'Play continuous recitation'}
              className="w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition-transform hover:scale-105 active:scale-95 cursor-pointer"
              style={{
                backgroundColor: theme.accentColor,
                color: theme.isLight ? '#FFFFFF' : '#0A2418',
              }}
            >
              {buffering ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : playing ? (
                <Pause className="w-6 h-6" />
              ) : (
                <Play className="w-6 h-6 ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => jumpToVerse(activeIdx + 1)}
              disabled={activeIdx >= verses.length - 1}
              aria-label="Next verse"
              className="p-3 rounded-full disabled:opacity-35 cursor-pointer"
              style={{ backgroundColor: theme.badgeBg }}
            >
              <SkipForward className="w-5 h-5" />
            </button>
          </div>
        </footer>
      </div>

      {/* Top-Right Settings Drawer containing all Video Recitation Controls */}
      <ImmersiveSettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Video Recitation Settings"
        subtitle={`Surah ${surah.number}: ${surah.name} · ${reciter.name}`}
        variant="dark"
      >
        {/* Surah & Reciter Selectors */}
        <section className="space-y-3">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#FACC15]">
            Surah &amp; Reciter
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={availableSurahList.findIndex((s) => s.number === surahNumber) <= 0}
              onClick={() => {
                const idx = availableSurahList.findIndex((s) => s.number === surahNumber);
                if (idx > 0) handleSurahChange(availableSurahList[idx - 1].number);
              }}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-35 cursor-pointer shrink-0"
              title="Previous Surah"
              aria-label="Previous Surah"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <select
              value={surahNumber}
              onChange={(e) => handleSurahChange(Number(e.target.value))}
              aria-label="Select Surah"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#020B1A] border border-white/15 text-xs font-bold text-white cursor-pointer outline-none"
            >
              {availableSurahList.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.name} ({s.arabic})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={
                availableSurahList.findIndex((s) => s.number === surahNumber) >=
                availableSurahList.length - 1
              }
              onClick={() => {
                const idx = availableSurahList.findIndex((s) => s.number === surahNumber);
                if (idx >= 0 && idx + 1 < availableSurahList.length) {
                  handleSurahChange(availableSurahList[idx + 1].number);
                }
              }}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-35 cursor-pointer shrink-0"
              title="Next Surah"
              aria-label="Next Surah"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <select
            value={reciterId}
            onChange={(e) => {
              const nextId = e.target.value;
              const nextReciter = VERSE_RECITERS.find((r) => r.id === nextId) ?? VERSE_RECITERS[0];
              const keepPlaying = playingRef.current;
              gaplessEngineRef.current?.pause();
              deckARef.current?.pause();
              deckBRef.current?.pause();
              syncedAudioRef.current?.pause();
              deckSrcRef.current = ['', ''];
              syncedSrcRef.current = '';
              setReciterId(nextId);
              const targetSurah =
                nextReciter.availableSurahs &&
                nextReciter.availableSurahs.length > 0 &&
                !nextReciter.availableSurahs.includes(surahNumber)
                  ? nextReciter.availableSurahs[0]
                  : surahNumber;
              if (targetSurah !== surahNumber) {
                transitionToVerse(targetSurah, 0, 'next');
                showToast(`${nextReciter.name} includes ${nextReciter.availableSurahs?.length} verified Surahs — switched to Surah ${targetSurah}`);
              }
              if (nextReciter.surahAudioBase) {
                syncedSegmentsRef.current = nextReciter.mp3quranReadId
                  ? getCachedMp3QuranAyahTimings(nextReciter.mp3quranReadId, targetSurah) ?? []
                  : [];
                if (keepPlaying) {
                  setBuffering(true);
                  const tasks: Promise<unknown>[] = [loadSyncedSurahUrl(nextReciter, targetSurah)];
                  if (nextReciter.mp3quranReadId) {
                    tasks.push(fetchMp3QuranAyahTimings(nextReciter.mp3quranReadId, targetSurah));
                  }
                  void Promise.all(tasks)
                    .then(([elObj, segsObj]) => {
                      const el = elObj as HTMLAudioElement | null;
                      const segs = Array.isArray(segsObj) ? (segsObj as AyahTimingSegment[]) : [];
                      syncedSegmentsRef.current = segs;
                      const seg = segs[targetSurah === surahNumber ? activeIdxRef.current : 0];
                      if (el) {
                        el.currentTime = seg ? seg.start_time / 1000 : 0;
                        return el.play().then(() => setPlaying(true));
                      }
                    })
                    .catch(() => setPlaying(false))
                    .finally(() => setBuffering(false));
                }
                return;
              }
              gaplessEngineRef.current?.setFolder(nextReciter.folder);
              if (keepPlaying && currentVerse) {
                void gaplessEngineRef.current?.playVerse(
                  {
                    surah: surahNumber,
                    ayahIndex: activeIdx,
                    ayahNumber: currentVerse.numberInSurah,
                  },
                  0
                );
              }
            }}
            aria-label="Select Reciter"
            className="w-full px-3 py-2 rounded-xl bg-[#020B1A] border border-white/15 text-xs font-semibold text-white cursor-pointer outline-none"
          >
            {VERSE_RECITERS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </section>

        {/* Playback Controls: Repeat, Speed, Volume */}
        <section className="space-y-3">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#FACC15]">
            Playback &amp; Volume
          </div>

          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Repeat mode">
            <button
              type="button"
              onClick={() => {
                setRepeatMode('off');
                showToast('Repeat Off (stops at end of Surah)');
              }}
              aria-pressed={repeatMode === 'off'}
              className={`px-2 py-2 rounded-xl text-[11px] font-bold border cursor-pointer ${
                repeatMode === 'off'
                  ? 'bg-[#FACC15] text-[#051226] border-[#FACC15]'
                  : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
              }`}
            >
              Off
            </button>
            <button
              type="button"
              onClick={() => {
                setRepeatMode('all');
                showToast('Repeat All enabled (loops all verses & Surahs)');
              }}
              aria-pressed={repeatMode === 'all'}
              className={`px-2 py-2 rounded-xl text-[11px] font-bold border inline-flex items-center justify-center gap-1 cursor-pointer ${
                repeatMode === 'all'
                  ? 'bg-[#FACC15] text-[#051226] border-[#FACC15]'
                  : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" /> All
            </button>
            <button
              type="button"
              onClick={() => {
                setRepeatMode('one');
                showToast('Repeat One enabled (loops current verse)');
              }}
              aria-pressed={repeatMode === 'one'}
              className={`px-2 py-2 rounded-xl text-[11px] font-bold border inline-flex items-center justify-center gap-1 cursor-pointer ${
                repeatMode === 'one'
                  ? 'bg-[#FACC15] text-[#051226] border-[#FACC15]'
                  : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
              }`}
            >
              <Repeat1 className="w-3.5 h-3.5" /> One
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[0.75, 1, 1.25, 1.5].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className={`py-1.5 rounded-xl text-xs font-mono-num font-bold border cursor-pointer ${
                  speed === s
                    ? 'bg-[#0B5D3B] text-[#FACC15] border-[#22C55E]'
                    : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#020B1A] border border-white/15">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted || volume === 0 ? "Unmute Qur'an video" : "Mute Qur'an video"}
              className="p-1 rounded-lg cursor-pointer shrink-0 text-[#FACC15]"
            >
              {muted || volume === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : volume < 0.5 ? (
                <Volume1 className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => handleVolumeChange(Math.max(0, Number(((muted ? 0 : volume) - 0.1).toFixed(2))))}
              aria-label="Decrease video volume"
              className="p-1 rounded-lg cursor-pointer shrink-0"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={muted ? 0 : volume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              aria-label="Qur'an video volume"
              className="flex-1 min-w-[70px] cursor-pointer accent-[#22C55E]"
            />
            <button
              type="button"
              onClick={() => handleVolumeChange(Math.min(1, Number(((muted ? 0 : volume) + 0.1).toFixed(2))))}
              aria-label="Increase video volume"
              className="p-1 rounded-lg cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono-num font-bold w-9 text-right shrink-0">
              {Math.round((muted ? 0 : volume) * 100)}%
            </span>
          </div>
        </section>

        {/* Subtitles & Stage Tools */}
        <section className="space-y-3">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#FACC15]">
            Display &amp; Tools
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['both', 'AR + EN + HA'],
                ['en', 'AR + EN'],
                ['ha', 'AR + HA'],
                ['ar', 'Arabic Only'],
              ] as [TranslationDisplay, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTransMode(id)}
                className={`py-2 px-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  transMode === id
                    ? 'bg-[#0B5D3B] text-[#FACC15] border-[#22C55E]'
                    : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setFontScale((f) => (f >= 1.25 ? 0.85 : Number((f + 0.15).toFixed(2))))}
              className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Subtitles className="w-3.5 h-3.5 text-[#FACC15]" /> Size ({Math.round(fontScale * 100)}%)
            </button>
            <button
              type="button"
              onClick={toggleCamPip}
              className={`py-2 px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                camPipOn
                  ? 'bg-red-600 border-red-400 text-white'
                  : 'bg-white/10 hover:bg-white/15 border-white/10 text-white'
              }`}
            >
              {camPipOn ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
              {camPipOn ? 'Hide Camera' : 'Camera PiP'}
            </button>
            <button
              type="button"
              onClick={handleDownloadCard}
              className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#FACC15]" /> Verse Card
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              {isFullscreen ? 'Exit Full' : 'True Fullscreen'}
            </button>
          </div>
        </section>

        {/* Offline Video Qur'an */}
        <section className="space-y-2.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#FACC15] inline-flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5" /> Offline Video Qur&apos;an
          </div>
          <p className="text-[11px] text-slate-300">
            Surah {surah.name}:{' '}
            <span className="font-mono-num font-bold text-white">
              {Math.min(currentSurahCachedAyahs, surah.ayahs)}/{surah.ayahs}
            </span>{' '}
            verses saved · {offlineCompleteSurahCount} full Surahs offline
          </p>
          <div className="flex flex-col gap-2">
            {currentSurahOfflineComplete ? (
              <button
                type="button"
                onClick={() => void handleRemoveCurrentSurahOffline()}
                className="w-full px-3 py-2 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Saved Offline
                <Trash2 className="w-3 h-3 ml-1 opacity-75" />
              </button>
            ) : (
              <button
                type="button"
                disabled={Boolean(videoDlProgress)}
                onClick={() => void handleDownloadCurrentSurahOffline()}
                className="w-full px-3 py-2 rounded-xl bg-[#0B5D3B] hover:bg-[#0E7449] text-white text-xs font-bold disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CloudDownload className="w-3.5 h-3.5" /> Save Surah {surah.number} Offline
              </button>
            )}
            {!isSyncedSurahMode && (
              <button
                type="button"
                disabled={Boolean(videoDlProgress)}
                onClick={() => void handleDownloadShortSurahsVideo()}
                className="w-full px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CloudDownload className="w-3.5 h-3.5" /> Save Short Surahs (1, 78–114)
              </button>
            )}
          </div>
          {videoDlProgress && (
            <div className="p-2.5 rounded-xl bg-[#020B1A] border border-white/15 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold inline-flex items-center gap-1.5 truncate">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FACC15] shrink-0" />
                  Saving {videoDlProgress.label}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono-num font-bold">
                    {videoDlProgress.ayahDone}/{videoDlProgress.ayahTotal || '?'}
                  </span>
                  <button
                    type="button"
                    onClick={() => videoDlAbortRef.current?.abort()}
                    className="p-1 rounded hover:bg-white/10 cursor-pointer"
                    aria-label="Cancel offline video download"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#22C55E] transition-all duration-300"
                  style={{
                    width: `${
                      videoDlProgress.ayahTotal > 0
                        ? Math.min(100, Math.round((videoDlProgress.ayahDone / videoDlProgress.ayahTotal) * 100))
                        : 10
                    }%`,
                  }}
                />
              </div>
            </div>
          )}
        </section>

        {/* Font Style Design */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#FACC15] inline-flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5" /> Font Style
            </div>
            <span className="text-[11px] text-slate-300">{fontStyle.name}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {ARABIC_FONT_STYLES.map((fs) => {
              const active = fs.id === fontId;
              return (
                <button
                  key={fs.id}
                  type="button"
                  onClick={() => setFontId(fs.id)}
                  className={`p-2 rounded-xl border text-center transition-all cursor-pointer ${
                    active
                      ? 'border-[#FACC15] bg-[#0B5D3B]/60'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div
                    dir="rtl"
                    className="text-lg leading-relaxed"
                    style={{ fontFamily: fs.family, fontWeight: fs.weight }}
                  >
                    بِسْمِ اللَّهِ
                  </div>
                  <div className="text-[10px] font-bold truncate">{fs.name}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Video Themes */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#FACC15] inline-flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5" /> Video Theme
            </div>
            <span className="text-[11px] text-slate-300">{theme.name}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {VIDEO_THEMES.map((t) => {
              const active = t.id === themeId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setThemeId(t.id)}
                  className={`p-2 rounded-xl border text-left transition-all cursor-pointer space-y-1.5 ${
                    active
                      ? 'border-[#FACC15] bg-[#0B5D3B]/50'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div className="h-7 rounded-lg w-full shadow-inner" style={{ background: t.swatch }} />
                  <div className="text-[10px] font-bold truncate">{t.name}</div>
                </button>
              );
            })}
          </div>
        </section>
      </ImmersiveSettingsDrawer>
    </div>
  );
}
