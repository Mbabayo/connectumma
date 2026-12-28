export interface FamilyActivity {
  id: string;
  category: string;
  title: string;
  notes: string;
}

export const DEFAULT_FAMILY_ACTIVITIES: FamilyActivity[] = [
  { id: 'fa1', category: 'Daily Qur\'an', title: 'Read 10 verses together after Maghrib', notes: 'Take turns reciting and sharing one lesson from the translation.' },
  { id: 'fa2', category: 'Salah & Worship', title: 'Pray at least one daily Salah in family congregation', notes: 'Encourage children gently to join the row and recite clearly.' },
  { id: 'fa3', category: 'Adhkar', title: 'Recite Morning & Evening Azkar with the kids', notes: 'Start with Ayat al-Kursi and the three Quls.' },
  { id: 'fa4', category: 'Character & Mercy', title: 'Visit or call an elder relative', notes: 'Teach children the reward of Silatur-Rahim (family ties).' },
  { id: 'fa5', category: 'Friday Sunnah', title: 'Recite Surah Al-Kahf on Friday', notes: 'Prepare together for Jumu\'ah with clean clothes and early arrival.' },
  { id: 'fa6', category: 'Charity', title: 'Give a small family Sadaqah this week', notes: 'Let children place the charity in the sadaqah jar or Masjid box.' },
];

export interface KidsLearningCard {
  id: string;
  category: string;
  arabic: string;
  titleEn: string;
  titleHa: string;
  meaningEn: string;
  meaningHa: string;
}

export const KIDS_LEARNING_CARDS: KidsLearningCard[] = [
  { id: 'kc1', category: 'Daily Manners', arabic: 'بِسْمِ اللَّهِ', titleEn: 'Bismillah', titleHa: 'Bismillah', meaningEn: 'In the name of Allah (say before eating & starting good tasks).', meaningHa: 'Da sunan Allah (ana faɗa kafin cin abinci da fara aiki mai kyau).' },
  { id: 'kc2', category: 'Gratitude', arabic: 'الْحَمْدُ لِلَّهِ', titleEn: 'Alhamdulillah', titleHa: 'Alhamdulillah', meaningEn: 'All praise is for Allah (say after eating & sneezing).', meaningHa: 'Godiya ta tabbata ga Allah (ana faɗa bayan cin abinci da atishawa).' },
  { id: 'kc3', category: 'Greeting', arabic: 'السَّلَامُ عَلَيْكُمْ', titleEn: 'Assalamu Alaikum', titleHa: 'Assalamu Alaikum', meaningEn: 'Peace be upon you (Islamic greeting for everyone).', meaningHa: 'Aminci ya tabbata a gare ku (gaisuwar Musulunci).' },
  { id: 'kc4', category: 'Seeking Forgiveness', arabic: 'أَسْتَغْفِرُ اللَّهَ', titleEn: 'Astaghfirullah', titleHa: 'Astaghfirullah', meaningEn: 'I ask Allah for forgiveness.', meaningHa: 'Ina neman gafarar Allah.' },
  { id: 'kc5', category: 'Amazement', arabic: 'مَا شَاءَ اللَّهُ', titleEn: 'Masha Allah', titleHa: 'Masha Allah', meaningEn: 'What Allah has willed (when seeing something beautiful).', meaningHa: 'Abin da Allah Ya so (idan an ga abu mai kyau).' },
  { id: 'kc6', category: 'Planning', arabic: 'إِنْ شَاءَ اللَّهُ', titleEn: 'Insha Allah', titleHa: 'Insha Allah', meaningEn: 'If Allah wills (when promising or planning ahead).', meaningHa: 'Idan Allah Ya yarda (idan ana shirya abu na gaba).' },
];

export interface ParentingGuide {
  id: string;
  audience: string;
  title: string;
  summary: string;
  tips: string[];
  reference: string;
}

export const PARENTING_GUIDES: ParentingGuide[] = [
  {
    id: 'pg1',
    audience: 'Ages 3–7',
    title: 'Planting Love for Allah Before Rules',
    summary: 'Young children absorb faith best through warmth, stories, and seeing parents enjoy prayer and Qur\'an.',
    tips: [
      'Narrate short stories of the Prophets at bedtime.',
      'Let children keep a small prayer mat beside yours.',
      'Praise effort and kindness rather than perfection.',
    ],
    reference: 'Luqman 31:13–19',
  },
  {
    id: 'pg2',
    audience: 'Ages 8–12',
    title: 'Building Consistent Salah & Hifz Habits',
    summary: 'Gentle routines help pre-teens anchor their day around prayer times and manageable Qur\'an revision.',
    tips: [
      'Set a calm 15-minute daily Qur\'an window after Fajr or Maghrib.',
      'Celebrate completed Juz or Surahs as a family.',
      'Invite questions about faith with patience and honesty.',
    ],
    reference: 'Sahih al-Bukhari / Prophetic gentleness in teaching',
  },
  {
    id: 'pg3',
    audience: 'Youth & Teens',
    title: 'Identity, Digital Wisdom & Mentorship',
    summary: 'Older youth thrive when given respect, trusted Islamic mentors, and meaningful community roles.',
    tips: [
      'Model healthy phone boundaries during family meals and Salah.',
      'Encourage volunteering at the local Masjid or youth circle.',
      'Keep open, judgment-free conversations about challenges.',
    ],
    reference: 'At-Tahrim 66:6',
  },
];

export interface NigeriaMasjid {
  id: string;
  name: string;
  arabicName?: string;
  state: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  jummahTime: string;
  services: string[];
}

export const NIGERIA_MASJIDS: NigeriaMasjid[] = [
  {
    id: 'm_abuja_national',
    name: 'Abuja National Mosque',
    arabicName: 'المسجد الوطني بأبوجا',
    state: 'FCT Abuja',
    city: 'Abuja',
    address: 'Independence Avenue, Central Business District, Abuja',
    lat: 9.06,
    lng: 7.49,
    jummahTime: '1:30 PM',
    services: ['Jumu\'ah', 'Tafsir', 'Library', 'Women\'s Section'],
  },
  {
    id: 'm_kano_central',
    name: 'Kano Central Mosque (Emir\'s Palace)',
    arabicName: 'المسجد الكبير كانو',
    state: 'Kano',
    city: 'Kano',
    address: 'Kofar Kudu, Emir\'s Palace Road, Kano Municipal',
    lat: 11.995,
    lng: 8.5169,
    jummahTime: '1:30 PM',
    services: ['Jumu\'ah', 'Daily Tafsir', 'Women\'s Section'],
  },
  {
    id: 'm_lagos_central',
    name: 'Lagos Central Mosque',
    arabicName: 'المسجد المركزي لاغوس',
    state: 'Lagos',
    city: 'Lagos Island',
    address: 'Nnamdi Azikiwe Street, Lagos Island, Lagos',
    lat: 6.4561,
    lng: 3.3886,
    jummahTime: '1:30 PM',
    services: ['Jumu\'ah', 'Arabic Classes', 'Women\'s Section'],
  },
  {
    id: 'm_lekki_central',
    name: 'Lekki Central Mosque',
    state: 'Lagos',
    city: 'Lekki',
    address: 'Km 17 Lekki-Epe Expressway, Lekki Phase 1, Lagos',
    lat: 6.4474,
    lng: 3.4723,
    jummahTime: '1:15 PM',
    services: ['Jumu\'ah', 'Youth Circle', 'Madrasah', 'Parking'],
  },
  {
    id: 'm_kaduna_sultan_bello',
    name: 'Sultan Bello Central Mosque',
    arabicName: 'مسجد سلطان بيلو كادونا',
    state: 'Kaduna',
    city: 'Kaduna',
    address: 'Unguwan Sarki, Kaduna North, Kaduna',
    lat: 10.5446,
    lng: 7.4366,
    jummahTime: '1:30 PM',
    services: ['Jumu\'ah', 'Tafsir', 'Library', 'Women\'s Section'],
  },
  {
    id: 'm_sokoto_shehu',
    name: 'Sultan Muhammadu Maccido Institute / Hubbare',
    state: 'Sokoto',
    city: 'Sokoto',
    address: 'Sultan Abubakar Road, Sokoto',
    lat: 13.063,
    lng: 5.239,
    jummahTime: '1:30 PM',
    services: ['Jumu\'ah', 'Historical Centre', 'Qur\'an Circles'],
  },
  {
    id: 'm_ilorin_central',
    name: 'Ilorin Central Jumu\'ah Mosque',
    arabicName: 'المسجد الجامع إلورن',
    state: 'Kwara',
    city: 'Ilorin',
    address: 'Emir\'s Road, Ilorin West, Kwara',
    lat: 8.4966,
    lng: 4.5421,
    jummahTime: '1:30 PM',
    services: ['Jumu\'ah', 'Tafsir', 'Women\'s Section', 'Parking'],
  },
  {
    id: 'm_maiduguri_central',
    name: 'Shehu of Borno Central Mosque',
    state: 'Borno',
    city: 'Maiduguri',
    address: 'Shehu\'s Palace Square, Maiduguri',
    lat: 11.8469,
    lng: 13.1571,
    jummahTime: '1:30 PM',
    services: ['Jumu\'ah', 'Qur\'an Studies', 'Community Aid'],
  },
];

export interface TeacherSlot {
  id: string;
  name: string;
  arabicName: string;
  specialty: string;
  bio: string;
  languages: Array<'en' | 'ha' | 'ar'>;
  location: string;
  certification: string;
  status: 'intake_open' | 'by_appointment';
  availableSlots: string[];
}

export const TEACHER_DIRECTORY: TeacherSlot[] = [
  {
    id: 't_ustadh_ibrahim',
    name: 'Ustadh Ibrahim Abdullahi',
    arabicName: 'الأستاذ إبراهيم عبد الله',
    specialty: 'Tajweed & Hafs \'an \'Asim Assessment',
    bio: 'Experienced Qur\'an teacher specializing in clear Makharij, slow revision plans, and adult beginner coaching.',
    languages: ['ha', 'en', 'ar'],
    location: 'Kano, Nigeria (Online Live)',
    certification: 'Ijazah in Hafs \'an \'Asim — Verified Instructor',
    status: 'intake_open',
    availableSlots: ['Mon 6:00 PM WAT', 'Wed 7:00 PM WAT', 'Sat 10:00 AM WAT'],
  },
  {
    id: 't_ustadha_amina',
    name: 'Ustadha Amina Muhammad',
    arabicName: 'الأستاذة أمينة محمد',
    specialty: 'Sisters & Children Hifz Coaching',
    bio: 'Warm, structured memorisation support for sisters and children using gentle daily revision milestones.',
    languages: ['en', 'ha'],
    location: 'Abuja, Nigeria (Online Live)',
    certification: 'Hafizah & Certified Islamic Studies Educator',
    status: 'intake_open',
    availableSlots: ['Tue 5:00 PM WAT', 'Thu 6:30 PM WAT', 'Sun 4:00 PM WAT'],
  },
  {
    id: 't_sheikh_yusuf',
    name: 'Ustadh Yusuf Al-Hausawi',
    arabicName: 'الأستاذ يوسف الهوساوي',
    specialty: 'Arabic Reading & Tafsir Foundations',
    bio: 'Guides learners from Noorani Qaida fluency into reading Uthmani Mushaf directly with understanding.',
    languages: ['ar', 'ha', 'en'],
    location: 'Zaria, Kaduna (Online Live)',
    certification: 'B.A. Islamic Studies & Arabic Linguistics',
    status: 'by_appointment',
    availableSlots: ['Fri 4:30 PM WAT', 'Sat 3:00 PM WAT'],
  },
];

export interface CourseLesson {
  id: string;
  title: string;
  arabicTitle?: string;
  titleHa: string;
  duration: string;
  summary: string;
  summaryHa: string;
  bodyEn: string[];
  bodyHa: string[];
  keyPoints: string[];
  keyPointsHa: string[];
  reference: string;
}

export interface CourseQuizQuestion {
  id: string;
  question: string;
  questionHa: string;
  options: string[];
  optionsHa: string[];
  correctIndex: number;
  explanation?: string;
  explanationHa?: string;
}

export interface IslamicCourse {
  id: string;
  discipline: string;
  level: string;
  title: string;
  arabicTitle?: string;
  titleHa: string;
  description: string;
  descriptionHa: string;
  bookAuthor: string;
  bookEdition: string;
  estimatedTime: string;
  bookIntroEn: string;
  bookIntroHa: string;
  bookConclusionEn: string;
  bookConclusionHa: string;
  lessons: CourseLesson[];
  quiz: CourseQuizQuestion[];
}

export const ISLAMIC_COURSES: IslamicCourse[] = [
  {
    id: 'foundations-iman',
    discipline: 'Aqeedah',
    level: 'Beginner',
    title: 'Foundations of Iman & Worship',
    titleHa: 'Tushen Imani da Ibada',
    description: 'Clear bilingual introduction to the five pillars of Islam, the six articles of faith, and sincere daily worship.',
    descriptionHa: 'Gabatarwa mai sauƙi game da rukunnan Musulunci guda biyar da rukunnan imani guda shida.',
    bookAuthor: 'UMMAH CONNECT Curriculum Desk',
    bookEdition: 'Edition 1 (2026)',
    estimatedTime: '45 mins',
    bookIntroEn: 'Welcome to Foundations of Iman & Worship. This short textbook covers the essential truths every Muslim needs in clear, accessible language.\n\nRead each chapter thoughtfully and complete the short review quiz at the end.',
    bookIntroHa: 'Barka da zuwa darasin Tushen Imani da Ibada. Wannan littafi zai bayyana muhimman tushen addinin Musulunci cikin sauƙi.\n\nKa karanta kowane babi a hankali sannan ka amsa tambayoyin gwaji.',
    bookConclusionEn: 'Faith grows through daily remembrance, learning with humility, and caring for others. Continue reading the Qur\'an with meaning each day.',
    bookConclusionHa: 'Imani yana ƙaruwa ta hanyar ambaton Allah kullum, neman ilimi da tawali\'u, da kyautatawa ga al\'umma.',
    lessons: [
      {
        id: 'fi-1',
        title: 'The Five Pillars of Islam',
        titleHa: 'Rukunnan Musulunci Guda Biyar',
        duration: '15 min',
        summary: 'Understanding Shahadah, Salah, Zakat, Sawm, and Hajj.',
        summaryHa: 'Fahimtar Kalmar Shahada, Sallah, Zakka, Azumi, da Hajji.',
        bodyEn: [
          'Islam is built upon five pillars: testifying that none deserves worship except Allah and Muhammad is His Messenger, establishing Salah, giving Zakat, fasting Ramadan, and performing Hajj for those able.',
          'Together, these pillars align the heart, body, wealth, and community in obedience to Allah.',
        ],
        bodyHa: [
          'An gina Musulunci a kan rukunai biyar: shaidawa babu abin bautawa sai Allah kuma Muhammadu ManzonSa ne, tsayar da Sallah, bayar da Zakka, azumin Ramadan, da aikin Hajji ga mai iko.',
          'Waɗannan rukunai suna haɗa zuciya da jiki da dukiya wajen biyayya ga Allah.',
        ],
        keyPoints: [
          'Sincere Shahadah is the gateway to Islam.',
          'Salah is established five times daily as the pillar of faith.',
          'Zakat purifies wealth and supports the needy.',
        ],
        keyPointsHa: [
          'Kalmar Shahada ita ce ƙofar shiga Musulunci.',
          'Sallah tana daga cikin manyan ginshiƙan addini.',
          'Zakka tana tsarkake dukiya tana taimaka wa mabukata.',
        ],
        reference: 'Sahih Muslim 16',
      },
      {
        id: 'fi-2',
        title: 'The Six Articles of Faith (Iman)',
        titleHa: 'Rukunnan Imani Guda Shida',
        duration: '15 min',
        summary: 'Belief in Allah, His Angels, Books, Messengers, Last Day, and Qadar.',
        summaryHa: 'Imani da Allah, Mala\'ikunSa, LittattafanSa, ManzanninSa, Ranar Lahira, da Ƙaddara.',
        bodyEn: [
          'Iman anchors the unseen realities that give life purpose: knowing Allah, His angels, His scriptures, His prophets, the Day of Judgment, and His wise decree.',
          'Believing in Qadar teaches calm perseverance while still taking responsible action.',
        ],
        bodyHa: [
          'Imani yana tabbatar da haƙiƙanin abubuwan gaibu da ke ba wa rayuwa ma\'ana.',
          'Imani da ƙaddara yana kawo natsuwa da haƙuri tare da ɗaukar matakan da suka dace.',
        ],
        keyPoints: [
          'All prophets taught the oneness of Allah (Tawheed).',
          'Accountability on the Last Day encourages honesty and mercy.',
        ],
        keyPointsHa: [
          'Dukkan annabawa sun kira zuwa ga kaɗaita Allah (Tauhidi).',
          'Tunawa da ranar sakamako tana ƙarfafa gaskiya da rahama.',
        ],
        reference: 'Sahih Muslim 8 (Hadith Jibril)',
      },
    ],
    quiz: [
      {
        id: 'q1',
        question: 'How many pillars of Islam are mentioned in the authentic Hadith of Ibn Umar?',
        questionHa: 'Rukunnan Musulunci nawa ne a cikin ingantaccen Hadisin Ibn Umar?',
        options: ['Three', 'Five', 'Six', 'Seven'],
        optionsHa: ['Uku', 'Biyar', 'Shida', 'Bakwai'],
        correctIndex: 1,
        explanation: 'Islam is built on five pillars: Shahadah, Salah, Zakat, Sawm, and Hajj.',
      },
      {
        id: 'q2',
        question: 'Which pillar of Iman encourages calm patience during tests while taking wise action?',
        questionHa: 'Wanne rukuni na imani ne ke ƙarfafa haƙuri lokacin jarrabawa?',
        options: ['Belief in Qadar (Divine Decree)', 'Skipping prayer', 'Ignoring advice', 'None of the above'],
        optionsHa: ['Imani da Ƙaddara', 'Barin sallah', 'Ƙin shawara', 'Babu ko ɗaya'],
        correctIndex: 0,
        explanation: 'Belief in Qadar brings peace of heart and trust in Allah\'s wisdom.',
      },
    ],
  },
  {
    id: 'tajweed-basics',
    discipline: 'Qur\'an Studies',
    level: 'Beginner',
    title: 'Essential Tajweed & Recitation Etiquette',
    titleHa: 'Ƙa\'idojin Tajwidi da Adabin Karatun Al-Ƙur\'ani',
    description: 'Learn the foundations of respectful, accurate Qur\'an recitation with clear Arabic rules and practice tips.',
    descriptionHa: 'Koyi tushen karatun Al-Ƙur\'ani mai kyau tare da ladabi da tsarin maimaitawa.',
    bookAuthor: 'UMMAH CONNECT Qur\'an Faculty',
    bookEdition: 'Edition 1 (2026)',
    estimatedTime: '35 mins',
    bookIntroEn: 'Reciting the Noble Qur\'an with Tajweed preserves the exact beauty and meaning revealed to the Prophet (peace be upon him).\n\nAlways supplement self-study with listening to qualified teachers.',
    bookIntroHa: 'Karanta Al-Ƙur\'ani da Tajwidi yana kiyaye kyau da ma\'anar wahayin Allah.\n\nA riƙa sauraron malamai ƙwararru tare da karatu.',
    bookConclusionEn: 'Dedicate a few minutes daily to unhurried recitation and ask a qualified teacher to check your pronunciation.',
    bookConclusionHa: 'Ka keɓe ɗan lokaci kowace rana don karatu a nutse, kuma ka je wurin malami don gyara.',
    lessons: [
      {
        id: 'tb-1',
        title: 'Makharij (Articulation Points) Overview',
        titleHa: 'Makhariji (Wuraren Fitar Haruffa)',
        duration: '15 min',
        summary: 'Recognizing the throat, tongue, lips, and nasal cavity articulation points.',
        summaryHa: 'Sanin fitowar haruffa daga maƙogwaro, harshe, leɓɓa, da hanci.',
        bodyEn: [
          'Every Arabic letter has a precise origin (Makhraj). Distinguishing throat letters (like ح and ع) from similar sounds protects the meaning of every verse.',
          'Listen slowly to classical reciters like Sheikh Al-Husary and imitate calmly.',
        ],
        bodyHa: [
          'Kowane harafin Larabci yana da wurin fitowarsa na musamman.',
          'Sauraron malamai kamar Sheikh Al-Husary yana taimakawa wajen daidaita furuci.',
        ],
        keyPoints: [
          'Ghunnah (nasalization) lasts two counts on Mushaddad Noon and Meem.',
          'Qalqalah letters bounce gently when carrying Sukoon: ق ط ب ج د.',
        ],
        keyPointsHa: [
          'Gunna tana ɗaukar haraka biyu a kan Nun da Mim masu shadda.',
          'Haruffan Qalqala sune: ق ط ب ج د.',
        ],
        reference: 'Surah Al-Muzzammil 73:4',
      },
    ],
    quiz: [
      {
        id: 'tq1',
        question: 'Which group of letters belongs to Qalqalah?',
        questionHa: 'Waɗanne haruffa ne na Qalqala?',
        options: ['ق ط ب ج د', 'ا و ي', 'س ص ش', 'م ن'],
        optionsHa: ['ق ط ب ج د', 'ا و ي', 'س ص ش', 'م ن'],
        correctIndex: 0,
        explanation: 'Qalqalah letters are gathered in the phrase قُطْبُ جَدٍّ.',
      },
    ],
  },
];
