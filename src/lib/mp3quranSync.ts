export interface AyahTimingSegment {
  ayah: number;
  start_time: number; // milliseconds
  end_time: number; // milliseconds
}

const TIMING_CACHE_PREFIX = 'uc_mp3quran_timing_v1_';
const memoryCache = new Map<string, AyahTimingSegment[]>();
const inFlight = new Map<string, Promise<AyahTimingSegment[]>>();

function readStoredTimings(key: string): AyahTimingSegment[] | null {
  try {
    const raw = localStorage.getItem(TIMING_CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed as AyahTimingSegment[];
  } catch {
    return null;
  }
}

function storeTimings(key: string, segments: AyahTimingSegment[]): void {
  try {
    localStorage.setItem(TIMING_CACHE_PREFIX + key, JSON.stringify(segments));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Fetches and permanently caches official MP3Quran ayah millisecond timings
 * for synced Surah-stream reciters (e.g. Ra'ad Al-Kurdi, readId = 221).
 */
export function fetchMp3QuranAyahTimings(
  readId: number,
  surahNumber: number,
  signal?: AbortSignal
): Promise<AyahTimingSegment[]> {
  const key = `${readId}_${surahNumber}`;
  const mem = memoryCache.get(key);
  if (mem && mem.length > 0) return Promise.resolve(mem);

  const stored = readStoredTimings(key);
  if (stored && stored.length > 0) {
    memoryCache.set(key, stored);
    return Promise.resolve(stored);
  }

  const existing = inFlight.get(key);
  if (existing) return existing;

  const task = (async (): Promise<AyahTimingSegment[]> => {
    try {
      const url = `https://www.mp3quran.net/api/v3/ayat_timing?surah=${surahNumber}&read=${readId}`;
      const res = await fetch(url, { signal });
      if (!res.ok) return [];
      const data = (await res.json()) as unknown;
      if (!Array.isArray(data)) return [];
      const cleaned: AyahTimingSegment[] = data
        .map((item: unknown) => {
          const obj = item as Record<string, unknown>;
          return {
            ayah: Number(obj.ayah),
            start_time: Number(obj.start_time),
            end_time: Number(obj.end_time),
          };
        })
        .filter(
          (seg) =>
            Number.isFinite(seg.ayah) &&
            seg.ayah >= 1 &&
            Number.isFinite(seg.start_time) &&
            Number.isFinite(seg.end_time) &&
            seg.end_time >= seg.start_time
        )
        .sort((a, b) => a.ayah - b.ayah);
      if (cleaned.length > 0) {
        memoryCache.set(key, cleaned);
        storeTimings(key, cleaned);
      }
      return cleaned;
    } catch {
      return [];
    } finally {
      inFlight.delete(key);
    }
  })();

  inFlight.set(key, task);
  return task;
}

export function getCachedMp3QuranAyahTimings(
  readId: number,
  surahNumber: number
): AyahTimingSegment[] | null {
  const key = `${readId}_${surahNumber}`;
  const mem = memoryCache.get(key);
  if (mem && mem.length > 0) return mem;
  const stored = readStoredTimings(key);
  if (stored && stored.length > 0) {
    memoryCache.set(key, stored);
    return stored;
  }
  return null;
}

/**
 * Returns the 0-based index of the ayah matching currentTimeMs, or -1 if empty.
 */
export function findSegmentIndexAtMs(
  segments: AyahTimingSegment[],
  currentTimeMs: number
): number {
  if (!segments.length) return -1;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (currentTimeMs >= seg.start_time && currentTimeMs < seg.end_time) {
      return i;
    }
  }
  // If between segments (brief pause), return the most recent started segment
  for (let i = segments.length - 1; i >= 0; i--) {
    if (currentTimeMs >= segments[i].start_time) return i;
  }
  return 0;
}
