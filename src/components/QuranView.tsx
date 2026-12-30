import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Heart,
  Loader2,
  Mic,
  RefreshCw,
  Search,
  Settings,
  Share2,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  downloadAllSurahsOffline,
  fetchSurahWithTranslations,
  getCachedSurahCount,
  getHausaMushafPdfPage,
  getInstantSurahVerses,
  getOfflineSurahNumbers,
  HAUSA_QURAN_EXTERNAL_URL,
  HAUSA_QURAN_MUSHAF_META,
  HAUSA_QURAN_PDF_PATH,
  HAUSA_QURAN_PRINTED_PAGES,
  isSurahCached,
  QuranVerse,
  stripLeadingBismillah,
  SURAHS,
  TAFSIR_SOURCES,
} from '../data/quranMeta';
import { downloadShareableCard } from '../lib/pdfExport';
import { MushafBookView } from './MushafBookView';
import { ImmersiveSettingsDrawer } from './ImmersiveSettingsDrawer';

type TranslationMode = 'mushaf' | 'ar' | 'ar-en' | 'ar-ha' | 'all' | 'mushaf-pdf';

export function QuranView() {
  const {
    activeQuranSurah,
    setActiveQuranSurah,
    prefs,
    updatePrefs,
    bookmarks,
    addBookmark,
    removeBookmark,
    showToast,
    setRoute,
    goBack,
  } = useApp();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mushafControlsSlot, setMushafControlsSlot] = useState<HTMLDivElement | null>(null);
  const BackIcon = prefs.language === 'ar' ? ArrowRight : ArrowLeft;

  const [search, setSearch] = useState('');
  const [verseSearch, setVerseSearch] = useState('');
  const [verses, setVerses] = useState<QuranVerse[]>(() => getInstantSurahVerses(activeQuranSurah) ?? []);
  const [source, setSource] = useState<'cache' | 'live' | 'offline'>(() =>
    isSurahCached(activeQuranSurah) ? 'cache' : 'offline'
  );
  const [missingOffline, setMissingOffline] = useState(false);
  const [loading, setLoading] = useState(() => !(getInstantSurahVerses(activeQuranSurah)?.length));
  const [reloadTick, setReloadTick] = useState(0);
  const [mode, setMode] = useState<TranslationMode>('mushaf');
  const [showTafsirFor, setShowTafsirFor] = useState<number | null>(null);
  const [showSourcesModal, setShowSourcesModal] = useState(false);
  const [noteModal, setNoteModal] = useState<{ verse: QuranVerse; note: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [cachedSet, setCachedSet] = useState<Set<number>>(() => new Set());
  const [cachedCount, setCachedCount] = useState(() => getCachedSurahCount());
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<{ done: number; total: number; name: string } | null>(null);
  const [pdfPageOverride, setPdfPageOverride] = useState<number | null>(null);

  const ttsCacheRef = useRef<Map<string, string>>(new Map());
  const downloadAbortRef = useRef<AbortController | null>(null);
  const readerTopRef = useRef<HTMLDivElement | null>(null);

  const surah = useMemo(
    () => SURAHS.find((s) => s.number === activeQuranSurah) ?? SURAHS[0],
    [activeQuranSurah]
  );

  const activePdfPage = pdfPageOverride ?? getHausaMushafPdfPage(surah.number);
  const activePrintedPage = HAUSA_QURAN_PRINTED_PAGES[surah.number] ?? 1;

  const scrollReaderToTop = useCallback(() => {
    const reset = () => {
      if (readerTopRef.current) readerTopRef.current.scrollTop = 0;
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    reset();
    requestAnimationFrame(reset);
  }, []);

  const goToSurah = useCallback(
    (targetNumber: number) => {
      const clamped = Math.max(1, Math.min(SURAHS.length, targetNumber));
      setActiveQuranSurah(clamped);
      setVerseSearch('');
      setShowTafsirFor(null);
      scrollReaderToTop();
    },
    [scrollReaderToTop, setActiveQuranSurah]
  );

  useEffect(() => {
    setPdfPageOverride(null);
  }, [activeQuranSurah]);

  useEffect(() => {
    scrollReaderToTop();
  }, [activeQuranSurah, mode, activePdfPage, scrollReaderToTop]);

  useEffect(() => {
    let active = true;
    getOfflineSurahNumbers().then((nums) => {
      if (!active) return;
      setCachedSet(new Set(nums));
      setCachedCount(nums.length);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      downloadAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const instant = getInstantSurahVerses(activeQuranSurah);
    if (instant && instant.length > 0 && reloadTick === 0) {
      setVerses(instant);
      setMissingOffline(false);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setShowTafsirFor(null);
    fetchSurahWithTranslations(activeQuranSurah, {
      signal: controller.signal,
      forceNetwork: reloadTick > 0,
    })
      .then((res) => {
        if (!active) return;
        setVerses(res.verses);
        setSource(res.source);
        setMissingOffline(Boolean(res.missingOffline));
        setLoading(false);
        getOfflineSurahNumbers()
          .then((nums) => {
            if (!active) return;
            setCachedSet(new Set(nums));
            setCachedCount(nums.length);
          })
          .catch(() => null);
        updatePrefs({ lastSurah: activeQuranSurah });
      })
      .catch(() => {
        if (!active) return;
        setMissingOffline(verses.length === 0);
        setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQuranSurah, reloadTick]);

  const filteredSurahs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return SURAHS;
    return SURAHS.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.english.toLowerCase().includes(q) ||
        s.hausa.toLowerCase().includes(q) ||
        s.arabic.includes(q) ||
        String(s.number) === q
    );
  }, [search]);

  const filteredVerses = useMemo(() => {
    const q = verseSearch.trim().toLowerCase();
    if (!q) return verses;
    return verses.filter(
      (v) =>
        (v.arabic ?? '').includes(q) ||
        (v.english ?? '').toLowerCase().includes(q) ||
        (v.hausa ?? '').toLowerCase().includes(q) ||
        String(v.numberInSurah) === q
    );
  }, [verses, verseSearch]);

  const favSurahs = Array.isArray(prefs.favouriteSurahs) ? prefs.favouriteSurahs : [];
  const isFavSurah = favSurahs.includes(surah.number);
  const toggleFavSurah = () => {
    const next = isFavSurah
      ? favSurahs.filter((n) => n !== surah.number)
      : [...favSurahs, surah.number];
    updatePrefs({ favouriteSurahs: next });
    showToast(isFavSurah ? 'Removed from favourite Surahs' : 'Added to favourite Surahs');
  };

  const handleCopy = async (v: QuranVerse) => {
    const text = `${v.arabic}\n${v.english}\n${v.hausa}\n(${surah.name} ${surah.number}:${v.numberInSurah})`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(`${surah.number}:${v.numberInSurah}`);
      showToast('Verse copied');
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      showToast('Copy unavailable in this browser');
    }
  };

  const handleShareImage = async (v: QuranVerse) => {
    await downloadShareableCard({
      kicker: `Surah ${surah.name}`,
      arabic: v.arabic,
      translation: prefs.language === 'ha' ? v.hausa || v.english : v.english,
      reference: `Qur'an ${surah.number}:${v.numberInSurah}`,
    });
    showToast('Shareable verse image downloaded');
  };

  const handleDownloadAllOffline = async () => {
    if (downloadingAll) {
      downloadAbortRef.current?.abort();
      setDownloadingAll(false);
      showToast('Offline download paused');
      return;
    }
    const controller = new AbortController();
    downloadAbortRef.current = controller;
    setDownloadingAll(true);
    setDownloadProgress({ done: cachedCount, total: SURAHS.length, name: 'Starting...' });
    const summary = await downloadAllSurahsOffline((done, total, currentName) => {
      setDownloadProgress({ done, total, name: currentName });
    }, controller.signal);
    const nums = await getOfflineSurahNumbers();
    setCachedSet(new Set(nums));
    setCachedCount(nums.length);
    setDownloadingAll(false);
    downloadAbortRef.current = null;
    if (!controller.signal.aborted) {
      if (summary.failed === 0) {
        showToast(`All ${nums.length} Surahs saved for offline reading`);
      } else {
        showToast(`Saved ${summary.downloaded} new Surahs (${summary.failed} failed — check connection)`);
      }
    }
  };

  const playVersePronunciation = async (arabic: string) => {
    try {
      const cached = ttsCacheRef.current.get(arabic);
      if (cached) {
        const audio = new Audio(cached);
        await audio.play();
        return;
      }
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: arabic }),
      });
      if (!res.ok) throw new Error('Audio unavailable');
      const data = await res.json();
      if (data.audioBase64) {
        const src = `data:${data.mimeType};base64,${data.audioBase64}`;
        const cache = ttsCacheRef.current;
        if (cache.size >= 8) {
          const oldest = cache.keys().next().value;
          if (oldest !== undefined) cache.delete(oldest);
        }
        cache.set(arabic, src);
        const audio = new Audio(src);
        await audio.play();
      }
    } catch {
      showToast('Open Qur\'an Audio for full reciter playback');
    }
  };

  return (
    <div className="h-[100dvh] w-full flex flex-col uc-bg-canvas overflow-hidden">
      {/* Minimal Full-Screen Reading Top Bar: Back (left) + Surah title + Settings (right) */}
      <header className="shrink-0 h-13 px-3 sm:px-5 flex items-center justify-between gap-2 uc-surface border-b uc-border z-20">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={goBack}
            aria-label="Back"
            className="w-9 h-9 rounded-xl uc-surface-alt border uc-border inline-flex items-center justify-center shrink-0 hover:opacity-85 cursor-pointer"
            style={{ color: 'var(--uc-primary)' }}
          >
            <BackIcon className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold flex items-center gap-2 truncate">
              <span className="truncate">
                {surah.number}. {surah.name}
              </span>
              <span className="font-arabic text-lg uc-gold-text shrink-0">{surah.arabic}</span>
            </h1>
            <p className="text-[10.5px] uc-text-muted truncate">
              {surah.type} · Juz {surah.juz} · {surah.ayahs} vv
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label="Reading settings"
          className="px-3 py-2 rounded-xl bg-[#0B5D3B] hover:bg-[#084A2F] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 shadow-xs cursor-pointer transition-colors"
        >
          <Settings className="w-4 h-4 text-[#FACC15]" />
          <span className="hidden sm:inline">Settings</span>
        </button>
      </header>

      {/* Full-Screen Reading Canvas */}
      <div
        ref={readerTopRef}
        className="flex-1 min-h-0 overflow-y-auto px-2 sm:px-4 md:px-6 py-3 sm:py-4"
      >
        <div className="max-w-6xl mx-auto space-y-4 pb-8">
          {/* Authentic Hard-Copy Printed Mushaf Book Mode (Default) */}
          {mode === 'mushaf' ? (
            <MushafBookView
              activeSurahNumber={activeQuranSurah}
              onSurahChange={setActiveQuranSurah}
              fontSize={Math.max(18, Math.min(38, prefs.arabicFontSize))}
              onFontSizeChange={(next) => updatePrefs({ arabicFontSize: next })}
              onPlayPronunciation={playVersePronunciation}
              immersiveControls
              toolbarPortalTarget={mushafControlsSlot}
              onPageChange={scrollReaderToTop}
            />
          ) : mode === 'mushaf-pdf' ? (
          <section className="uc-surface rounded-2xl p-4 md:p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold uc-gold-text">
                  {HAUSA_QURAN_MUSHAF_META.publisher} · {HAUSA_QURAN_MUSHAF_META.editionYear}
                </div>
                <h2 className="text-base md:text-lg font-bold mt-0.5">
                  {HAUSA_QURAN_MUSHAF_META.titleHausa}
                </h2>
                <p className="text-xs uc-text-muted mt-1">
                  Translation: {HAUSA_QURAN_MUSHAF_META.translator} · Showing Surah {surah.name} (printed p. {activePrintedPage}, PDF p. {activePdfPage} of {HAUSA_QURAN_MUSHAF_META.totalPages})
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={`${HAUSA_QURAN_PDF_PATH}#page=${activePdfPage}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg uc-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" /> Open Full PDF
                </a>
                <a
                  href={HAUSA_QURAN_EXTERNAL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> hausaquran.net
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                onClick={() => setPdfPageOverride(null)}
                className="px-2.5 py-1 rounded-lg uc-surface-alt border uc-border cursor-pointer font-medium"
              >
                Surah {surah.name} (p.{activePrintedPage})
              </button>
              <button
                onClick={() => setPdfPageOverride(HAUSA_QURAN_MUSHAF_META.glossaryPdfPage)}
                className="px-2.5 py-1 rounded-lg uc-surface-alt border uc-border cursor-pointer font-medium"
              >
                Hausa Glossary (Kamus)
              </button>
              <button
                onClick={() => setPdfPageOverride(HAUSA_QURAN_MUSHAF_META.subjectIndexPdfPage)}
                className="px-2.5 py-1 rounded-lg uc-surface-alt border uc-border cursor-pointer font-medium"
              >
                Subject Index (Fihirisa)
              </button>
              <button
                onClick={() => setPdfPageOverride(HAUSA_QURAN_MUSHAF_META.surahIndexPdfPage)}
                className="px-2.5 py-1 rounded-lg uc-surface-alt border uc-border cursor-pointer font-medium"
              >
                Surah Index
              </button>
            </div>

            <div className="rounded-xl overflow-hidden border uc-border bg-neutral-100 dark:bg-neutral-900">
              <iframe
                key={activePdfPage}
                src={`${HAUSA_QURAN_PDF_PATH}#page=${activePdfPage}`}
                title={`${HAUSA_QURAN_MUSHAF_META.titleHausa} — Page ${activePdfPage}`}
                className="w-full h-[680px]"
              />
            </div>

            <p className="text-[11px] uc-text-muted leading-relaxed">
              {HAUSA_QURAN_MUSHAF_META.waqfNotice} ISBN: {HAUSA_QURAN_MUSHAF_META.isbn}. Reviewed by {HAUSA_QURAN_MUSHAF_META.reviewers}. If your mobile browser does not display embedded PDFs inline, use the "Open Full PDF" button above to read or download directly on your device.
            </p>

            <div className="pt-3 border-t uc-border flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={surah.number <= 1}
                onClick={() => goToSurah(surah.number - 1)}
                className="px-3.5 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Previous Surah
              </button>
              <span className="text-[11px] uc-text-muted font-mono-num">
                Surah {surah.number} / {SURAHS.length}
              </span>
              <button
                type="button"
                disabled={surah.number >= SURAHS.length}
                onClick={() => goToSurah(surah.number + 1)}
                className="px-3.5 py-2 rounded-xl bg-[#0B5D3B] hover:bg-[#084A2F] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                Next Surah
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>
        ) : (
        <>
        {/* Bismillah Banner (except Surah 9 At-Tawbah and Surah 1) */}
        {surah.number !== 9 && surah.number !== 1 && (
          <div className="uc-surface rounded-2xl py-5 text-center">
            <p className="font-arabic text-3xl" dir="rtl">
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
            </p>
          </div>
        )}

        {/* Verses */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="uc-surface rounded-2xl p-6 animate-pulse h-32" />
            ))}
          </div>
        ) : missingOffline && filteredVerses.length === 0 ? (
          <div className="uc-surface rounded-2xl p-8 text-center space-y-3">
            <WifiOff className="w-8 h-8 mx-auto text-amber-600" />
            <h3 className="text-base font-bold">Surah {surah.name} is not saved offline yet</h3>
            <p className="text-sm uc-text-muted max-w-md mx-auto">
              Connect to the internet once to load this Surah (or click "Save All 114 Offline" in the sidebar so every Surah stays available without data).
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                onClick={() => setReloadTick((n) => n + 1)}
                className="px-4 py-2 rounded-xl uc-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry Loading
              </button>
              <button
                onClick={() => setMode('mushaf-pdf')}
                className="px-4 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-semibold cursor-pointer"
              >
                Open Hausa Mushaf (PDF)
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredVerses.map((v) => {
              const bm = bookmarks.find(
                (b) => b.surahNumber === surah.number && b.ayahNumber === v.numberInSurah
              );
              const key = `${surah.number}:${v.numberInSurah}`;
              return (
                <article key={v.numberInSurah} className="uc-surface rounded-2xl p-5 md:p-6">
                  <div className="flex items-center justify-between text-xs uc-text-muted mb-4">
                    <span className="font-mono-num font-semibold" style={{ color: 'var(--uc-primary)' }}>
                      {surah.number}:{v.numberInSurah}
                      {v.juz ? ` · Juz ${v.juz}` : ''}
                      {v.page ? ` · Page ${v.page}` : ''}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => playVersePronunciation(v.arabic)}
                        className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                        title="Listen"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleCopy(v)}
                        className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                        title="Copy verse"
                      >
                        {copiedKey === key ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => handleShareImage(v)}
                        className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                        title="Share as image"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() =>
                          bm
                            ? removeBookmark(bm.id)
                            : setNoteModal({ verse: v, note: '' })
                        }
                        className={`p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer ${
                          bm ? 'text-amber-500' : ''
                        }`}
                        title={bm ? 'Remove bookmark' : 'Bookmark verse'}
                      >
                        <Bookmark className={`w-4 h-4 ${bm ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  </div>

                  <p
                    className="font-arabic text-right leading-[2.25] mb-4"
                    dir="rtl"
                    style={{ fontSize: `${prefs.arabicFontSize}px` }}
                  >
                    {stripLeadingBismillah(v.arabic, surah.number, v.numberInSurah)}{' '}
                    <span className="inline-block text-base mx-1 uc-gold-text font-mono-num">
                      ﴿{v.numberInSurah}﴾
                    </span>
                  </p>

                  {(mode === 'ar-en' || mode === 'all') && v.english && (
                    <div className="mb-3" style={{ fontSize: `${prefs.translationFontSize}px` }}>
                      <span className="text-[11px] font-semibold uc-text-muted mr-2">EN</span>
                      <span>{v.english}</span>
                    </div>
                  )}

                  {(mode === 'ar-ha' || mode === 'all') && v.hausa && (
                    <div className="mb-3" style={{ fontSize: `${prefs.translationFontSize}px` }}>
                      <span className="text-[11px] font-semibold uc-gold-text mr-2">HA</span>
                      <span>{v.hausa}</span>
                    </div>
                  )}

                  {bm?.note && (
                    <p className="text-xs uc-text-muted italic mt-2">Note: {bm.note}</p>
                  )}

                  <div className="mt-3 pt-3 border-t uc-border flex flex-wrap items-center justify-between gap-2">
                    <button
                      onClick={() =>
                        setShowTafsirFor(showTafsirFor === v.numberInSurah ? null : v.numberInSurah)
                      }
                      className="text-xs font-semibold hover:underline cursor-pointer"
                      style={{ color: 'var(--uc-primary)' }}
                    >
                      {showTafsirFor === v.numberInSurah ? 'Hide Tafsir' : 'View Tafsir (Arabic & Sources)'}
                    </button>
                    {source === 'live' && (
                      <span className="text-[11px] uc-text-muted inline-flex items-center gap-1">
                        <Download className="w-3 h-3" /> Cached for offline use
                      </span>
                    )}
                  </div>

                  {showTafsirFor === v.numberInSurah && (
                    <div className="mt-3 p-4 rounded-xl uc-surface-alt space-y-2">
                      <div className="text-xs font-semibold uc-gold-text">
                        Tafsir Al-Muyassar (Arabic)
                      </div>
                      {v.tafsirArabic ? (
                        <p className="font-arabic text-lg text-right leading-loose" dir="rtl">
                          {v.tafsirArabic}
                        </p>
                      ) : (
                        <p className="text-xs uc-text-muted">
                          Connect to the internet once to load Tafsir Al-Muyassar for this Surah and cache it offline.
                        </p>
                      )}
                      <p className="text-[11px] uc-text-muted pt-2 border-t uc-border">
                        Hausa translation: Sheikh Abubakar Mahmud Gumi (ha.gumi). Authorised full Tafsir audio/text slots for Sheikh Dr. Sani Umar Rijiyar Lemo are managed under Tafsir Sources.
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {/* Previous / Next Surah Navigation (jumps cleanly to the beginning of the Surah) */}
        <div className="uc-surface rounded-2xl p-3 sm:p-4 flex items-center justify-between gap-2 border uc-border">
          <button
            type="button"
            disabled={surah.number <= 1}
            onClick={() => goToSurah(surah.number - 1)}
            className="px-3.5 py-2.5 rounded-xl uc-surface-alt border uc-border text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40 hover:opacity-90 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="sm:hidden">Previous</span>
            <span className="hidden sm:inline">
              {surah.number > 1 ? `Previous: ${SURAHS[surah.number - 2].name}` : 'Previous Surah'}
            </span>
          </button>

          <span className="text-[11px] uc-text-muted font-mono-num shrink-0">
            Surah {surah.number} of {SURAHS.length}
          </span>

          <button
            type="button"
            disabled={surah.number >= SURAHS.length}
            onClick={() => goToSurah(surah.number + 1)}
            className="px-3.5 py-2.5 rounded-xl bg-[#0B5D3B] hover:bg-[#084A2F] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer whitespace-nowrap transition-colors"
          >
            <span className="sm:hidden">Next</span>
            <span className="hidden sm:inline">
              {surah.number < SURAHS.length ? `Next: ${SURAHS[surah.number].name}` : 'Next Surah'}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
        </>
        )}
        </div>
      </div>

      {/* Top-Right Settings Drawer containing all Reading, Mushaf, Font, Action, and Surah Controls */}
      <ImmersiveSettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Qur'an Reading Settings"
        subtitle={`Surah ${surah.number}: ${surah.name} · ${cachedCount}/114 offline`}
        variant="light"
      >
        {/* Display Mode */}
        <section className="space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider uc-text-muted">
            Display Mode
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['mushaf', 'Mushaf'],
                ['ar', 'Arabic'],
                ['ar-en', 'Ar + En'],
                ['ar-ha', 'Ar + Ha'],
                ['all', 'All 3'],
                ['mushaf-pdf', 'Hausa PDF'],
              ] as [TranslationMode, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`px-2.5 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
                  mode === id
                    ? 'bg-[#0B5D3B] text-white border-[#0B5D3B]'
                    : 'uc-surface-alt uc-border hover:opacity-85'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="text-[11px] uc-text-muted">
            Source: {source === 'live' ? 'Live Al-Quran Cloud (saved offline)' : source === 'cache' ? 'Offline Cache' : 'Bundled Starter'}
          </div>
        </section>

        {/* Mushaf-specific controls portaled cleanly from MushafBookView */}
        {mode === 'mushaf' && (
          <section className="space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider uc-text-muted">
              Mushaf Page &amp; Paper Controls
            </div>
            <div ref={setMushafControlsSlot} />
          </section>
        )}

        {/* Arabic Font Size & Verse Search (for verse list modes) */}
        {mode !== 'mushaf' && mode !== 'mushaf-pdf' && (
          <section className="space-y-3">
            <div className="text-[11px] font-extrabold uppercase tracking-wider uc-text-muted">
              Text &amp; Search
            </div>
            <div className="flex items-center justify-between gap-2 p-3 rounded-xl uc-surface-alt border uc-border text-xs">
              <span className="font-semibold">Arabic Font Size</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updatePrefs({ arabicFontSize: Math.max(20, prefs.arabicFontSize - 2) })}
                  className="w-8 h-8 rounded-lg uc-surface border uc-border font-bold cursor-pointer"
                  aria-label="Decrease Arabic font size"
                >
                  −
                </button>
                <span className="font-mono-num w-7 text-center font-bold">{prefs.arabicFontSize}</span>
                <button
                  type="button"
                  onClick={() => updatePrefs({ arabicFontSize: Math.min(48, prefs.arabicFontSize + 2) })}
                  className="w-8 h-8 rounded-lg uc-surface border uc-border font-bold cursor-pointer"
                  aria-label="Increase Arabic font size"
                >
                  +
                </button>
              </div>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 uc-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={verseSearch}
                onChange={(e) => setVerseSearch(e.target.value)}
                placeholder="Search verses in this Surah..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border focus:outline-none"
              />
            </div>
          </section>
        )}

        {/* Surah Quick Actions */}
        <section className="space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider uc-text-muted">
            Surah Actions
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={toggleFavSurah}
              className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border cursor-pointer transition-colors ${
                isFavSurah ? 'bg-amber-400 text-emerald-950 border-amber-400' : 'uc-surface-alt uc-border hover:opacity-85'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isFavSurah ? 'fill-current' : ''}`} />
              {isFavSurah ? 'Saved' : 'Favourite'}
            </button>
            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                setRoute('recitation');
              }}
              className="px-3 py-2 rounded-xl text-xs font-bold uc-surface-alt border uc-border inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-85"
            >
              <Mic className="w-3.5 h-3.5" /> Practice
            </button>
            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                setRoute('hifz');
              }}
              className="px-3 py-2 rounded-xl text-xs font-bold uc-surface-alt border uc-border inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-85"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Track Hifz
            </button>
            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                setShowSourcesModal(true);
              }}
              className="px-3 py-2 rounded-xl text-xs font-bold uc-surface-alt border uc-border inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-85"
            >
              <BookOpen className="w-3.5 h-3.5" /> Tafsir Sources
            </button>
          </div>
        </section>

        {/* 114 Surahs Selector & Offline Download */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-extrabold uppercase tracking-wider uc-text-muted">
              114 Surahs
            </div>
            <span className="text-[11px] uc-text-muted font-mono-num">{cachedCount}/114 offline</span>
          </div>

          <button
            type="button"
            onClick={handleDownloadAllOffline}
            className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
          >
            {downloadingAll ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Stop ({downloadProgress?.done ?? cachedCount}/{downloadProgress?.total ?? 114})
              </>
            ) : cachedCount >= 114 ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                All 114 Surahs Saved Offline
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                Save All 114 Offline
              </>
            )}
          </button>

          {downloadingAll && downloadProgress && (
            <div className="space-y-1">
              <div className="h-1.5 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#0B5D3B] transition-all"
                  style={{ width: `${Math.round((downloadProgress.done / downloadProgress.total) * 100)}%` }}
                />
              </div>
              <div className="text-[11px] uc-text-muted truncate">
                Caching {downloadProgress.name}...
              </div>
            </div>
          )}

          <div className="relative">
            <Search className="w-4 h-4 uc-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Surah, name, Juz..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>

          <div className="max-h-72 overflow-y-auto divide-y uc-border rounded-xl border uc-border pr-1">
            {filteredSurahs.map((s) => {
              const active = s.number === activeQuranSurah;
              const cached = cachedSet.has(s.number);
              return (
                <button
                  key={s.number}
                  type="button"
                  onClick={() => {
                    goToSurah(s.number);
                    setSettingsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 py-2.5 px-2.5 text-left transition-colors cursor-pointer ${
                    active ? 'bg-[#0B5D3B] text-white' : 'hover:opacity-85'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`font-mono-num text-[11px] w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${active ? 'bg-white/20 text-amber-200' : 'uc-surface-alt'}`}>
                      {s.number}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{s.name}</div>
                      <div className={`text-[10.5px] truncate ${active ? 'text-emerald-100' : 'uc-text-muted'}`}>
                        {prefs.language === 'ha' ? s.hausa : s.english} · {s.ayahs} vv{cached ? ' · Offline' : ''}
                      </div>
                    </div>
                  </div>
                  <span className="font-arabic text-base shrink-0">{s.arabic}</span>
                </button>
              );
            })}
          </div>
        </section>
      </ImmersiveSettingsDrawer>

      {/* Tafsir Attribution Modal */}
      {showSourcesModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="uc-surface rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Verified Tafsir Sources</h3>
              <button onClick={() => setShowSourcesModal(false)} className="p-1.5 rounded-lg uc-surface-alt cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs uc-text-muted">
              UMMAH CONNECT never fabricates commentary attributed to Islamic scholars. Only verified and authorised materials are displayed.
            </p>
            <div className="space-y-3">
              {TAFSIR_SOURCES.map((src) => (
                <div key={src.scholar} className="p-3.5 rounded-xl uc-surface-alt">
                  <div className="font-semibold text-sm">{src.scholar}</div>
                  <div className="text-xs uc-gold-text mt-0.5">{src.language} · {src.status}</div>
                  <p className="text-xs uc-text-muted mt-1">{src.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bookmark Note Modal */}
      {noteModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="uc-surface rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold">Bookmark {surah.name} {surah.number}:{noteModal.verse.numberInSurah}</h3>
            <textarea
              value={noteModal.note}
              onChange={(e) => setNoteModal({ ...noteModal, note: e.target.value })}
              rows={3}
              placeholder="Optional personal reflection or study note..."
              className="w-full p-3 text-sm rounded-xl uc-surface-alt border uc-border focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setNoteModal(null)} className="px-4 py-2 text-sm rounded-xl uc-surface-alt cursor-pointer">
                Cancel
              </button>
              <button
                onClick={async () => {
                  await addBookmark({
                    surahNumber: surah.number,
                    ayahNumber: noteModal.verse.numberInSurah,
                    surahName: surah.name,
                    arabicText: noteModal.verse.arabic,
                    englishText: noteModal.verse.english,
                    hausaText: noteModal.verse.hausa,
                    note: noteModal.note,
                  });
                  setNoteModal(null);
                }}
                className="px-4 py-2 text-sm font-semibold rounded-xl uc-btn-primary cursor-pointer"
              >
                Save Bookmark
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
