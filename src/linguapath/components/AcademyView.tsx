import { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Headphones,
  Loader2,
  Mic,
  PenTool,
  Play,
  Volume2,
} from 'lucide-react';
import {
  ARABIC_ALPHABET,
  LISTENING_LESSONS,
  PLACEMENT_QUESTIONS,
  SPEAKING_SCENARIOS,
} from '../data/curriculum';
import { useLinguaPath } from '../context/LinguaPathContext';
import { evaluateWriting, speakText } from '../lib/lpApi';
import { PROFICIENCY_LEVELS, type GrammarLesson, type WritingFeedbackResult } from '../types';
import { ArabicKeyboard } from './ArabicKeyboard';

interface AcademyViewProps {
  language: 'ar' | 'en';
}

type AcademyTab = 'grammar' | 'speaking' | 'listening' | 'reading-writing' | 'placement';

export function AcademyView({ language }: AcademyViewProps) {
  const {
    state,
    allArabicLessons,
    allEnglishLessons,
    toggleLessonComplete,
    updateProfile,
    openSpeakingCoach,
    completeChallenge,
    showToast,
  } = useLinguaPath();

  const isArabic = language === 'ar';
  const lessons = isArabic ? allArabicLessons : allEnglishLessons;
  const listeningList = LISTENING_LESSONS.filter((l) => l.language === language);
  const speakingList = SPEAKING_SCENARIOS.filter((s) => s.language === language);
  const placementList = PLACEMENT_QUESTIONS.filter((q) => q.language === language);

  const [tab, setTab] = useState<AcademyTab>('grammar');
  const [selectedLesson, setSelectedLesson] = useState<GrammarLesson>(lessons[0]);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [playingKey, setPlayingKey] = useState<string | null>(null);

  // Listening & dictation state
  const [dictationInputs, setDictationInputs] = useState<Record<string, string>>({});
  const [dictationFeedback, setDictationFeedback] = useState<Record<string, string>>({});

  // Writing coach state
  const [writingTask, setWritingTask] = useState(isArabic ? 'Short paragraph (فقرة قصيرة)' : 'Formal Email');
  const [writingText, setWritingText] = useState('');
  const [showKeyboard, setShowKeyboard] = useState(isArabic);
  const [writingLoading, setWritingLoading] = useState(false);
  const [writingResult, setWritingResult] = useState<WritingFeedbackResult | null>(null);

  // Placement test state
  const [placementAnswers, setPlacementAnswers] = useState<Record<string, number>>({});
  const [placementLevelResult, setPlacementLevelResult] = useState<string | null>(null);

  const currentLesson = lessons.find((l) => l.id === selectedLesson?.id) ?? lessons[0];
  const isLessonDone = currentLesson ? state.completedLessons.includes(currentLesson.id) : false;

  const handlePlay = async (key: string, text: string, slow = false) => {
    setPlayingKey(key);
    await speakText({ text, lang: language, accent: state.profile.englishModel, slow });
    setPlayingKey(null);
  };

  const handleCheckDictation = (id: string, target: string) => {
    const guess = (dictationInputs[id] || '').trim().toLowerCase().replace(/[.,!?؟]/g, '');
    const expected = target.trim().toLowerCase().replace(/[.,!?؟]/g, '');
    if (!guess) {
      setDictationFeedback((p) => ({ ...p, [id]: 'Type what you heard first.' }));
      return;
    }
    if (guess === expected || expected.includes(guess) && guess.length > expected.length * 0.65) {
      setDictationFeedback((p) => ({ ...p, [id]: 'Great ear! Your dictation matches closely.' }));
    } else {
      setDictationFeedback((p) => ({ ...p, [id]: `Almost there! Compare carefully: "${target}"` }));
    }
  };

  const handleEvaluateWriting = async () => {
    if (writingText.trim().length < 6) {
      showToast('Please write at least a short sentence first.', 'info');
      return;
    }
    setWritingLoading(true);
    try {
      const res = await evaluateWriting({
        text: writingText,
        targetLanguage: language,
        taskType: writingTask,
        explainLanguage: state.profile.explainLanguage,
      });
      setWritingResult(res);
      completeChallenge('dc-write', 45);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to review writing right now.', 'error');
    } finally {
      setWritingLoading(false);
    }
  };

  const handleSubmitPlacement = () => {
    let score = 0;
    let maxScore = 0;
    placementList.forEach((q) => {
      maxScore += q.levelWeight;
      if (placementAnswers[q.id] === q.correctIndex) score += q.levelWeight;
    });
    const ratio = maxScore > 0 ? score / maxScore : 0;
    const idx = Math.min(PROFICIENCY_LEVELS.length - 1, Math.floor(ratio * PROFICIENCY_LEVELS.length));
    const level = PROFICIENCY_LEVELS[idx];
    setPlacementLevelResult(level);
    updateProfile(isArabic ? { arabicLevel: level } : { englishLevel: level });
    showToast(`Placement saved: ${isArabic ? 'Arabic' : 'English'} → ${level}`);
  };

  const tabs: { id: AcademyTab; label: string; icon: typeof BookOpen }[] = [
    { id: 'grammar', label: isArabic ? 'Grammar (القواعد)' : 'Grammar', icon: BookOpen },
    { id: 'speaking', label: isArabic ? 'Speaking (المحادثة)' : 'Speaking', icon: Mic },
    { id: 'listening', label: isArabic ? 'Listening (الاستماع)' : 'Listening', icon: Headphones },
    { id: 'reading-writing', label: isArabic ? 'Reading & Writing' : 'Writing Studio', icon: PenTool },
    { id: 'placement', label: 'Placement Test', icon: ClipboardCheck },
  ];

  const explainText =
    state.profile.explainLanguage === 'ha'
      ? currentLesson?.explanationHa
      : state.profile.explainLanguage === 'ar'
        ? currentLesson?.explanationAr
        : currentLesson?.explanationEn;

  return (
    <div className="qt-animate-in space-y-5 pb-8">
      {/* Header */}
      <header
        className={`rounded-3xl p-6 text-white shadow-md ${
          isArabic
            ? 'bg-gradient-to-r from-[#064E3B] via-[#0B5D3B] to-[#0A1D47]'
            : 'bg-gradient-to-r from-[#0A1D47] via-[#123175] to-[#1D4ED8]'
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-200">
              {isArabic ? 'أكاديمية اللغة العربية' : 'English Communication Academy'}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold">
              {isArabic ? 'AI Arabic Language Academy' : 'AI English Communication Academy'}
            </h1>
            <p className="mt-1 text-sm text-white/85">
              Current level:{' '}
              <strong className="text-[#FACC15]">
                {isArabic ? state.profile.arabicLevel : state.profile.englishLevel}
              </strong>{' '}
              · {lessons.length} structured lessons · Explanations in{' '}
              {state.profile.explainLanguage === 'ha' ? 'Hausa' : state.profile.explainLanguage === 'ar' ? 'Arabic' : 'English'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openSpeakingCoach(language)}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#FACC15] px-5 py-2.5 text-xs font-extrabold text-[#06122E] transition hover:bg-[#FDE047]"
          >
            <Mic className="h-4 w-4" />
            <span>Practice Speaking Now</span>
          </button>
        </div>

        {/* Sub-navigation tabs */}
        <div className="mt-5 flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                  tab === t.id
                    ? 'bg-white text-[#0A1D47] shadow-sm'
                    : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* GRAMMAR TAB */}
      {tab === 'grammar' && currentLesson && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <aside className="rounded-3xl border border-slate-200 bg-white p-3 shadow-xs lg:col-span-4 max-h-[680px] overflow-y-auto space-y-1">
            {lessons.map((lesson) => {
              const done = state.completedLessons.includes(lesson.id);
              const active = lesson.id === currentLesson.id;
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => {
                    setSelectedLesson(lesson);
                    setQuizAnswers({});
                  }}
                  className={`flex w-full items-start gap-2.5 rounded-2xl p-3 text-left transition ${
                    active ? 'bg-blue-50 text-[#0A1D47] ring-1 ring-blue-300' : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      done ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {done ? '✓' : lesson.order}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className={`truncate text-sm font-bold ${isArabic ? 'font-arabic text-base' : ''}`}>
                      {lesson.title}
                    </div>
                    <div className="truncate text-xs text-slate-500">
                      {lesson.subtitle} · {lesson.level}
                    </div>
                  </div>
                </button>
              );
            })}
          </aside>

          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-8 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-bold text-emerald-700">
                  Lesson {currentLesson.order} · {currentLesson.level}
                </p>
                <h2 className={`mt-1 text-2xl font-extrabold text-[#0A1D47] ${isArabic ? 'font-arabic text-3xl' : ''}`}>
                  {currentLesson.title}
                </h2>
                <p className="text-sm font-medium text-slate-500">{currentLesson.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => toggleLessonComplete(currentLesson.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                  isLessonDone
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-[#15803D] text-white hover:bg-emerald-800'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{isLessonDone ? 'Completed' : 'Mark Complete'}</span>
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-800" dir={state.profile.explainLanguage === 'ar' ? 'rtl' : 'ltr'}>
              <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">
                Explanation ({state.profile.explainLanguage === 'ha' ? 'Hausa' : state.profile.explainLanguage === 'ar' ? 'Arabic' : 'English'})
              </p>
              <p className={state.profile.explainLanguage === 'ar' ? 'font-arabic text-lg leading-loose' : ''}>
                {explainText}
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-[#0A1D47]">Examples &amp; Audio</h3>
              {currentLesson.examples.map((ex, idx) => (
                <div key={idx} className="rounded-2xl border border-slate-200 p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div
                      dir={isArabic ? 'rtl' : 'ltr'}
                      className={`text-lg font-bold text-[#0A1D47] ${isArabic ? 'font-arabic text-2xl' : ''}`}
                    >
                      {ex.target}
                    </div>
                    {ex.transliteration && <div className="text-xs font-semibold text-blue-700">{ex.transliteration}</div>}
                    <div className="text-xs text-slate-600">{ex.translation}</div>
                    {ex.note && <div className="mt-1 text-xs text-slate-500">{ex.note}</div>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handlePlay(`ex-${idx}-norm`, ex.target, false)}
                      className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>{playingKey === `ex-${idx}-norm` ? 'Playing' : 'Listen'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePlay(`ex-${idx}-slow`, ex.target, true)}
                      className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                    >
                      Slow
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {currentLesson.quiz.length > 0 && (
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <h3 className="text-sm font-extrabold text-[#0A1D47]">Quick Check Quiz</h3>
                {currentLesson.quiz.map((q) => {
                  const chosen = quizAnswers[q.id];
                  const answered = chosen !== undefined;
                  const correct = chosen === q.correctIndex;
                  return (
                    <div key={q.id} className="rounded-2xl bg-slate-50 p-4 space-y-2.5">
                      <p className="text-sm font-bold text-[#0A1D47]">{q.question}</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {q.options.map((opt, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setQuizAnswers((p) => ({ ...p, [q.id]: idx }));
                              if (idx === q.correctIndex) completeChallenge('dc-grammar', 35);
                            }}
                            className={`rounded-xl border px-3 py-2 text-left text-sm font-medium transition ${
                              answered && idx === q.correctIndex
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-900 font-bold'
                                : answered && idx === chosen && !correct
                                  ? 'border-rose-400 bg-rose-50 text-rose-800'
                                  : 'border-slate-200 bg-white hover:border-blue-400'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      {answered && (
                        <p className={`text-xs font-semibold ${correct ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {correct ? 'Correct! ' : 'Not quite. '} {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SPEAKING TAB */}
      {tab === 'speaking' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {speakingList.map((sc) => (
            <article key={sc.id} className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
              <div>
                <p className="text-xs font-bold text-blue-700">
                  {sc.category} · {sc.level}
                </p>
                <h3 className="mt-1 text-lg font-extrabold text-[#0A1D47]">{sc.title}</h3>
                <p className="mt-1 text-xs text-slate-600">{sc.prompt}</p>
                <div className="mt-3 rounded-2xl bg-slate-50 p-3">
                  <p dir={isArabic ? 'rtl' : 'ltr'} className={`text-sm font-bold text-[#0A1D47] ${isArabic ? 'font-arabic text-lg leading-loose' : ''}`}>
                    {sc.samplePhrase}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{sc.sampleTranslation}</p>
                </div>
                <p className="mt-3 text-[11px] font-semibold text-slate-500">
                  Key phrases: {sc.keyExpressions.join(' · ')}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handlePlay(`sp-${sc.id}`, sc.samplePhrase, false)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Listen</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePlay(`sp-slow-${sc.id}`, sc.samplePhrase, true)}
                  className="rounded-full bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
                >
                  Slow
                </button>
                <button
                  type="button"
                  onClick={() => openSpeakingCoach(language)}
                  className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span>Practice</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* LISTENING & DICTATION TAB */}
      {tab === 'listening' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {listeningList.map((item) => (
            <article key={item.id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div>
                <p className="text-xs font-bold text-emerald-700">
                  {item.level} · {item.accentOrDialect}
                </p>
                <h3 className={`mt-1 text-xl font-extrabold text-[#0A1D47] ${isArabic ? 'font-arabic text-2xl' : ''}`}>
                  {item.title}
                </h3>
                <p className="mt-1 text-xs text-slate-600">{item.scenario}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handlePlay(`lst-n-${item.id}`, item.transcript, false)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>Normal Speed</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePlay(`lst-s-${item.id}`, item.transcript, true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-200"
                >
                  <span>Slow Audio (Beginner)</span>
                </button>
              </div>

              <details className="rounded-2xl bg-slate-50 p-3 text-sm">
                <summary className="cursor-pointer text-xs font-bold text-blue-700">
                  Show / Hide Transcript &amp; Translation
                </summary>
                <p dir={isArabic ? 'rtl' : 'ltr'} className={`mt-2 font-bold text-[#0A1D47] ${isArabic ? 'font-arabic text-lg leading-loose' : ''}`}>
                  {item.transcript}
                </p>
                <p className="mt-1 text-xs text-slate-600">{item.translation}</p>
              </details>

              <div className="space-y-2 border-t border-slate-100 pt-3">
                <label className="block text-xs font-bold text-[#0A1D47]">
                  Dictation Challenge — listen and type the key sentence:
                </label>
                <div className="flex gap-2">
                  <input
                    dir={isArabic ? 'rtl' : 'ltr'}
                    type="text"
                    value={dictationInputs[item.id] || ''}
                    onChange={(e) => setDictationInputs((p) => ({ ...p, [item.id]: e.target.value }))}
                    placeholder={isArabic ? 'اكتب ما سمعته هنا...' : 'Type what you heard...'}
                    className={`flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm ${isArabic ? 'font-arabic text-base' : ''}`}
                  />
                  <button
                    type="button"
                    onClick={() => handleCheckDictation(item.id, item.dictationTarget)}
                    className="rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                  >
                    Check
                  </button>
                </div>
                {dictationFeedback[item.id] && (
                  <p className="text-xs font-semibold text-blue-700">{dictationFeedback[item.id]}</p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* READING & WRITING TAB */}
      {tab === 'reading-writing' && (
        <div className="space-y-5">
          {isArabic && (
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-lg font-extrabold text-[#0A1D47]">Arabic Alphabet &amp; Letter Connections</h2>
              <p className="mt-0.5 text-xs text-slate-500">Tap any letter to hear its pronunciation in context.</p>
              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
                {ARABIC_ALPHABET.map((a) => (
                  <button
                    key={a.name}
                    type="button"
                    onClick={() => handlePlay(`alpha-${a.name}`, a.exampleWord, true)}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center transition hover:border-emerald-400 hover:bg-emerald-50"
                  >
                    <div className="font-arabic text-3xl font-bold text-[#0A1D47]">{a.letter}</div>
                    <div className="mt-0.5 text-[11px] font-bold text-emerald-700">{a.name}</div>
                    <div className="text-[10px] text-slate-500">
                      {a.initial} · {a.medial} · {a.final}
                    </div>
                    <div className="font-arabic mt-1 text-sm font-bold text-slate-800">{a.exampleWord}</div>
                    <div className="text-[10px] text-slate-500">{a.exampleMeaning}</div>
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#0A1D47]">
                  {isArabic ? 'Arabic Writing Studio + AI Feedback' : 'English Writing Studio + AI Feedback'}
                </h2>
                <p className="text-xs text-slate-500">
                  Practice sentences, paragraphs, essays, reports, or formal emails and receive instant corrections.
                </p>
              </div>
              <select
                value={writingTask}
                onChange={(e) => setWritingTask(e.target.value)}
                aria-label="Writing task type"
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-[#0A1D47]"
              >
                {(isArabic
                  ? ['Sentence construction', 'Short paragraph (فقرة قصيرة)', 'Short essay (مقال قصير)', 'Email message']
                  : ['Sentence writing', 'Paragraph', 'Essay', 'Formal Email', 'Informal Letter', 'Report']
                ).map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              dir={isArabic ? 'rtl' : 'ltr'}
              rows={5}
              value={writingText}
              onChange={(e) => setWritingText(e.target.value)}
              placeholder={
                isArabic
                  ? 'اكتب جملة أو فقرة بالعربية هنا أو استخدم لوحة المفاتيح أدناه...'
                  : 'Write your paragraph, email, or essay here...'
              }
              className={`w-full rounded-2xl border border-slate-300 p-4 text-sm text-[#0A1D47] focus:border-blue-500 ${
                isArabic ? 'font-arabic text-xl leading-loose' : ''
              }`}
            />

            {isArabic && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setShowKeyboard((s) => !s)}
                  className="text-xs font-bold text-emerald-700 hover:underline"
                >
                  {showKeyboard ? 'Hide Arabic Keyboard' : 'Show Arabic Keyboard'}
                </button>
                {showKeyboard && (
                  <ArabicKeyboard
                    onInsert={(ch) => setWritingText((t) => t + ch)}
                    onBackspace={() => setWritingText((t) => t.slice(0, -1))}
                    onClear={() => setWritingText('')}
                  />
                )}
              </div>
            )}

            <button
              type="button"
              disabled={writingLoading}
              onClick={handleEvaluateWriting}
              className="inline-flex items-center gap-2 rounded-full bg-[#1D4ED8] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800 disabled:opacity-60"
            >
              {writingLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{writingLoading ? 'Reviewing...' : 'Get AI Writing Feedback'}</span>
            </button>

            {writingResult && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-3">
                <h3 className="text-sm font-extrabold text-emerald-900">Revised Version</h3>
                <p dir={isArabic ? 'rtl' : 'ltr'} className={`rounded-xl bg-white p-3 text-sm font-bold text-[#0A1D47] ${isArabic ? 'font-arabic text-xl leading-loose' : ''}`}>
                  {writingResult.correctedText}
                </p>
                <p className="text-sm text-slate-800">{writingResult.overallFeedback}</p>
                {writingResult.grammarNotes.length > 0 && (
                  <div>
                    <div className="text-xs font-bold text-slate-700">Grammar Notes:</div>
                    <ul className="mt-1 list-disc pl-5 text-xs text-slate-700 space-y-1">
                      {writingResult.grammarNotes.map((note, idx) => (
                        <li key={idx}>{note}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {writingResult.vocabularyUpgrades.length > 0 && (
                  <div>
                    <div className="text-xs font-bold text-slate-700">Vocabulary Upgrades:</div>
                    <ul className="mt-1 list-disc pl-5 text-xs text-slate-700 space-y-1">
                      {writingResult.vocabularyUpgrades.map((v, idx) => (
                        <li key={idx}>{v}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="text-xs font-bold text-emerald-800">{writingResult.encouragement}</p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* PLACEMENT TEST TAB */}
      {tab === 'placement' && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
          <div>
            <h2 className="text-xl font-extrabold text-[#0A1D47]">
              {isArabic ? 'Arabic Placement Test' : 'English Placement Test'}
            </h2>
            <p className="text-sm text-slate-600">
              Answer these {placementList.length} short questions to calibrate your starting proficiency level independently.
            </p>
          </div>

          <div className="space-y-4">
            {placementList.map((q, idx) => (
              <div key={q.id} className="rounded-2xl bg-slate-50 p-4 space-y-2">
                <p className="text-sm font-bold text-[#0A1D47]">
                  {idx + 1}. {q.question}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {q.options.map((opt, optIdx) => (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => setPlacementAnswers((p) => ({ ...p, [q.id]: optIdx }))}
                      className={`rounded-xl border px-3 py-2 text-left text-sm transition ${
                        placementAnswers[q.id] === optIdx
                          ? 'border-blue-600 bg-blue-50 font-bold text-blue-900'
                          : 'border-slate-200 bg-white hover:border-blue-300'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handleSubmitPlacement}
              className="rounded-full bg-[#15803D] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-800"
            >
              Calculate My Level
            </button>
            {placementLevelResult && (
              <p className="text-sm font-extrabold text-emerald-700">
                Recommended Level Saved: {placementLevelResult}
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
