import { useMemo, useState } from 'react';
import { CheckCircle2, Search, Volume2 } from 'lucide-react';
import { ARABIC_VOCAB_CATEGORIES, ENGLISH_VOCAB_CATEGORIES } from '../data/curriculum';
import { useLinguaPath } from '../context/LinguaPathContext';
import { speakText } from '../lib/lpApi';

export function VocabularyView() {
  const { state, allVocab, toggleVocabLearned, completeChallenge } = useLinguaPath();
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const [category, setCategory] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);

  const categories = lang === 'ar' ? ARABIC_VOCAB_CATEGORIES : ENGLISH_VOCAB_CATEGORIES;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allVocab.filter((item) => {
      if (item.language !== lang) return false;
      if (category !== 'All' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.word.toLowerCase().includes(q) ||
        item.englishMeaning.toLowerCase().includes(q) ||
        item.hausaMeaning.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [allVocab, lang, category, search]);

  const learnedCountForLang = allVocab.filter(
    (v) => v.language === lang && state.learnedVocabIds.includes(v.id)
  ).length;

  const handleToggle = (id: string) => {
    toggleVocabLearned(id);
    if (learnedCountForLang + 1 >= 5) {
      completeChallenge(lang === 'ar' ? 'dc-ar-words' : 'dc-en-words', 40);
    }
  };

  const handlePlay = async (id: string, text: string, slow = false) => {
    setPlayingId(id);
    await speakText({ text, lang, accent: state.profile.englishModel, slow });
    setPlayingId(null);
  };

  return (
    <div className="qt-animate-in space-y-5 pb-8">
      <header className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0A1D47]">Bilingual Vocabulary Builder</h1>
          <p className="mt-1 text-sm text-slate-600">
            Vowelized Arabic words, English expressions, optional Hausa meanings, audio, and real examples ·{' '}
            <strong className="text-emerald-700">{learnedCountForLang} mastered</strong> in {lang === 'ar' ? 'Arabic' : 'English'}.
          </p>
        </div>

        <div className="flex rounded-full bg-slate-100 p-1 self-start">
          <button
            type="button"
            onClick={() => {
              setLang('ar');
              setCategory('All');
            }}
            className={`rounded-full px-5 py-2 text-xs font-bold transition ${
              lang === 'ar' ? 'bg-[#15803D] text-white shadow-xs' : 'text-slate-700 hover:text-[#0A1D47]'
            }`}
          >
            Arabic Vocabulary
          </button>
          <button
            type="button"
            onClick={() => {
              setLang('en');
              setCategory('All');
            }}
            className={`rounded-full px-5 py-2 text-xs font-bold transition ${
              lang === 'en' ? 'bg-[#1D4ED8] text-white shadow-xs' : 'text-slate-700 hover:text-[#0A1D47]'
            }`}
          >
            English Vocabulary
          </button>
        </div>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search word, English meaning, Hausa meaning, or category..."
            className="w-full rounded-2xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-[#0A1D47]"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter vocabulary by category"
          className="rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0A1D47]"
        >
          <option value="All">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((item) => {
          const learned = state.learnedVocabIds.includes(item.id);
          return (
            <article
              key={item.id}
              className={`flex flex-col justify-between rounded-3xl border bg-white p-5 shadow-xs transition ${
                learned ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold text-blue-700">{item.category}</span>
                  <button
                    type="button"
                    onClick={() => handleToggle(item.id)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                      learned ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-800'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{learned ? 'Learned' : 'Mark Learned'}</span>
                  </button>
                </div>

                <div
                  dir={lang === 'ar' ? 'rtl' : 'ltr'}
                  className={`mt-2 text-2xl font-extrabold text-[#0A1D47] ${lang === 'ar' ? 'font-arabic text-3xl' : ''}`}
                >
                  {item.vowelized || item.word}
                </div>
                <div className="text-xs font-semibold text-slate-500">{item.pronunciation}</div>

                <div className="mt-3 space-y-1 text-sm">
                  <p className="text-slate-800">
                    <span className="font-bold text-[#0A1D47]">English:</span> {item.englishMeaning}
                  </p>
                  <p className="text-slate-700">
                    <span className="font-bold text-emerald-700">Hausa:</span> {item.hausaMeaning}
                  </p>
                </div>

                <div className="mt-3 rounded-2xl bg-slate-50 p-3">
                  <p dir={lang === 'ar' ? 'rtl' : 'ltr'} className={`text-sm font-bold text-[#0A1D47] ${lang === 'ar' ? 'font-arabic text-lg leading-loose' : ''}`}>
                    {item.exampleSentence}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">{item.exampleTranslation}</p>
                </div>

                <p className="mt-2.5 text-xs text-slate-500">{item.usageNote}</p>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePlay(item.id, item.vowelized || item.word, false)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3.5 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>{playingId === item.id ? 'Playing...' : 'Pronounce'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePlay(`${item.id}-s`, item.vowelized || item.word, true)}
                  className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                >
                  Slow
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No vocabulary items matched your filter. Try clearing your search.
        </div>
      )}
    </div>
  );
}
