import { useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Headphones,
  MessageSquare,
  Mic,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import heroBannerImg from '../../assets/images/lp_hero_banner_1798721934661.jpg';
import aiMentorImg from '../../assets/images/lp_ai_mentor_avatar_1798721934735.jpg';
import arabicAcademyImg from '../../assets/images/lp_arabic_academy_1798721936312.jpg';
import englishAcademyImg from '../../assets/images/lp_english_academy_1798721935447.jpg';
import careerRoadmapImg from '../../assets/images/lp_career_roadmap_1798721936258.jpg';
import { CAREER_PATHS } from '../data/curriculum';
import { useLinguaPath } from '../context/LinguaPathContext';
import type { TeacherMode } from '../types';

function ProgressRing({ value, color, label }: { value: number; color: string; label: string }) {
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(100, value)) / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-24 w-24">
        <svg className="h-24 w-24 -rotate-90" viewBox="0 0 88 88">
          <circle cx="44" cy="44" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="8" />
          <circle
            cx="44"
            cy="44"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-700"
          />
        </svg>
        <span className="font-mono-num absolute inset-0 flex items-center justify-center text-lg font-extrabold text-[#0A1D47]">
          {value}%
        </span>
      </div>
      <span className="mt-1.5 text-center text-xs font-bold text-[#0A1D47]">{label}</span>
    </div>
  );
}

export function HomeDashboardView() {
  const {
    state,
    setRoute,
    openAiTeacher,
    openSpeakingCoach,
    updateProfile,
    arabicProgressPct,
    englishProgressPct,
    earnedBadges,
    dailyChallenges,
  } = useLinguaPath();

  const [mentorMode, setMentorMode] = useState<TeacherMode>('bilingual');
  const [practiceLang, setPracticeLang] = useState<'ar' | 'en'>('ar');
  const [selectedCareer, setSelectedCareer] = useState<string>(state.profile.careerGoal || CAREER_PATHS[0].label);

  const isArUi = state.uiLang === 'ar';
  const displayName = state.profile.fullName === 'Guest Learner' ? 'Learner' : state.profile.fullName.split(' ')[0];
  const challengesDone = state.completedChallenges.length;
  const challengesTotal = dailyChallenges.length;
  const challengePct = Math.min(100, Math.round((challengesDone / challengesTotal) * 100));
  const earnedBadgeCount = earnedBadges.filter((b) => b.earned).length;
  const liveRoomsCount = state.rooms.filter((r) => r.isLive).length;

  return (
    <div className="qt-animate-in space-y-5 pb-6">
      {/* Top Grid: Hero + AI Mentor */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-[#0A1D47] shadow-lg xl:col-span-8 min-h-[290px] flex flex-col justify-between">
          <img
            src={heroBannerImg}
            alt="Students communicating in Arabic and English with LINGUAPATH AI"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#06122E]/95 via-[#0A1D47]/80 to-[#0A1D47]/25 rtl:bg-gradient-to-l" />

          <div className="relative z-10 max-w-xl p-6 sm:p-8 flex flex-col h-full justify-between gap-6">
            <div>
              <h1 className="text-2xl sm:text-4xl font-extrabold leading-[1.12] tracking-tight text-white">
                {isArUi ? (
                  <span className="font-arabic">أَتْقِنِ العَرَبِيَّةَ وَالإِنْجِلِيزِيَّةَ. تَوَاصَلْ بِثِقَةٍ.</span>
                ) : (
                  <>
                    MASTER <span className="text-[#FACC15]">ARABIC</span>
                    <br />
                    <span className="text-[#FACC15]">AND ENGLISH.</span>
                    <br />
                    COMMUNICATE WITH
                    <br />
                    CONFIDENCE.
                  </>
                )}
              </h1>
              <p className="mt-3 max-w-md text-sm sm:text-base font-medium leading-relaxed text-slate-100/95">
                {isArUi
                  ? 'تعلّم وتحدّث واستمع وتفاعل مع معلمين أذكياء ومتعلمين آخرين. رحلتك نحو الطلاقة تبدأ من هنا.'
                  : 'Learn, speak, listen, and interact with intelligent AI teachers and language learners. Your journey to fluency starts here.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setRoute('settings')}
                className="inline-flex items-center gap-2 rounded-full bg-[#FACC15] px-5 py-2.5 text-sm font-extrabold text-[#06122E] shadow-md transition hover:bg-[#FDE047] active:scale-[0.98]"
              >
                <span>{isArUi ? 'ابدأ التعلّم مجاناً' : 'Start Learning Free'}</span>
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </button>
              <button
                type="button"
                onClick={() => setRoute('arabic')}
                className="rounded-full bg-white/15 px-4 py-2 text-xs sm:text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/25"
              >
                {isArUi ? 'أكاديمية العربية' : 'Explore Arabic Academy'}
              </button>
              <button
                type="button"
                onClick={() => setRoute('english')}
                className="rounded-full bg-white/15 px-4 py-2 text-xs sm:text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/25"
              >
                {isArUi ? 'أكاديمية الإنجليزية' : 'Explore English Academy'}
              </button>
              <button
                type="button"
                onClick={() => openSpeakingCoach('ar')}
                className="rounded-full bg-emerald-600/90 px-4 py-2 text-xs sm:text-sm font-semibold text-white transition hover:bg-emerald-500"
              >
                {isArUi ? 'تدرّب على التحدث' : 'Practise Speaking'}
              </button>
            </div>
          </div>
        </section>

        {/* Right Column Card 1: Your AI Mentor */}
        <section className="rounded-3xl border border-emerald-200/80 bg-white p-5 shadow-sm flex flex-col justify-between xl:col-span-4">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={aiMentorImg}
                  alt="AI Mentor avatar"
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-2xl object-cover ring-2 ring-blue-100"
                />
                <div>
                  <h2 className="text-base font-extrabold text-[#0A1D47]">
                    {isArUi ? 'مرشدك الذكي' : 'Your AI Mentor'}
                  </h2>
                  <p className="text-xs font-medium text-slate-500">
                    {isArUi ? 'جاهز لإرشادك دائماً' : 'Always here to guide you!'}
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold text-emerald-700">
                {isArUi ? 'متاح' : 'Ready'}
              </span>
            </div>

            <div className="mt-4 rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 text-sm leading-relaxed text-[#0A1D47]">
              {isArUi ? (
                <p className="font-arabic text-base">
                  أهلاً {displayName}! ماذا تود أن تتعلم اليوم؟ العربية أم الإنجليزية أم كليهما؟
                </p>
              ) : (
                <p>
                  Hello <span className="font-bold">{displayName}</span>! What do you want to practise today — Arabic, English, or both?
                </p>
              )}
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-2">
              {([
                { id: 'arabic', label: isArUi ? 'العربية' : 'Arabic' },
                { id: 'english', label: isArUi ? 'الإنجليزية' : 'English' },
                { id: 'bilingual', label: isArUi ? 'معاً' : 'Both' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMentorMode(opt.id)}
                  className={`rounded-xl border px-2 py-2 text-xs font-bold transition ${
                    mentorMode === opt.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 shadow-xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => openAiTeacher(mentorMode)}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1D4ED8] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 active:scale-[0.98]"
          >
            <Mic className="h-4 w-4" />
            <span>{isArUi ? 'تحدث مع المرشد الذكي' : 'Speak to AI Mentor'}</span>
          </button>
        </section>
      </div>

      {/* Middle Row: 4 Academy / Community Cards + Right Practice Speaking Card */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:col-span-8">
          {/* Arabic Academy */}
          <article className="flex flex-col overflow-hidden rounded-3xl border border-emerald-200/80 bg-emerald-50/60 shadow-xs transition hover:shadow-md">
            <div className="relative h-28 w-full overflow-hidden bg-emerald-900">
              <img
                src={arabicAcademyImg}
                alt="Arabic Academy"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex flex-1 flex-col justify-between p-4 text-center">
              <div>
                <h3 className="text-base font-extrabold text-[#0A1D47]">
                  {isArUi ? 'أكاديمية العربية' : 'Arabic Academy'}
                </h3>
                <p className="mt-1 text-xs font-medium text-slate-600">
                  Grammar · Speaking · Listening · Writing
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoute('arabic')}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#15803D] px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-800"
              >
                <span>{isArUi ? 'ابدأ التعلّم' : 'Start Learning'}</span>
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </button>
            </div>
          </article>

          {/* English Academy */}
          <article className="flex flex-col overflow-hidden rounded-3xl border border-blue-200/80 bg-blue-50/60 shadow-xs transition hover:shadow-md">
            <div className="relative h-28 w-full overflow-hidden bg-blue-900">
              <img
                src={englishAcademyImg}
                alt="English Academy"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex flex-1 flex-col justify-between p-4 text-center">
              <div>
                <h3 className="text-base font-extrabold text-[#0A1D47]">
                  {isArUi ? 'أكاديمية الإنجليزية' : 'English Academy'}
                </h3>
                <p className="mt-1 text-xs font-medium text-slate-600">
                  Grammar · Speaking · Listening · Writing
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoute('english')}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#1D4ED8] px-3 py-2 text-xs font-bold text-white transition hover:bg-blue-800"
              >
                <span>{isArUi ? 'ابدأ التعلّم' : 'Start Learning'}</span>
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </button>
            </div>
          </article>

          {/* Live Audio Rooms */}
          <article className="flex flex-col justify-between rounded-3xl border border-indigo-200/80 bg-indigo-50/70 p-4 text-center shadow-xs transition hover:shadow-md">
            <div className="flex flex-col items-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
                <Headphones className="h-7 w-7" />
              </div>
              <h3 className="mt-3 text-base font-extrabold text-[#0A1D47]">
                {isArUi ? 'غرف الصوت المباشرة' : 'Live Audio Rooms'}
              </h3>
              <p className="mt-1 text-xs font-medium text-slate-600">
                Join Arabic &amp; English conversations · {liveRoomsCount} live now
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRoute('audio-rooms')}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-indigo-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-indigo-800"
            >
              <span>{isArUi ? 'انضم للغرفة' : 'Join Room'}</span>
              <Mic className="h-3.5 w-3.5" />
            </button>
          </article>

          {/* Discussions */}
          <article className="flex flex-col justify-between rounded-3xl border border-amber-200/80 bg-amber-50/70 p-4 text-center shadow-xs transition hover:shadow-md">
            <div className="flex flex-col items-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-sm">
                <MessageSquare className="h-7 w-7" />
              </div>
              <h3 className="mt-3 text-base font-extrabold text-[#0A1D47]">
                {isArUi ? 'النقاشات' : 'Discussions'}
              </h3>
              <p className="mt-1 text-xs font-medium text-slate-600">
                Ask · Share · Learn · {state.discussions.length} active topics
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRoute('discussions')}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-amber-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-amber-700"
            >
              <span>{isArUi ? 'انضم للنقاش' : 'Join Discussion'}</span>
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </button>
          </article>
        </div>

        {/* Right Column Card 2: Practice Speaking (Dark Navy) */}
        <section className="rounded-3xl bg-gradient-to-b from-[#0A1D47] to-[#06122E] p-5 text-white shadow-lg flex flex-col justify-between xl:col-span-4">
          <div>
            <div className="flex items-center gap-2">
              <Mic className="h-4 w-4 text-sky-400" />
              <h2 className="text-base font-extrabold">
                {isArUi ? 'تدرّب على التحدث' : 'Practice Speaking'}
              </h2>
            </div>

            <div className="mt-3 grid grid-cols-2 rounded-full bg-white/10 p-1">
              <button
                type="button"
                onClick={() => setPracticeLang('ar')}
                className={`rounded-full py-1.5 text-xs font-bold transition ${
                  practiceLang === 'ar' ? 'bg-[#16A34A] text-white' : 'text-slate-200 hover:text-white'
                }`}
              >
                {isArUi ? 'العربية' : 'Arabic'}
              </button>
              <button
                type="button"
                onClick={() => setPracticeLang('en')}
                className={`rounded-full py-1.5 text-xs font-bold transition ${
                  practiceLang === 'en' ? 'bg-[#1D4ED8] text-white' : 'text-slate-200 hover:text-white'
                }`}
              >
                {isArUi ? 'الإنجليزية' : 'English'}
              </button>
            </div>
          </div>

          <div className="my-5 flex flex-col items-center">
            <button
              type="button"
              onClick={() => openSpeakingCoach(practiceLang)}
              aria-label="Start speaking practice"
              className="group relative flex h-20 w-20 items-center justify-center rounded-full bg-[#1D4ED8] text-white shadow-[0_0_0_8px_rgba(59,130,246,0.22)] transition hover:scale-105 hover:bg-blue-500 active:scale-95"
            >
              <Mic className="h-9 w-9" />
            </button>
            <p className="mt-4 text-sm font-bold text-white">
              {isArUi ? 'اضغط للتحدث' : 'Tap to Speak'}
            </p>
            <p className="mt-0.5 text-xs text-slate-300">
              {isArUi ? 'احصل على تصحيح فوري ونصائح نطق' : 'Get transcription feedback & corrections'}
            </p>
          </div>
        </section>
      </div>

      {/* Bottom Row: Career Path / AI Plan + Learning Progress + Daily Challenge */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Discover Your Career Path */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm xl:col-span-4 flex flex-col justify-between">
          <div className="relative h-28 w-full overflow-hidden">
            <img
              src={careerRoadmapImg}
              alt="Bilingual career roadmap"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-white via-white/30 to-transparent" />
          </div>
          <div className="p-5 pt-0 flex flex-1 flex-col justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-[#0A1D47]">
                {isArUi ? 'اكتشف مسارك المهني' : 'Discover Your Career Path'}
              </h2>
              <p className="text-xs font-medium text-slate-600">
                Build an adaptive 30–365 day Arabic &amp; English learning roadmap.
              </p>

              <select
                value={selectedCareer}
                onChange={(e) => {
                  setSelectedCareer(e.target.value);
                  updateProfile({ careerGoal: e.target.value });
                }}
                aria-label="Select a career path"
                className="mt-3 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0A1D47] focus:border-blue-500"
              >
                {CAREER_PATHS.map((c) => (
                  <option key={c.id} value={c.label}>
                    {c.label}
                  </option>
                ))}
              </select>

              <ul className="mt-3 space-y-1.5 text-xs font-medium text-slate-700">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span>Personalized bilingual roadmap</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span>Required speaking &amp; writing steps</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span>Adaptive schedule matched to your level</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => setRoute('progress')}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#15803D] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-800"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isArUi ? 'استكشف المسار' : 'Explore Career Plan'}</span>
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </button>
          </div>
        </section>

        {/* Your Learning Progress */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#0A1D47]">
                {isArUi ? 'تقدّمك الدراسي' : 'Your Learning Progress'}
              </h2>
              <span className="font-mono-num text-xs font-bold text-blue-700">{state.xp} XP</span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 items-center">
              <div className="flex justify-around col-span-2 sm:col-span-2 gap-2">
                <ProgressRing value={arabicProgressPct} color="#16A34A" label={isArUi ? 'العربية' : 'Arabic Progress'} />
                <ProgressRing value={englishProgressPct} color="#1D4ED8" label={isArUi ? 'الإنجليزية' : 'English Progress'} />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center">
              <div>
                <Star className="mx-auto h-4 w-4 text-amber-500" />
                <div className="font-mono-num mt-0.5 text-sm font-extrabold text-[#0A1D47]">{state.streakDays} Days</div>
                <div className="text-[11px] font-medium text-slate-500">Streak</div>
              </div>
              <div>
                <Trophy className="mx-auto h-4 w-4 text-blue-600" />
                <div className="font-mono-num mt-0.5 text-sm font-extrabold text-[#0A1D47]">{state.completedLessons.length}</div>
                <div className="text-[11px] font-medium text-slate-500">Lessons</div>
              </div>
              <div>
                <Award className="mx-auto h-4 w-4 text-emerald-600" />
                <div className="font-mono-num mt-0.5 text-sm font-extrabold text-[#0A1D47]">{earnedBadgeCount} Badges</div>
                <div className="text-[11px] font-medium text-slate-500">Earned</div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setRoute('progress')}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-blue-50 px-4 py-2.5 text-xs font-bold text-[#1D4ED8] transition hover:bg-blue-100"
          >
            <span>{isArUi ? 'عرض التقرير المفصّل' : 'View Detailed Report'}</span>
            <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
          </button>
        </section>

        {/* Daily Challenge */}
        <section className="rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 to-white p-5 shadow-sm xl:col-span-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarCheck className="h-5 w-5 text-emerald-700" />
                <h2 className="text-lg font-extrabold text-[#0A1D47]">
                  {isArUi ? 'التحدي اليومي' : 'Daily Challenge'}
                </h2>
              </div>
              <span className="font-mono-num text-sm font-extrabold text-emerald-700">
                {challengesDone} / {challengesTotal}
              </span>
            </div>

            <p className="mt-2 text-sm text-slate-700 leading-relaxed">
              Learn 5 new English &amp; Arabic words, finish one short grammar quiz, and record a speaking clip today.
            </p>

            <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-emerald-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#16A34A] to-emerald-500 transition-all duration-500"
                style={{ width: `${challengePct}%` }}
              />
            </div>

            <div className="mt-3 space-y-1.5">
              {dailyChallenges.slice(0, 3).map((task) => {
                const done = state.completedChallenges.includes(task.id);
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => setRoute(task.targetRoute)}
                    className="flex w-full items-center justify-between rounded-xl px-2 py-1.5 text-left text-xs transition hover:bg-emerald-100/60"
                  >
                    <span className={done ? 'font-semibold text-emerald-800 line-through' : 'font-semibold text-slate-800'}>
                      {task.title}
                    </span>
                    <span className="font-mono-num font-bold text-emerald-700">+{task.xp} XP</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setRoute('vocabulary')}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#15803D] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-800"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>{isArUi ? 'ابدأ التحدي' : 'Start Challenge'}</span>
            <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
          </button>
        </section>
      </div>
    </div>
  );
}
