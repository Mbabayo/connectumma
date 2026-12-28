import quranCoverHero from '../assets/images/quran_cover_hero_1798349151255.jpg';
import adhkarCover from '../assets/images/audio_cover_adhkar_1798349152186.jpg';
import historyCover from '../assets/images/audio_cover_history_1798349153236.jpg';
import lecturesCover from '../assets/images/audio_cover_lectures_1798349152563.jpg';
import mosqueBanner from '../assets/images/audio_mosque_night_banner_1798349151576.jpg';
import type { Reciter } from './reciters';
import { SURAHS } from './quranMeta';

export type AudioCategory =
  | "Qur'an Recitation"
  | 'Islamic Lectures'
  | 'Friday Khutbah'
  | 'Adhkar & Duas'
  | 'Nasheeds (Vocal)'
  | 'Tafsir Series'
  | 'Islamic History'
  | 'Ramadan Special'
  | 'Kids Stories';

export const AUDIO_CATEGORIES: AudioCategory[] = [
  "Qur'an Recitation",
  'Islamic Lectures',
  'Friday Khutbah',
  'Adhkar & Duas',
  'Nasheeds (Vocal)',
  'Tafsir Series',
  'Islamic History',
  'Ramadan Special',
  'Kids Stories',
];

export type AudioQuality = 'low' | 'standard' | 'high' | 'original';

export const AUDIO_QUALITY_OPTIONS: Array<{
  id: AudioQuality;
  label: string;
  hint: string;
}> = [
  { id: 'low', label: 'Data Saver', hint: 'Smaller bitrate for slow mobile networks' },
  { id: 'standard', label: 'Standard', hint: 'Balanced 128 kbps streaming quality' },
  { id: 'high', label: 'High', hint: 'Crisp studio audio (192 kbps where available)' },
  { id: 'original', label: 'Original', hint: 'Unmodified archive source URL' },
];

export const PLAYBACK_SPEEDS: number[] = [0.75, 1, 1.25, 1.5, 2];

export type SleepTimerMode = 'off' | 'countdown' | 'end_of_track' | 'end_of_surah' | 'end_of_playlist';

export const SLEEP_PRESETS: Array<{ minutes: number; label: string }> = [
  { minutes: 10, label: '10m' },
  { minutes: 15, label: '15m' },
  { minutes: 30, label: '30m' },
  { minutes: 45, label: '45m' },
  { minutes: 60, label: '1h' },
];

export const AUDIO_ARTWORK = {
  quranHero: quranCoverHero,
  adhkar: adhkarCover,
  history: historyCover,
  lectures: lecturesCover,
  mosqueBanner,
};

export interface AudioTrack {
  id: string;
  title: string;
  arabicTitle?: string;
  speaker: string;
  country: string;
  countryFlag?: string;
  category: AudioCategory;
  audioUrl: string;
  lowQualityUrl?: string;
  highQualityUrl?: string;
  coverUrl?: string;
  speakerPhotoUrl?: string;
  description?: string;
  durationSeconds?: number;
  allowDownload?: boolean;
  isCustom?: boolean;
  reciterId?: string;
  surahNumber?: number;
  sourceLabel?: string;
  featured?: boolean;
  verified?: boolean;
}

export interface AudioPlaylist {
  id: string;
  name: string;
  description?: string;
  tracks: AudioTrack[];
  createdAt?: string;
  updatedAt?: string;
  isStarter?: boolean;
}

export interface CustomReciterProfile {
  id: string;
  name: string;
  arabicName?: string;
  style?: string;
  country?: string;
  initials?: string;
  photoUrl?: string;
  baseUrl?: string;
  verified?: boolean;
}

export function getCategoryCoverUrl(category: AudioCategory): string {
  switch (category) {
    case "Qur'an Recitation":
    case 'Tafsir Series':
      return AUDIO_ARTWORK.quranHero;
    case 'Adhkar & Duas':
    case 'Nasheeds (Vocal)':
      return AUDIO_ARTWORK.adhkar;
    case 'Islamic History':
    case 'Kids Stories':
      return AUDIO_ARTWORK.history;
    case 'Friday Khutbah':
    case 'Ramadan Special':
    case 'Islamic Lectures':
    default:
      return AUDIO_ARTWORK.lectures;
  }
}

export function getCountryFlag(country?: string): string {
  if (!country) return '🌍';
  const c = country.toLowerCase();
  if (c.includes('nigeria')) return '🇳🇬';
  if (c.includes('saudi')) return '🇸🇦';
  if (c.includes('egypt')) return '🇪🇬';
  if (c.includes('kuwait')) return '🇰🇼';
  if (c.includes('sudan')) return '🇸🇩';
  if (c.includes('niger')) return '🇳🇪';
  if (c.includes('ghana')) return '🇬🇭';
  if (c.includes('morocco')) return '🇲🇦';
  if (c.includes('united states') || c.includes('usa')) return '🇺🇸';
  if (c.includes('united kingdom') || c.includes('uk')) return '🇬🇧';
  return '🌙';
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function getEveryAyahFolderForReciter(reciterId: string, quality: AudioQuality): string {
  switch (reciterId) {
    case 'sudais':
      return quality === 'low' ? 'Abdurrahmaan_As-Sudais_64kbps' : 'Abdurrahmaan_As-Sudais_192kbps';
    case 'shuraim':
      return quality === 'low' ? 'Saood_ash-Shuraym_64kbps' : 'Saood_ash-Shuraym_128kbps';
    case 'husary':
      return quality === 'low' ? 'Husary_64kbps' : 'Husary_128kbps';
    case 'abdulbasit':
      return quality === 'low' ? 'Abdul_Basit_Murattal_64kbps' : 'Abdul_Basit_Murattal_192kbps';
    case 'minshawi':
      return 'Minshawy_Murattal_128kbps';
    case 'muaiqly':
      return quality === 'low' ? 'Maher_AlMuaiqly_64kbps' : 'MaherAlMuaiqly128kbps';
    case 'ghamdi':
      return 'Ghamadi_40kbps';
    case 'dossari':
      return 'Yasser_Ad-Dussary_128kbps';
    case 'hudhaify':
      return quality === 'low' ? 'Hudhaify_64kbps' : 'Hudhaify_128kbps';
    case 'alafasy':
    default:
      return quality === 'low' ? 'Alafasy_64kbps' : 'Alafasy_128kbps';
  }
}

export function resolveTrackUrlForQuality(track: AudioTrack, quality: AudioQuality): string {
  if (quality === 'low' && track.lowQualityUrl) return track.lowQualityUrl;
  if (quality === 'high' && track.highQualityUrl) return track.highQualityUrl;
  return track.audioUrl;
}

export function buildSurahAudioTrack(reciter: Reciter, surahNumber: number): AudioTrack {
  const surah = SURAHS.find((s) => s.number === surahNumber) ?? SURAHS[0];
  const estSeconds = Math.max(45, surah.ayahs * 14);
  return {
    id: `surah_${reciter.id}_${surah.number}`,
    title: `Surah ${surah.name}`,
    arabicTitle: surah.arabic,
    speaker: reciter.name,
    country: reciter.country,
    category: "Qur'an Recitation",
    audioUrl: reciter.surahUrl(surah.number),
    coverUrl: AUDIO_ARTWORK.quranHero,
    speakerPhotoUrl: reciter.photoUrl,
    description: `${surah.english} (${surah.hausa}) — ${surah.ayahs} Ayahs · ${surah.type} · Juz ${surah.juz}`,
    durationSeconds: estSeconds,
    allowDownload: true,
    reciterId: reciter.id,
    surahNumber: surah.number,
    sourceLabel: reciter.sourceLabel,
    verified: true,
  };
}

export const CURATED_DISCOVERY_TRACKS: AudioTrack[] = [
  {
    id: 'disc_fatihah_alafasy',
    title: 'Surah Al-Fatihah — Opening Reflection',
    arabicTitle: 'سورة الفاتحة',
    speaker: 'Mishary Rashid Alafasy',
    country: 'Kuwait',
    category: "Qur'an Recitation",
    audioUrl: 'https://server8.mp3quran.net/afs/001.mp3',
    coverUrl: AUDIO_ARTWORK.quranHero,
    description: 'The Opening Chapter of the Noble Qur\'an in clear Murattal recitation.',
    durationSeconds: 58,
    allowDownload: true,
    reciterId: 'alafasy',
    surahNumber: 1,
    featured: true,
    verified: true,
  },
  {
    id: 'disc_kahf_sudais',
    title: 'Surah Al-Kahf (Friday Sunnah)',
    arabicTitle: 'سورة الكهف',
    speaker: 'Abdur-Rahman as-Sudais',
    country: 'Saudi Arabia',
    category: 'Friday Khutbah',
    audioUrl: 'https://server11.mp3quran.net/sds/018.mp3',
    coverUrl: AUDIO_ARTWORK.lectures,
    description: 'Recommended Friday recitation bringing light between two Fridays.',
    durationSeconds: 1860,
    allowDownload: true,
    reciterId: 'sudais',
    surahNumber: 18,
    featured: true,
    verified: true,
  },
  {
    id: 'disc_yasin_husary',
    title: 'Surah Ya-Sin — Classical Tajweed',
    arabicTitle: 'سورة يس',
    speaker: 'Mahmoud Khalil Al-Husary',
    country: 'Egypt',
    category: 'Tafsir Series',
    audioUrl: 'https://server13.mp3quran.net/husr/036.mp3',
    coverUrl: AUDIO_ARTWORK.quranHero,
    description: 'Measured classical recitation ideal for memorisation and careful listening.',
    durationSeconds: 1120,
    allowDownload: true,
    reciterId: 'husary',
    surahNumber: 36,
    verified: true,
  },
  {
    id: 'disc_rahman_muaiqly',
    title: 'Surah Ar-Rahman',
    arabicTitle: 'سورة الرحمن',
    speaker: 'Maher Al-Muaiqly',
    country: 'Saudi Arabia',
    category: 'Ramadan Special',
    audioUrl: 'https://server12.mp3quran.net/maher/055.mp3',
    coverUrl: AUDIO_ARTWORK.adhkar,
    description: 'Heart-moving recitation reminding believers of the countless favors of Allah.',
    durationSeconds: 760,
    allowDownload: true,
    reciterId: 'muaiqly',
    surahNumber: 55,
    verified: true,
  },
  {
    id: 'disc_mulk_dossari',
    title: 'Surah Al-Mulk (Nightly Protection)',
    arabicTitle: 'سورة الملك',
    speaker: 'Yasser Ad-Dossari',
    country: 'Saudi Arabia',
    category: 'Adhkar & Duas',
    audioUrl: 'https://server11.mp3quran.net/yasser/067.mp3',
    coverUrl: AUDIO_ARTWORK.adhkar,
    description: 'Recommended to recite each night before sleep.',
    durationSeconds: 510,
    allowDownload: true,
    reciterId: 'dossari',
    surahNumber: 67,
    featured: true,
    verified: true,
  },
  {
    id: 'disc_waqiah_ghamdi',
    title: 'Surah Al-Waqi\'ah',
    arabicTitle: 'سورة الواقعة',
    speaker: 'Saad Al-Ghamdi',
    country: 'Saudi Arabia',
    category: 'Islamic Lectures',
    audioUrl: 'https://server7.mp3quran.net/s_gmd/056.mp3',
    coverUrl: AUDIO_ARTWORK.history,
    description: 'Clear reflective recitation of Surah Al-Waqi\'ah.',
    durationSeconds: 690,
    allowDownload: true,
    reciterId: 'ghamdi',
    surahNumber: 56,
    verified: true,
  },
];

export const DEFAULT_STARTER_PLAYLISTS: AudioPlaylist[] = [
  {
    id: 'starter_friday_sunnah',
    name: 'Friday Sunnah Selection',
    description: 'Surah Al-Kahf, Ya-Sin & serene Haramain recitations for Yawm al-Jumu\'ah.',
    isStarter: true,
    tracks: CURATED_DISCOVERY_TRACKS.slice(0, 3),
  },
  {
    id: 'starter_nightly_calm',
    name: 'Nightly Calm & Sleep',
    description: 'Surah Al-Mulk, Ar-Rahman & Al-Waqi\'ah to end the day with remembrance.',
    isStarter: true,
    tracks: CURATED_DISCOVERY_TRACKS.slice(3, 6),
  },
];
