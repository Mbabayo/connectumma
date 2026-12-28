export interface AzkarItem {
  id: string;
  category: string;
  arabic: string;
  transliteration: string;
  english: string;
  hausa: string;
  reference: string;
  repeat: number;
  virtue?: string;
}

export const AZKAR_CATEGORIES: string[] = [
  'Morning Azkar',
  'Evening Azkar',
  'After Prayer',
  'Before Sleep',
  'Protection & Ruqyah',
  'Daily Duas',
];

export const AZKAR_ITEMS: AzkarItem[] = [
  {
    id: 'm1',
    category: 'Morning Azkar',
    arabic: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
    transliteration: 'Asbahna wa asbahal-mulku lillah, walhamdu lillah, la ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamdu wa huwa ala kulli shay\'in qadir.',
    english: 'We have reached the morning and at this very time all sovereignty belongs to Allah, and all praise is for Allah. None has the right to be worshipped except Allah alone, without partner; to Him belongs all sovereignty and praise and He is over all things omnipotent.',
    hausa: 'Mun wayi gari, mulki ya wayi gari ga Allah, godiya ta tabbata ga Allah. Babu abin bautawa da gaskiya sai Allah Shi kaɗai ba shi da abokin tarayya; mulki da godiya nasa ne kuma Shi Mai iko ne a kan komai.',
    reference: 'Sahih Muslim 2723',
    repeat: 1,
    virtue: 'Opens the morning acknowledging Allah\'s complete dominion and seeking goodness in the day.',
  },
  {
    id: 'm2',
    category: 'Morning Azkar',
    arabic: 'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ',
    transliteration: 'Allahumma bika asbahna, wa bika amsayna, wa bika nahya, wa bika namutu, wa ilaykan-nushur.',
    english: 'O Allah, by You we enter the morning and by You we enter the evening, by You we live and by You we die, and to You is the resurrection.',
    hausa: 'Ya Allah, da Kai muka wayi gari, da Kai muka yi maraice, da Kai muke rayuwa, da Kai muke mutuwa, kuma gare Ka makoma take.',
    reference: 'At-Tirmidhi 3391 (Sahih)',
    repeat: 1,
  },
  {
    id: 'm3',
    category: 'Morning Azkar',
    arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
    transliteration: 'Subhanallahi wa bihamdihi.',
    english: 'Glory be to Allah and praise Him.',
    hausa: 'Tsarki ya tabbata ga Allah tare da godiya gare Shi.',
    reference: 'Sahih Muslim 2692',
    repeat: 100,
    virtue: 'Whoever says this 100 times morning and evening, none will bring better on the Day of Resurrection except one who said the same or more.',
  },
  {
    id: 'e1',
    category: 'Evening Azkar',
    arabic: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
    transliteration: 'Amsayna wa amsal-mulku lillah, walhamdu lillah, la ilaha illallahu wahdahu la sharika lah.',
    english: 'We have reached the evening and at this very time all sovereignty belongs to Allah, and all praise is for Allah. None has the right to be worshipped except Allah alone.',
    hausa: 'Mun yi maraice, mulki ya yi maraice ga Allah, godiya ta tabbata ga Allah. Babu abin bautawa da gaskiya sai Allah Shi kaɗai.',
    reference: 'Sahih Muslim 2723',
    repeat: 1,
  },
  {
    id: 'e2',
    category: 'Evening Azkar',
    arabic: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ',
    transliteration: 'A\'udhu bikalimatillahit-tammati min sharri ma khalaq.',
    english: 'I seek refuge in the perfect words of Allah from the evil of what He has created.',
    hausa: 'Ina neman tsari da cikakkun kalmomin Allah daga sharrin abin da Ya halitta.',
    reference: 'Sahih Muslim 2709',
    repeat: 3,
    virtue: 'Protection from harm during the night.',
  },
  {
    id: 'ap1',
    category: 'After Prayer',
    arabic: 'أَسْتَغْفِرُ اللَّهَ (ثَلَاثًا) اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',
    transliteration: 'Astaghfirullah (3x). Allahumma antas-salam wa minkas-salam, tabarakta ya dhal-jalali wal-ikram.',
    english: 'I seek forgiveness from Allah (3x). O Allah, You are Peace and from You comes peace; blessed are You, O Possessor of majesty and honor.',
    hausa: 'Ina neman gafarar Allah (sau 3). Ya Allah Kai ne Aminci kuma daga gare Ka aminci yake; Ka albarkata ya Ma\'abocin girma da karamci.',
    reference: 'Sahih Muslim 591',
    repeat: 1,
  },
  {
    id: 'ap2',
    category: 'After Prayer',
    arabic: 'سُبْحَانَ اللَّهِ (٣٣) الْحَمْدُ لِلَّهِ (٣٣) اللَّهُ أَكْبَرُ (٣٣)',
    transliteration: 'Subhanallah (33x), Alhamdulillah (33x), Allahu Akbar (33x).',
    english: 'Glory be to Allah (33x), All praise be to Allah (33x), Allah is the Greatest (33x).',
    hausa: 'Subhanallah (33), Alhamdulillah (33), Allahu Akbar (33).',
    reference: 'Sahih Muslim 597',
    repeat: 33,
    virtue: 'Completed with La ilaha illallahu wahdahu la sharika lah... to total 100.',
  },
  {
    id: 'sl1',
    category: 'Before Sleep',
    arabic: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا',
    transliteration: 'Bismika Allahumma amutu wa ahya.',
    english: 'In Your Name, O Allah, I die and I live.',
    hausa: 'Da sunanKa Ya Allah nake mutuwa kuma nake rayuwa.',
    reference: 'Sahih al-Bukhari 6324',
    repeat: 1,
  },
  {
    id: 'sl2',
    category: 'Before Sleep',
    arabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ · قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ · قُلْ أَعُوذُ بِرَبِّ النَّاسِ',
    transliteration: 'Recite Surah Al-Ikhlas, Al-Falaq, and An-Nas (3x) and wipe over the body.',
    english: 'Recite the three protective Surahs three times before sleeping.',
    hausa: 'Karanta Suratul Ikhlas da Falaq da Nas sau uku kafin barci.',
    reference: 'Sahih al-Bukhari 5017',
    repeat: 3,
  },
  {
    id: 'pr1',
    category: 'Protection & Ruqyah',
    arabic: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
    transliteration: 'Bismillahil-ladhi la yadurru ma\'asmihi shay\'un fil-ardi wa la fis-sama\'i wa huwas-sami\'ul-\'alim.',
    english: 'In the name of Allah, with whose name nothing on earth or in the heavens can cause harm, and He is the All-Hearing, All-Knowing.',
    hausa: 'Da sunan Allah Wanda tare da sunanSa babu wani abu a ƙasa ko a sama da zai iya cutarwa, kuma Shi Mai ji ne Mai sani.',
    reference: 'Abu Dawud 5088 (Sahih)',
    repeat: 3,
  },
  {
    id: 'dd1',
    category: 'Daily Duas',
    arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
    transliteration: 'Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina adhaban-nar.',
    english: 'Our Lord, grant us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.',
    hausa: 'Ya Ubangijinmu, Ka ba mu kyakkyawa a duniya da kyakkyawa a lahira, kuma Ka tsare mu daga azabar wuta.',
    reference: 'Qur\'an 2:201',
    repeat: 1,
  },
];

export interface DailyReflectionItem {
  id: string;
  title: string;
  arabic: string;
  english: string;
  hausa: string;
  reference: string;
  explanation: string;
  grading?: string;
}

export const DAILY_QURAN_LIST: DailyReflectionItem[] = [
  {
    id: 'dq1',
    title: 'With Hardship Comes Ease',
    arabic: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    english: 'For indeed, with hardship [will be] ease. Indeed, with hardship [will be] ease.',
    hausa: 'Haƙiƙa tare da tsanani akwai sauƙi. Haƙiƙa tare da tsanani akwai sauƙi.',
    reference: 'Surah Ash-Sharh 94:5–6',
    explanation: 'A reminder that relief from Allah accompanies every test, encouraging patience and trust.',
  },
  {
    id: 'dq2',
    title: 'Hearts Find Rest in Remembrance',
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    english: 'Unquestionably, by the remembrance of Allah hearts are assured.',
    hausa: 'Ku saurara! Da ambaton Allah ne zukata ke samun natsuwa.',
    reference: 'Surah Ar-Ra\'d 13:28',
    explanation: 'Turning consistently to dhikr and Qur\'an restores peace in moments of anxiety.',
  },
  {
    id: 'dq3',
    title: 'Allah Does Not Burden Beyond Capacity',
    arabic: 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا',
    english: 'Allah does not charge a soul except [with that within] its capacity.',
    hausa: 'Allah ba Ya ɗora wa rai abin da ya fi ƙarfinsa.',
    reference: 'Surah Al-Baqarah 2:286',
    explanation: 'Every duty and trial assigned by Allah comes with the strength needed to endure it.',
  },
];

export const DAILY_HADITH_LIST: DailyReflectionItem[] = [
  {
    id: 'dh1',
    title: 'Actions Are by Intentions',
    arabic: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى',
    english: 'Actions are only by intentions, and every person will have only what they intended.',
    hausa: 'Lallai ayyuka suna tare da niyya ne, kuma kowane mutum yana da abin da ya yi niyya.',
    reference: 'Sahih al-Bukhari 1',
    grading: 'Sahih',
    explanation: 'Sincerity transforms ordinary daily responsibilities into acts of worship.',
  },
  {
    id: 'dh2',
    title: 'Mercy to Others',
    arabic: 'الرَّاحِمُونَ يَرْحَمُهُمُ الرَّحْمَنُ، ارْحَمُوا مَنْ فِي الأَرْضِ يَرْحَمْكُمْ مَنْ فِي السَّمَاءِ',
    english: 'The merciful will be shown mercy by the Most Merciful. Be merciful to those on earth, and the One in the heavens will have mercy upon you.',
    hausa: 'Masu jin ƙai Mai Rahama zai ji ƙansu. Ku ji ƙan waɗanda ke ƙasa, Wanda ke sama zai ji ƙanku.',
    reference: 'Jami\' at-Tirmidhi 1924',
    grading: 'Sahih',
    explanation: 'Compassion toward family, neighbors, and all creation attracts Allah\'s mercy.',
  },
  {
    id: 'dh3',
    title: 'Good Character',
    arabic: 'إِنَّ مِنْ خِيَارِكُمْ أَحْسَنَكُمْ أَخْلَاقًا',
    english: 'Indeed, the best among you are those who have the best manners and character.',
    hausa: 'Haƙiƙa mafi alheri a cikinku su ne waɗanda suka fi kyawun ɗabi\'a.',
    reference: 'Sahih al-Bukhari 3559',
    grading: 'Sahih',
    explanation: 'Refined Islamic character reflects the heart of faith in daily life.',
  },
];

export const BOOK_CATEGORIES: string[] = [
  'All',
  'Hadith',
  'Aqeedah',
  'Fiqh',
  'Seerah',
  'Adab & Character',
  'Qur\'an Studies',
  'Islamic Education',
];

export interface LibraryChapter {
  heading: string;
  arabicHeading?: string;
  content: string;
  arabicContent?: string;
}

export interface LibraryBook {
  id: string;
  title: string;
  arabicTitle?: string;
  author: string;
  arabicAuthor?: string;
  category: string;
  language: 'English' | 'Arabic' | 'Hausa' | 'Bilingual';
  year: string;
  pages: number;
  license: string;
  attribution: string;
  summary: string;
  arabicSummary?: string;
  chapters: LibraryChapter[];
}

export const LIBRARY_BOOKS: LibraryBook[] = [
  {
    id: 'nawawi-40',
    title: 'Selected Forty Hadith Study Guide',
    arabicTitle: 'مختارات من الأربعين النووية',
    author: 'Imam Yahya ibn Sharaf al-Nawawi (Study Summary)',
    arabicAuthor: 'الإمام يحيى بن شرف النووي',
    category: 'Hadith',
    language: 'Bilingual',
    year: '676 AH',
    pages: 42,
    license: 'Public Domain / Classical Text',
    attribution: 'Classical heritage text with bilingual study notes.',
    summary: 'Core prophetic traditions covering sincerity, the pillars of Islam, ihsan, halal and haram, and brotherly love.',
    arabicSummary: 'أحاديث جامعة لأصول الدين في الإخلاص وأركان الإسلام والإحسان والورع وحسن الخلق.',
    chapters: [
      {
        heading: 'Hadith 1 — Sincerity of Intention',
        arabicHeading: 'الحديث الأول: الأعمال بالنيات',
        content: 'The Messenger of Allah (peace be upon him) taught that deeds are judged by their intentions. Learners should begin study, work, and worship seeking Allah\'s pleasure alone.',
        arabicContent: 'عَنْ أَمِيرِ الْمُؤْمِنِينَ أَبِي حَفْصٍ عُمَرَ بْنِ الْخَطَّابِ رَضِيَ اللَّهُ عَنْهُ قَالَ: سَمِعْتُ رَسُولَ اللَّهِ ﷺ يَقُولُ: «إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى».',
      },
      {
        heading: 'Hadith 2 — Islam, Iman, and Ihsan',
        arabicHeading: 'الحديث الثاني: مراتب الدين',
        content: 'This comprehensive narration explains the outward pillars of Islam, the articles of Iman (faith), and the pinnacle of Ihsan — worshipping Allah as though you see Him.',
        arabicContent: 'الإسلام أن تشهد أن لا إله إلا الله وأن محمدًا رسول الله، وتقيم الصلاة، وتؤتي الزكاة، وتصوم رمضان، وتحج البيت إن استطعت إليه سبيلا.',
      },
    ],
  },
  {
    id: 'usoole-thalatha-summary',
    title: 'Foundations of Islamic Belief (Study Notes)',
    arabicTitle: 'أصول الإيمان والعقيدة الميسرة',
    author: 'UMMAH CONNECT Curriculum',
    arabicAuthor: 'منهج تواصل الأمة',
    category: 'Aqeedah',
    language: 'Bilingual',
    year: '2026',
    pages: 28,
    license: 'Open Educational Resource',
    attribution: 'Compiled for beginners and family study circles.',
    summary: 'An accessible introduction to Tawheed, the six articles of Iman, and cultivating awe and love of Allah.',
    arabicSummary: 'مدخل ميسر إلى التوحيد وأركان الإيمان الستة وغرس محبة الله وتعظيمه.',
    chapters: [
      {
        heading: 'Knowing Your Lord',
        arabicHeading: 'معرفة الله عز وجل',
        content: 'Every believer is encouraged to reflect on creation — the heavens, earth, day, and night — as clear signs of Allah\'s wisdom, power, and mercy.',
        arabicContent: 'التفكر في آيات الله في الكون يزيد الإيمان ويثمر خشية الله ومحبته وطاعته.',
      },
      {
        heading: 'The Six Pillars of Iman',
        arabicHeading: 'أركان الإيمان الستة',
        content: 'Faith rests on believing in Allah, His angels, His revealed books, His messengers, the Last Day, and divine decree (both its good and its challenge).',
        arabicContent: 'أن تؤمن بالله وملائكته وكتبه ورسله واليوم الآخر وتؤمن بالقدر خيره وشره.',
      },
    ],
  },
  {
    id: 'fiqh-salah-maliki',
    title: 'Practical Guide to Salah & Purification',
    arabicTitle: 'الدليل العملي للطهارة والصلاة',
    author: 'Classical Fiqh Study Circle (Maliki Context)',
    arabicAuthor: 'فقه الطهارة والصلاة',
    category: 'Fiqh',
    language: 'English',
    year: '2026',
    pages: 36,
    license: 'Open Educational Resource',
    attribution: 'General guidance; consult local qualified scholars for personal rulings.',
    summary: 'Step-by-step overview of Wudu, Tayammum, pillars and sunnahs of Salah, and common prayer reminders widely practiced in Nigeria.',
    arabicSummary: 'شرح مبسط لأحكام الوضوء والتيمم وأركان الصلاة وسننها وآدابها.',
    chapters: [
      {
        heading: 'Essentials of Wudu',
        arabicHeading: 'فرائض الوضوء',
        content: 'Begin with sincere intention and Bismillah, wash the face, wash the arms including elbows, wipe the head, and wash both feet including ankles in order.',
        arabicContent: 'النية، وغسل الوجه، وغسل اليدين إلى المرفقين، ومسح الرأس، وغسل الرجلين إلى الكعبين.',
      },
      {
        heading: 'Khushu\' (Presence of Heart) in Prayer',
        arabicHeading: 'الخشوع في الصلاة',
        content: 'Slow down recitation, pause calmly in bowing and prostration, and reflect on the meanings of Surah Al-Fatihah as a living conversation with Allah.',
        arabicContent: 'الطمأنينة وتدبر معاني الفاتحة من أعظم أسباب الخشوع في الصلاة.',
      },
    ],
  },
  {
    id: 'adab-seeker',
    title: 'Manners of the Seeker of Knowledge',
    arabicTitle: 'آداب طالب العلم',
    author: 'UMMAH CONNECT Scholars Desk',
    arabicAuthor: 'آداب طالب العلم الشرعي',
    category: 'Adab & Character',
    language: 'Bilingual',
    year: '2026',
    pages: 24,
    license: 'Open Educational Resource',
    attribution: 'Prepared for students of Qur\'an and Islamic studies.',
    summary: 'Timeless etiquette of humility, respect for teachers, consistency in revision, and acting upon what one learns.',
    arabicSummary: 'توجيهات في الإخلاص والتواضع وتوقير المعلم والعمل بالعلم.',
    chapters: [
      {
        heading: 'Humility & Respect for Teachers',
        arabicHeading: 'التواضع وتوقير المعلم',
        content: 'Knowledge settles best in a humble heart. Listen attentively, arrive prepared, and make dua for those who teach you even a single verse.',
        arabicContent: 'من تواضع للعلم رفعه الله، ومن أدب الطالب حسن الاستماع والدعاء لمعلميه.',
      },
    ],
  },
];
