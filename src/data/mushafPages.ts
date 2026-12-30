import { HAUSA_QURAN_PRINTED_PAGES, SURAHS, stripLeadingBismillah as stripBismillah } from './quranMeta';

export const TOTAL_MUSHAF_PAGES = 604;

export interface MushafAyah {
  number: number;
  numberInSurah: number;
  text: string;
  surahNumber: number;
  surahName: string;
  surahArabic: string;
  revelationType: 'Makki' | 'Madani';
  surahAyahCount: number;
  juz: number;
  hizbQuarter: number;
  page: number;
  sajda?: boolean;
}

export interface MushafPageData {
  pageNumber: number;
  juz: number;
  surahHeadersArabic: string[];
  ayahs: MushafAyah[];
}

export const JUZ_START_PAGES: Array<{ juz: number; page: number }> = [
  { juz: 1, page: 1 }, { juz: 2, page: 22 }, { juz: 3, page: 42 }, { juz: 4, page: 62 },
  { juz: 5, page: 82 }, { juz: 6, page: 102 }, { juz: 7, page: 121 }, { juz: 8, page: 142 },
  { juz: 9, page: 162 }, { juz: 10, page: 182 }, { juz: 11, page: 201 }, { juz: 12, page: 222 },
  { juz: 13, page: 242 }, { juz: 14, page: 262 }, { juz: 15, page: 282 }, { juz: 16, page: 302 },
  { juz: 17, page: 322 }, { juz: 18, page: 342 }, { juz: 19, page: 362 }, { juz: 20, page: 382 },
  { juz: 21, page: 402 }, { juz: 22, page: 422 }, { juz: 23, page: 442 }, { juz: 24, page: 462 },
  { juz: 25, page: 482 }, { juz: 26, page: 502 }, { juz: 27, page: 522 }, { juz: 28, page: 542 },
  { juz: 29, page: 562 }, { juz: 30, page: 582 },
];

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicIndicDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)] ?? d);
}

export function getJuzArabicLabel(juz: number): string {
  return `الجزء ${toArabicIndicDigits(juz)}`;
}

export function getSurahStartPage(surahNumber: number): number {
  return HAUSA_QURAN_PRINTED_PAGES[surahNumber] ?? 1;
}

export function getFirstSurahOnPage(pageNumber: number): number {
  let matched = 1;
  for (const s of SURAHS) {
    const start = HAUSA_QURAN_PRINTED_PAGES[s.number] ?? 1;
    if (start <= pageNumber) matched = s.number;
    else break;
  }
  return matched;
}

export function stripLeadingBismillah(text: string, surahNumber: number, ayahNumber: number): string {
  return stripBismillah(text, surahNumber, ayahNumber);
}

const pageCache = new Map<number, MushafPageData>();
const inflight = new Map<number, Promise<MushafPageData | null>>();

export function getCachedMushafPage(pageNumber: number): MushafPageData | null {
  return pageCache.get(pageNumber) ?? null;
}

export async function fetchMushafPage(
  pageNumber: number,
  options?: { signal?: AbortSignal; forceNetwork?: boolean }
): Promise<MushafPageData | null> {
  const clamped = Math.max(1, Math.min(TOTAL_MUSHAF_PAGES, Math.floor(pageNumber)));
  if (!options?.forceNetwork && pageCache.has(clamped)) return pageCache.get(clamped)!;
  if (!options?.forceNetwork && inflight.has(clamped)) return inflight.get(clamped)!;

  const task = (async () => {
    try {
      const resp = await fetch(`https://api.alquran.cloud/v1/page/${clamped}/quran-uthmani`, {
        signal: options?.signal,
      });
      if (!resp.ok) throw new Error('Unable to load page');
      const json = (await resp.json()) as {
        data?: {
          number?: number;
          ayahs?: Array<{
            number: number;
            numberInSurah: number;
            text: string;
            juz: number;
            hizbQuarter: number;
            page: number;
            sajda?: boolean | Record<string, unknown>;
            surah: {
              number: number;
              englishName: string;
              name: string;
              revelationType: string;
              numberOfAyahs: number;
            };
          }>;
        };
      };
      const rawAyahs = json?.data?.ayahs ?? [];
      if (rawAyahs.length === 0) return null;

      const ayahs: MushafAyah[] = rawAyahs.map((a) => ({
        number: a.number,
        numberInSurah: a.numberInSurah,
        text: stripBismillah(a.text, a.surah.number, a.numberInSurah),
        surahNumber: a.surah.number,
        surahName: a.surah.englishName,
        surahArabic: a.surah.name,
        revelationType: a.surah.revelationType.toLowerCase() === 'medinan' ? 'Madani' : 'Makki',
        surahAyahCount: a.surah.numberOfAyahs,
        juz: a.juz,
        hizbQuarter: a.hizbQuarter,
        page: a.page,
        sajda: Boolean(a.sajda),
      }));

      const surahHeadersArabic = Array.from(new Set(ayahs.map((a) => a.surahArabic)));

      const data: MushafPageData = {
        pageNumber: clamped,
        juz: ayahs[0]?.juz ?? 1,
        surahHeadersArabic,
        ayahs,
      };
      pageCache.set(clamped, data);
      return data;
    } catch {
      return null;
    } finally {
      inflight.delete(clamped);
    }
  })();

  inflight.set(clamped, task);
  return task;
}

export function prefetchAdjacentMushafPages(pageNumber: number): void {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { connection?: { saveData?: boolean } }) : undefined;
  if (nav?.connection?.saveData) return;
  if (nav && nav.onLine === false) return;
  const next = pageNumber + 1;
  if (next <= TOTAL_MUSHAF_PAGES && !pageCache.has(next)) {
    void fetchMushafPage(next);
  }
}
