import { getStoredSurah, putStoredSurah, listStoredSurahNumbers } from '../lib/offlineStore';

export interface SurahMeta {
  number: number;
  name: string;
  arabic: string;
  english: string;
  hausa: string;
  ayahs: number;
  type: 'Makki' | 'Madani';
  juz: number;
}

export interface QuranVerse {
  numberInSurah: number;
  arabic: string;
  english: string;
  hausa: string;
  tafsir?: string;
  tafsirArabic?: string;
  juz?: number;
  page?: number;
}

export const HAUSA_QURAN_PDF_PATH =
  './assets/aistudio/ha_translation_of_the_Meaning_of_the_Holy_Quran_in_Hausa_3d77393f.pdf';

export const HAUSA_QURAN_EXTERNAL_URL =
  'https://qurancomplex.gov.sa/';

export const HAUSA_QURAN_MUSHAF_META = {
  titleArabic: 'القرآن الكريم وترجمة معانيه إلى اللغة الهوسية',
  titleHausa: 'Al-Ƙur\'ani Mai Girma da Fassarar Ma\'anoninsa zuwa Harshen Hausa',
  translator: 'Sheikh Abubakar Mahmud Gumi',
  publisher: 'King Fahd Glorious Qur\'an Printing Complex, Madinah',
  editionYear: '1406 AH',
  totalPages: 604,
  glossaryPdfPage: 605,
  subjectIndexPdfPage: 615,
  surahIndexPdfPage: 635,
  isbn: '978-9960-847-01-6',
  reviewers: 'King Fahd Complex Scientific Committee',
  waqfNotice: 'Distributed as Waqf (charity) — free for study, recitation, and reflection.',
};

// Approximate printed Mushaf start page for every Surah (1..114)
export const HAUSA_QURAN_PRINTED_PAGES: Record<number, number> = {
  1: 1, 2: 2, 3: 50, 4: 77, 5: 106, 6: 128, 7: 151, 8: 177, 9: 187, 10: 208,
  11: 221, 12: 235, 13: 249, 14: 255, 15: 262, 16: 267, 17: 282, 18: 293, 19: 305, 20: 312,
  21: 322, 22: 332, 23: 342, 24: 350, 25: 359, 26: 367, 27: 377, 28: 385, 29: 396, 30: 404,
  31: 411, 32: 415, 33: 418, 34: 428, 35: 434, 36: 440, 37: 446, 38: 453, 39: 458, 40: 467,
  41: 477, 42: 483, 43: 489, 44: 496, 45: 499, 46: 502, 47: 507, 48: 511, 49: 515, 50: 518,
  51: 520, 52: 523, 53: 526, 54: 528, 55: 531, 56: 534, 57: 537, 58: 542, 59: 545, 60: 549,
  61: 551, 62: 553, 63: 554, 64: 556, 65: 558, 66: 560, 67: 562, 68: 564, 69: 566, 70: 568,
  71: 570, 72: 572, 73: 574, 74: 575, 75: 577, 76: 578, 77: 580, 78: 582, 79: 583, 80: 585,
  81: 586, 82: 587, 83: 587, 84: 589, 85: 590, 86: 591, 87: 591, 88: 592, 89: 593, 90: 594,
  91: 595, 92: 595, 93: 596, 94: 596, 95: 597, 96: 597, 97: 598, 98: 598, 99: 599, 100: 599,
  101: 600, 102: 600, 103: 601, 104: 601, 105: 601, 106: 602, 107: 602, 108: 602, 109: 603, 110: 603,
  111: 603, 112: 604, 113: 604, 114: 604,
};

export function getHausaMushafPdfPage(surahNumber: number): number {
  return HAUSA_QURAN_PRINTED_PAGES[surahNumber] ?? 1;
}

export const TAFSIR_SOURCES = [
  {
    scholar: 'Uthmani Arabic Text (Al-Quran Cloud)',
    language: 'Arabic',
    status: 'Verified API',
    description: 'Standard Uthmani script served live from api.alquran.cloud and cached locally for offline reading.',
  },
  {
    scholar: 'Saheeh International',
    language: 'English',
    status: 'Verified Translation',
    description: 'Clear contemporary English rendering widely used in study circles and Islamic universities.',
  },
  {
    scholar: 'Sheikh Abubakar Mahmud Gumi',
    language: 'Hausa',
    status: 'Bundled Mushaf + API',
    description: 'Renowned Hausa translation of the meanings of the Noble Qur\'an (King Fahd Complex edition).',
  },
  {
    scholar: 'Tafsir Ibn Kathir & Al-Sa\'di (Reference)',
    language: 'Arabic / English',
    status: 'Study Guidance',
    description: 'Contextual reflections summarized in study views; always consult qualified scholars for detailed rulings.',
  },
];

export const SURAHS: SurahMeta[] = [
  { number: 1, name: 'Al-Fatihah', arabic: 'الفاتحة', english: 'The Opening', hausa: 'Fatihatul Kitab', ayahs: 7, type: 'Makki', juz: 1 },
  { number: 2, name: 'Al-Baqarah', arabic: 'البقرة', english: 'The Cow', hausa: 'Saniya', ayahs: 286, type: 'Madani', juz: 1 },
  { number: 3, name: 'Aal-E-Imran', arabic: 'آل عمران', english: 'Family of Imran', hausa: 'Iyalan Imran', ayahs: 200, type: 'Madani', juz: 3 },
  { number: 4, name: 'An-Nisa', arabic: 'النساء', english: 'The Women', hausa: 'Mata', ayahs: 176, type: 'Madani', juz: 4 },
  { number: 5, name: 'Al-Ma\'idah', arabic: 'المائدة', english: 'The Table Spread', hausa: 'Teburi', ayahs: 120, type: 'Madani', juz: 6 },
  { number: 6, name: 'Al-An\'am', arabic: 'الأنعام', english: 'The Cattle', hausa: 'Dabbobi', ayahs: 165, type: 'Makki', juz: 7 },
  { number: 7, name: 'Al-A\'raf', arabic: 'الأعراف', english: 'The Heights', hausa: 'Tsaunuka', ayahs: 206, type: 'Makki', juz: 8 },
  { number: 8, name: 'Al-Anfal', arabic: 'الأنفال', english: 'The Spoils of War', hausa: 'Ganimomi', ayahs: 75, type: 'Madani', juz: 9 },
  { number: 9, name: 'At-Tawbah', arabic: 'التوبة', english: 'The Repentance', hausa: 'Tuba', ayahs: 129, type: 'Madani', juz: 10 },
  { number: 10, name: 'Yunus', arabic: 'يونس', english: 'Jonah', hausa: 'Yunus', ayahs: 109, type: 'Makki', juz: 11 },
  { number: 11, name: 'Hud', arabic: 'هود', english: 'Hud', hausa: 'Hud', ayahs: 123, type: 'Makki', juz: 11 },
  { number: 12, name: 'Yusuf', arabic: 'يوسف', english: 'Joseph', hausa: 'Yusuf', ayahs: 111, type: 'Makki', juz: 12 },
  { number: 13, name: 'Ar-Ra\'d', arabic: 'الرعد', english: 'The Thunder', hausa: 'Tsawa', ayahs: 43, type: 'Madani', juz: 13 },
  { number: 14, name: 'Ibrahim', arabic: 'إبراهيم', english: 'Abraham', hausa: 'Ibrahim', ayahs: 52, type: 'Makki', juz: 13 },
  { number: 15, name: 'Al-Hijr', arabic: 'الحجر', english: 'The Rocky Tract', hausa: 'Hijr', ayahs: 99, type: 'Makki', juz: 14 },
  { number: 16, name: 'An-Nahl', arabic: 'النحل', english: 'The Bee', hausa: 'Kudan Zuma', ayahs: 128, type: 'Makki', juz: 14 },
  { number: 17, name: 'Al-Isra', arabic: 'الإسراء', english: 'The Night Journey', hausa: 'Tafiyar Dare', ayahs: 111, type: 'Makki', juz: 15 },
  { number: 18, name: 'Al-Kahf', arabic: 'الكهف', english: 'The Cave', hausa: 'Kogon Dutse', ayahs: 110, type: 'Makki', juz: 15 },
  { number: 19, name: 'Maryam', arabic: 'مريم', english: 'Mary', hausa: 'Maryam', ayahs: 98, type: 'Makki', juz: 16 },
  { number: 20, name: 'Ta-Ha', arabic: 'طه', english: 'Ta-Ha', hausa: 'Ta-Ha', ayahs: 135, type: 'Makki', juz: 16 },
  { number: 21, name: 'Al-Anbiya', arabic: 'الأنبياء', english: 'The Prophets', hausa: 'Annabawa', ayahs: 112, type: 'Makki', juz: 17 },
  { number: 22, name: 'Al-Hajj', arabic: 'الحج', english: 'The Pilgrimage', hausa: 'Hajji', ayahs: 78, type: 'Madani', juz: 17 },
  { number: 23, name: 'Al-Mu\'minun', arabic: 'المؤمنون', english: 'The Believers', hausa: 'Muminai', ayahs: 118, type: 'Makki', juz: 18 },
  { number: 24, name: 'An-Nur', arabic: 'النور', english: 'The Light', hausa: 'Haske', ayahs: 64, type: 'Madani', juz: 18 },
  { number: 25, name: 'Al-Furqan', arabic: 'الفرقان', english: 'The Criterion', hausa: 'Mararraba', ayahs: 77, type: 'Makki', juz: 18 },
  { number: 26, name: 'Ash-Shu\'ara', arabic: 'الشعراء', english: 'The Poets', hausa: 'Mawaka', ayahs: 227, type: 'Makki', juz: 19 },
  { number: 27, name: 'An-Naml', arabic: 'النمل', english: 'The Ant', hausa: 'Tururuwa', ayahs: 93, type: 'Makki', juz: 19 },
  { number: 28, name: 'Al-Qasas', arabic: 'القصص', english: 'The Stories', hausa: 'Labarai', ayahs: 88, type: 'Makki', juz: 20 },
  { number: 29, name: 'Al-Ankabut', arabic: 'العنكبوت', english: 'The Spider', hausa: 'Gizo-gizo', ayahs: 69, type: 'Makki', juz: 20 },
  { number: 30, name: 'Ar-Rum', arabic: 'الروم', english: 'The Romans', hausa: 'Rumawa', ayahs: 60, type: 'Makki', juz: 21 },
  { number: 31, name: 'Luqman', arabic: 'لقمان', english: 'Luqman', hausa: 'Luqman', ayahs: 34, type: 'Makki', juz: 21 },
  { number: 32, name: 'As-Sajdah', arabic: 'السجدة', english: 'The Prostration', hausa: 'Sujada', ayahs: 30, type: 'Makki', juz: 21 },
  { number: 33, name: 'Al-Ahzab', arabic: 'الأحزاب', english: 'The Combined Forces', hausa: 'Rundunoni', ayahs: 73, type: 'Madani', juz: 21 },
  { number: 34, name: 'Saba', arabic: 'سبأ', english: 'Sheba', hausa: 'Saba', ayahs: 54, type: 'Makki', juz: 22 },
  { number: 35, name: 'Fatir', arabic: 'فاطر', english: 'Originator', hausa: 'Mahalicci', ayahs: 45, type: 'Makki', juz: 22 },
  { number: 36, name: 'Ya-Sin', arabic: 'يس', english: 'Ya-Sin', hausa: 'Ya-Sin', ayahs: 83, type: 'Makki', juz: 22 },
  { number: 37, name: 'As-Saffat', arabic: 'الصافات', english: 'Those Ranged in Ranks', hausa: 'Masu Jerawa', ayahs: 182, type: 'Makki', juz: 23 },
  { number: 38, name: 'Sad', arabic: 'ص', english: 'Sad', hausa: 'Sad', ayahs: 88, type: 'Makki', juz: 23 },
  { number: 39, name: 'Az-Zumar', arabic: 'الزمر', english: 'The Troops', hausa: 'Kungiyoyi', ayahs: 75, type: 'Makki', juz: 23 },
  { number: 40, name: 'Ghafir', arabic: 'غافر', english: 'The Forgiver', hausa: 'Mai Gafara', ayahs: 85, type: 'Makki', juz: 24 },
  { number: 41, name: 'Fussilat', arabic: 'فصلت', english: 'Explained in Detail', hausa: 'An Bayyana', ayahs: 54, type: 'Makki', juz: 24 },
  { number: 42, name: 'Ash-Shura', arabic: 'الشورى', english: 'The Consultation', hausa: 'Shawara', ayahs: 53, type: 'Makki', juz: 25 },
  { number: 43, name: 'Az-Zukhruf', arabic: 'الزخرف', english: 'The Ornaments of Gold', hausa: 'Adon Zinariya', ayahs: 89, type: 'Makki', juz: 25 },
  { number: 44, name: 'Ad-Dukhan', arabic: 'الدخان', english: 'The Smoke', hausa: 'Hayaki', ayahs: 59, type: 'Makki', juz: 25 },
  { number: 45, name: 'Al-Jathiyah', arabic: 'الجاثية', english: 'The Crouching', hausa: 'Mai Durkusawa', ayahs: 37, type: 'Makki', juz: 25 },
  { number: 46, name: 'Al-Ahqaf', arabic: 'الأحقاف', english: 'The Wind-Curved Sandhills', hausa: 'Tuddan Yashi', ayahs: 35, type: 'Makki', juz: 26 },
  { number: 47, name: 'Muhammad', arabic: 'محمد', english: 'Muhammad', hausa: 'Muhammad', ayahs: 38, type: 'Madani', juz: 26 },
  { number: 48, name: 'Al-Fath', arabic: 'الفتح', english: 'The Victory', hausa: 'Nasara', ayahs: 29, type: 'Madani', juz: 26 },
  { number: 49, name: 'Al-Hujurat', arabic: 'الحجرات', english: 'The Rooms', hausa: 'Dakuna', ayahs: 18, type: 'Madani', juz: 26 },
  { number: 50, name: 'Qaf', arabic: 'ق', english: 'Qaf', hausa: 'Qaf', ayahs: 45, type: 'Makki', juz: 26 },
  { number: 51, name: 'Adh-Dhariyat', arabic: 'الذاريات', english: 'The Winnowing Winds', hausa: 'Iskoki', ayahs: 60, type: 'Makki', juz: 26 },
  { number: 52, name: 'At-Tur', arabic: 'الطور', english: 'The Mount', hausa: 'Dutsen Tur', ayahs: 49, type: 'Makki', juz: 27 },
  { number: 53, name: 'An-Najm', arabic: 'النجم', english: 'The Star', hausa: 'Tauraro', ayahs: 62, type: 'Makki', juz: 27 },
  { number: 54, name: 'Al-Qamar', arabic: 'القمر', english: 'The Moon', hausa: 'Wata', ayahs: 55, type: 'Makki', juz: 27 },
  { number: 55, name: 'Ar-Rahman', arabic: 'الرحمن', english: 'The Beneficent', hausa: 'Mai Rahama', ayahs: 78, type: 'Madani', juz: 27 },
  { number: 56, name: 'Al-Waqi\'ah', arabic: 'الواقعة', english: 'The Inevitable', hausa: 'Al-Waki\'a', ayahs: 96, type: 'Makki', juz: 27 },
  { number: 57, name: 'Al-Hadid', arabic: 'الحديد', english: 'The Iron', hausa: 'Karfe', ayahs: 29, type: 'Madani', juz: 27 },
  { number: 58, name: 'Al-Mujadila', arabic: 'المجادلة', english: 'The Pleading Woman', hausa: 'Mai Muhawara', ayahs: 22, type: 'Madani', juz: 28 },
  { number: 59, name: 'Al-Hashr', arabic: 'الحشر', english: 'The Exile', hausa: 'Tattarawa', ayahs: 24, type: 'Madani', juz: 28 },
  { number: 60, name: 'Al-Mumtahanah', arabic: 'الممتحنة', english: 'She That Is Examined', hausa: 'Wadda Aka Jarraba', ayahs: 13, type: 'Madani', juz: 28 },
  { number: 61, name: 'As-Saff', arabic: 'الصف', english: 'The Ranks', hausa: 'Sahu', ayahs: 14, type: 'Madani', juz: 28 },
  { number: 62, name: 'Al-Jumu\'ah', arabic: 'الجمعة', english: 'The Congregation', hausa: 'Juma\'a', ayahs: 11, type: 'Madani', juz: 28 },
  { number: 63, name: 'Al-Munafiqun', arabic: 'المنافقون', english: 'The Hypocrites', hausa: 'Munafukai', ayahs: 11, type: 'Madani', juz: 28 },
  { number: 64, name: 'At-Taghabun', arabic: 'التغابن', english: 'The Mutual Disillusion', hausa: 'Rashi da Riba', ayahs: 18, type: 'Madani', juz: 28 },
  { number: 65, name: 'At-Talaq', arabic: 'الطلاق', english: 'The Divorce', hausa: 'Saki', ayahs: 12, type: 'Madani', juz: 28 },
  { number: 66, name: 'At-Tahrim', arabic: 'التحريم', english: 'The Prohibition', hausa: 'Haramta', ayahs: 12, type: 'Madani', juz: 28 },
  { number: 67, name: 'Al-Mulk', arabic: 'الملك', english: 'The Sovereignty', hausa: 'Mulki', ayahs: 30, type: 'Makki', juz: 29 },
  { number: 68, name: 'Al-Qalam', arabic: 'القلم', english: 'The Pen', hausa: 'Alkalimi', ayahs: 52, type: 'Makki', juz: 29 },
  { number: 69, name: 'Al-Haqqah', arabic: 'الحاقة', english: 'The Reality', hausa: 'Gaskiya', ayahs: 52, type: 'Makki', juz: 29 },
  { number: 70, name: 'Al-Ma\'arij', arabic: 'المعارج', english: 'The Ascending Stairways', hausa: 'Matakala', ayahs: 44, type: 'Makki', juz: 29 },
  { number: 71, name: 'Nuh', arabic: 'نوح', english: 'Noah', hausa: 'Nuhu', ayahs: 28, type: 'Makki', juz: 29 },
  { number: 72, name: 'Al-Jinn', arabic: 'الجن', english: 'The Jinn', hausa: 'Aljanu', ayahs: 28, type: 'Makki', juz: 29 },
  { number: 73, name: 'Al-Muzzammil', arabic: 'المزمل', english: 'The Enshrouded One', hausa: 'Mai Lullube', ayahs: 20, type: 'Makki', juz: 29 },
  { number: 74, name: 'Al-Muddaththir', arabic: 'المدثر', english: 'The Cloaked One', hausa: 'Mai Yafa', ayahs: 56, type: 'Makki', juz: 29 },
  { number: 75, name: 'Al-Qiyamah', arabic: 'القيامة', english: 'The Resurrection', hausa: 'Kiyama', ayahs: 40, type: 'Makki', juz: 29 },
  { number: 76, name: 'Al-Insan', arabic: 'الإنسان', english: 'The Man', hausa: 'Mutum', ayahs: 31, type: 'Madani', juz: 29 },
  { number: 77, name: 'Al-Mursalat', arabic: 'المرسلات', english: 'The Emissaries', hausa: 'Wadanda Aka Aika', ayahs: 50, type: 'Makki', juz: 29 },
  { number: 78, name: 'An-Naba', arabic: 'النبأ', english: 'The Tidings', hausa: 'Babban Labari', ayahs: 40, type: 'Makki', juz: 30 },
  { number: 79, name: 'An-Nazi\'at', arabic: 'النازعات', english: 'Those Who Drag Forth', hausa: 'Masu Fizga', ayahs: 46, type: 'Makki', juz: 30 },
  { number: 80, name: 'Abasa', arabic: 'عبس', english: 'He Frowned', hausa: 'Ya Daure Fuska', ayahs: 42, type: 'Makki', juz: 30 },
  { number: 81, name: 'At-Takwir', arabic: 'التكوير', english: 'The Overthrowing', hausa: 'Nadawa', ayahs: 29, type: 'Makki', juz: 30 },
  { number: 82, name: 'Al-Infitar', arabic: 'الانفطار', english: 'The Cleaving', hausa: 'Tsagewa', ayahs: 19, type: 'Makki', juz: 30 },
  { number: 83, name: 'Al-Mutaffifin', arabic: 'المطففين', english: 'The Defrauding', hausa: 'Masu Rage Ma\'auni', ayahs: 36, type: 'Makki', juz: 30 },
  { number: 84, name: 'Al-Inshiqaq', arabic: 'الانشقاق', english: 'The Sundering', hausa: 'Tsagawa', ayahs: 25, type: 'Makki', juz: 30 },
  { number: 85, name: 'Al-Buruj', arabic: 'البروج', english: 'The Mansions of the Stars', hausa: 'Burujai', ayahs: 22, type: 'Makki', juz: 30 },
  { number: 86, name: 'At-Tariq', arabic: 'الطارق', english: 'The Morning Star', hausa: 'Mai Zuwa Da Dare', ayahs: 17, type: 'Makki', juz: 30 },
  { number: 87, name: 'Al-A\'la', arabic: 'الأعلى', english: 'The Most High', hausa: 'Madaukaki', ayahs: 19, type: 'Makki', juz: 30 },
  { number: 88, name: 'Al-Ghashiyah', arabic: 'الغاشية', english: 'The Overwhelming', hausa: 'Mai Lullubewa', ayahs: 26, type: 'Makki', juz: 30 },
  { number: 89, name: 'Al-Fajr', arabic: 'الفجر', english: 'The Dawn', hausa: 'Alfijir', ayahs: 30, type: 'Makki', juz: 30 },
  { number: 90, name: 'Al-Balad', arabic: 'البلد', english: 'The City', hausa: 'Gari', ayahs: 20, type: 'Makki', juz: 30 },
  { number: 91, name: 'Ash-Shams', arabic: 'الشمس', english: 'The Sun', hausa: 'Rana', ayahs: 15, type: 'Makki', juz: 30 },
  { number: 92, name: 'Al-Layl', arabic: 'الليل', english: 'The Night', hausa: 'Dare', ayahs: 21, type: 'Makki', juz: 30 },
  { number: 93, name: 'Ad-Duha', arabic: 'الضحى', english: 'The Morning Hours', hausa: 'Hantsi', ayahs: 11, type: 'Makki', juz: 30 },
  { number: 94, name: 'Ash-Sharh', arabic: 'الشرح', english: 'The Relief', hausa: 'Bude Kirji', ayahs: 8, type: 'Makki', juz: 30 },
  { number: 95, name: 'At-Tin', arabic: 'التين', english: 'The Fig', hausa: 'Baure', ayahs: 8, type: 'Makki', juz: 30 },
  { number: 96, name: 'Al-Alaq', arabic: 'العلق', english: 'The Clot', hausa: 'Gudan Jini', ayahs: 19, type: 'Makki', juz: 30 },
  { number: 97, name: 'Al-Qadr', arabic: 'القدر', english: 'The Power', hausa: 'Lailatul Qadr', ayahs: 5, type: 'Makki', juz: 30 },
  { number: 98, name: 'Al-Bayyinah', arabic: 'البينة', english: 'The Clear Proof', hausa: 'Hujja Bayyananna', ayahs: 8, type: 'Madani', juz: 30 },
  { number: 99, name: 'Az-Zalzalah', arabic: 'الزلزلة', english: 'The Earthquake', hausa: 'Girgizar Kasa', ayahs: 8, type: 'Madani', juz: 30 },
  { number: 100, name: 'Al-Adiyat', arabic: 'العاديات', english: 'The Courser', hausa: 'Dawakan Yaki', ayahs: 11, type: 'Makki', juz: 30 },
  { number: 101, name: 'Al-Qari\'ah', arabic: 'القارعة', english: 'The Calamity', hausa: 'Mai Bugawa', ayahs: 11, type: 'Makki', juz: 30 },
  { number: 102, name: 'At-Takathur', arabic: 'التكاثر', english: 'The Rivalry', hausa: 'Gasar Yawa', ayahs: 8, type: 'Makki', juz: 30 },
  { number: 103, name: 'Al-Asr', arabic: 'العصر', english: 'The Declining Day', hausa: 'Zamani', ayahs: 3, type: 'Makki', juz: 30 },
  { number: 104, name: 'Al-Humazah', arabic: 'الهمزة', english: 'The Traducer', hausa: 'Mai Gulma', ayahs: 9, type: 'Makki', juz: 30 },
  { number: 105, name: 'Al-Fil', arabic: 'الفيل', english: 'The Elephant', hausa: 'Giwa', ayahs: 5, type: 'Makki', juz: 30 },
  { number: 106, name: 'Quraysh', arabic: 'قريش', english: 'Quraysh', hausa: 'Quraish', ayahs: 4, type: 'Makki', juz: 30 },
  { number: 107, name: 'Al-Ma\'un', arabic: 'الماعون', english: 'The Small Kindnesses', hausa: 'Kananan Taimako', ayahs: 7, type: 'Makki', juz: 30 },
  { number: 108, name: 'Al-Kawthar', arabic: 'الكوثر', english: 'The Abundance', hausa: 'Kausara', ayahs: 3, type: 'Makki', juz: 30 },
  { number: 109, name: 'Al-Kafirun', arabic: 'الكافرون', english: 'The Disbelievers', hausa: 'Kafirai', ayahs: 6, type: 'Makki', juz: 30 },
  { number: 110, name: 'An-Nasr', arabic: 'النصر', english: 'The Divine Support', hausa: 'Taimako', ayahs: 3, type: 'Madani', juz: 30 },
  { number: 111, name: 'Al-Masad', arabic: 'المسد', english: 'The Palm Fiber', hausa: 'Kwauri', ayahs: 5, type: 'Makki', juz: 30 },
  { number: 112, name: 'Al-Ikhlas', arabic: 'الإخلاص', english: 'The Sincerity', hausa: 'Tsarkake Tauhidi', ayahs: 4, type: 'Makki', juz: 30 },
  { number: 113, name: 'Al-Falaq', arabic: 'الفلق', english: 'The Daybreak', hausa: 'Alfijir', ayahs: 5, type: 'Makki', juz: 30 },
  { number: 114, name: 'An-Nas', arabic: 'الناس', english: 'Mankind', hausa: 'Mutane', ayahs: 6, type: 'Makki', juz: 30 },
];

export const OFFLINE_VERSES: Record<number, QuranVerse[]> = {
  1: [
    { numberInSurah: 1, arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', english: 'In the name of Allah, the Entirely Merciful, the Especially Merciful.', hausa: 'Da sunan Allah, Mai rahama, Mai jin ƙai.' },
    { numberInSurah: 2, arabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', english: '[All] praise is [due] to Allah, Lord of the worlds -', hausa: 'Godiya ta tabbata ga Allah, Ubangijin halittu.' },
    { numberInSurah: 3, arabic: 'الرَّحْمَٰنِ الرَّحِيمِ', english: 'The Entirely Merciful, the Especially Merciful,', hausa: 'Mai rahama, Mai jin ƙai.' },
    { numberInSurah: 4, arabic: 'مَالِكِ يَوْمِ الدِّينِ', english: 'Sovereign of the Day of Recompense.', hausa: 'Mai mulkin ranar sakamako.' },
    { numberInSurah: 5, arabic: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', english: 'It is You we worship and You we ask for help.', hausa: 'Kai kaɗai muke bautawa, kuma Kai kaɗai muke neman taimako.' },
    { numberInSurah: 6, arabic: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ', english: 'Guide us to the straight path -', hausa: 'Ka shirye mu ga tafarki madaidaici.' },
    { numberInSurah: 7, arabic: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ', english: 'The path of those upon whom You have bestowed favor, not of those who have evoked [Your] anger or of those who are astray.', hausa: 'Tafarkin waɗanda Ka yi wa ni\'ima, ba waɗanda aka yi fushi da su ba, kuma ba ɓatattu ba.' },
  ],
  112: [
    { numberInSurah: 1, arabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ', english: 'Say, "He is Allah, [who is] One,', hausa: 'Ka ce: "Shi Allah ne, Makaɗaici."' },
    { numberInSurah: 2, arabic: 'اللَّهُ الصَّمَدُ', english: 'Allah, the Eternal Refuge.', hausa: 'Allah, Wanda ake nufa da buƙata.' },
    { numberInSurah: 3, arabic: 'لَمْ يَلِدْ وَلَمْ يُولَدْ', english: 'He neither begets nor is born,', hausa: 'Bai haifa ba, kuma ba a haife Shi ba.' },
    { numberInSurah: 4, arabic: 'وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ', english: 'Nor is there to Him any equivalent."', hausa: 'Kuma babu wani da ya zama tamka gare Shi.' },
  ],
  113: [
    { numberInSurah: 1, arabic: 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ', english: 'Say, "I seek refuge in the Lord of daybreak', hausa: 'Ka ce: "Ina neman tsari ga Ubangijin alfijir."' },
    { numberInSurah: 2, arabic: 'مِن شَرِّ مَا خَلَقَ', english: 'From the evil of that which He created', hausa: 'Daga sharrin abin da Ya halitta.' },
    { numberInSurah: 3, arabic: 'وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ', english: 'And from the evil of darkness when it settles', hausa: 'Da sharrin dare idan ya yi duhu.' },
    { numberInSurah: 4, arabic: 'وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ', english: 'And from the evil of the blowers in knots', hausa: 'Da sharrin masu tofi a cikin ƙulluka.' },
    { numberInSurah: 5, arabic: 'وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ', english: 'And from the evil of an envier when he envies."', hausa: 'Da sharrin mai hasada idan ya yi hasada.' },
  ],
  114: [
    { numberInSurah: 1, arabic: 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ', english: 'Say, "I seek refuge in the Lord of mankind,', hausa: 'Ka ce: "Ina neman tsari ga Ubangijin mutane."' },
    { numberInSurah: 2, arabic: 'مَلِكِ النَّاسِ', english: 'The Sovereign of mankind,', hausa: 'Mamallakin mutane.' },
    { numberInSurah: 3, arabic: 'إِلَٰهِ النَّاسِ', english: 'The God of mankind,', hausa: 'Abin bautawar mutane.' },
    { numberInSurah: 4, arabic: 'مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ', english: 'From the evil of the retreating whisperer -', hausa: 'Daga sharrin mai wasiwasi mai ɓoyewa.' },
    { numberInSurah: 5, arabic: 'الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ', english: 'Who whispers [evil] into the breasts of mankind -', hausa: 'Wanda yake yin wasiwasi a cikin ƙirazan mutane.' },
    { numberInSurah: 6, arabic: 'مِنَ الْجِنَّةِ وَالنَّاسِ', english: 'From among the jinn and mankind."', hausa: 'Daga aljanu da mutane.' },
  ],
};

const memCache = new Map<number, QuranVerse[]>();
const cachedSurahSet = new Set<number>(Object.keys(OFFLINE_VERSES).map(Number));

const AR_DIACRITICS = '[\\u0610-\\u061A\\u0640\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]*';
const LEADING_BASMALA_RE = new RegExp(
  `^[\\uFEFF\\u200B-\\u200F\\s]*` +
    `ب${AR_DIACRITICS}س${AR_DIACRITICS}م${AR_DIACRITICS}\\s+` +
    `[اٱ]${AR_DIACRITICS}ل${AR_DIACRITICS}ل${AR_DIACRITICS}ه${AR_DIACRITICS}\\s+` +
    `[اٱ]${AR_DIACRITICS}ل${AR_DIACRITICS}ر${AR_DIACRITICS}ح${AR_DIACRITICS}م${AR_DIACRITICS}ن${AR_DIACRITICS}\\s+` +
    `[اٱ]${AR_DIACRITICS}ل${AR_DIACRITICS}ر${AR_DIACRITICS}ح${AR_DIACRITICS}[يیى]${AR_DIACRITICS}م${AR_DIACRITICS}` +
    `[\\uFEFF\\u200B-\\u200F\\s]*`,
  'u'
);

export function stripLeadingBismillah(text: string, surahNumber: number, ayahNumber: number): string {
  if (!text || ayahNumber !== 1 || surahNumber === 1 || surahNumber === 9) return text;
  const cleaned = text.replace(LEADING_BASMALA_RE, '').trim();
  return cleaned || text;
}

export function isSurahCached(surahNumber: number): boolean {
  return memCache.has(surahNumber) || cachedSurahSet.has(surahNumber) || Boolean(OFFLINE_VERSES[surahNumber]);
}

export function getInstantSurahVerses(surahNumber: number): QuranVerse[] | null {
  if (memCache.has(surahNumber)) return memCache.get(surahNumber)!;
  if (OFFLINE_VERSES[surahNumber]) return OFFLINE_VERSES[surahNumber];
  return null;
}

export function getCachedSurahCount(): number {
  return cachedSurahSet.size;
}

export async function getOfflineSurahNumbers(): Promise<number[]> {
  try {
    const nums = await listStoredSurahNumbers();
    for (const n of nums) cachedSurahSet.add(n);
    return Array.from(cachedSurahSet).sort((a, b) => a - b);
  } catch {
    return Array.from(cachedSurahSet).sort((a, b) => a - b);
  }
}

export async function fetchSurahWithTranslations(
  surahNumber: number,
  options?: { signal?: AbortSignal; forceNetwork?: boolean }
): Promise<{ verses: QuranVerse[]; source: 'cache' | 'live' | 'offline'; missingOffline?: boolean }> {
  if (!options?.forceNetwork && memCache.has(surahNumber)) {
    return { verses: memCache.get(surahNumber)!, source: 'cache', missingOffline: false };
  }

  if (!options?.forceNetwork) {
    try {
      const stored = await getStoredSurah(surahNumber);
      if (stored && stored.length > 0) {
        const normalized = stored.map((v) =>
          v.numberInSurah === 1
            ? { ...v, arabic: stripLeadingBismillah(v.arabic, surahNumber, v.numberInSurah) }
            : v
        );
        memCache.set(surahNumber, normalized);
        cachedSurahSet.add(surahNumber);
        return { verses: normalized, source: 'cache', missingOffline: false };
      }
    } catch {
      // ignore storage read error
    }
  }

  try {
    const resp = await fetch(
      `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,en.sahih,ha.gumi`,
      { signal: options?.signal }
    );
    if (!resp.ok) throw new Error('API unavailable');
    const json = (await resp.json()) as {
      data?: Array<{ ayahs?: Array<{ numberInSurah: number; text: string; juz?: number; page?: number }> }>;
    };
    const editions = json?.data ?? [];
    const arAyahs = editions[0]?.ayahs ?? [];
    const enAyahs = editions[1]?.ayahs ?? [];
    const haAyahs = editions[2]?.ayahs ?? [];
    if (arAyahs.length === 0) throw new Error('Empty Surah response');

    const verses: QuranVerse[] = arAyahs.map((a, i) => ({
      numberInSurah: a.numberInSurah,
      arabic: stripLeadingBismillah(a.text, surahNumber, a.numberInSurah),
      english: enAyahs[i]?.text ?? '',
      hausa: haAyahs[i]?.text ?? '',
      juz: a.juz,
      page: a.page,
    }));

    memCache.set(surahNumber, verses);
    cachedSurahSet.add(surahNumber);
    putStoredSurah(surahNumber, verses).catch(() => null);
    return { verses, source: 'live', missingOffline: false };
  } catch {
    const fallback = OFFLINE_VERSES[surahNumber];
    if (fallback) {
      return { verses: fallback, source: 'offline', missingOffline: false };
    }
    return { verses: [], source: 'offline', missingOffline: true };
  }
}

export async function downloadAllSurahsOffline(
  onProgress?: (done: number, total: number, currentName: string) => void,
  signal?: AbortSignal
): Promise<{ downloaded: number; saved: number; failed: number; skipped: number }> {
  let saved = 0;
  let failed = 0;
  let skipped = 0;
  const existing = new Set(await getOfflineSurahNumbers());

  for (let i = 0; i < SURAHS.length; i++) {
    if (signal?.aborted) break;
    const surah = SURAHS[i];
    onProgress?.(i, SURAHS.length, surah.name);
    if (existing.has(surah.number) && !OFFLINE_VERSES[surah.number]) {
      skipped++;
      continue;
    }
    try {
      const res = await fetchSurahWithTranslations(surah.number, { signal });
      if (res.verses.length > 0) saved++;
      else failed++;
    } catch {
      failed++;
    }
  }
  onProgress?.(SURAHS.length, SURAHS.length, 'Complete');
  return { downloaded: saved, saved, failed, skipped };
}
