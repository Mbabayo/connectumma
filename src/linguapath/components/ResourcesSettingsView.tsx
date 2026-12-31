import { useState } from 'react';
import { BookOpen, LogIn, LogOut, MessageSquare, Save, Volume2 } from 'lucide-react';
import { CAREER_PATHS, EDUCATIONAL_ARTICLES, SAMPLE_CONVERSATIONS } from '../data/curriculum';
import { useLinguaPath } from '../context/LinguaPathContext';
import { speakText } from '../lib/lpApi';
import { PROFICIENCY_LEVELS, type ArabicDialect, type EnglishModel, type ExplainLang, type ProficiencyLevel } from '../types';

export function ResourcesView() {
  const { state, setRoute } = useLinguaPath();
  const [selectedArticleId, setSelectedArticleId] = useState(EDUCATIONAL_ARTICLES[0].id);
  const article = EDUCATIONAL_ARTICLES.find((a) => a.id === selectedArticleId) ?? EDUCATIONAL_ARTICLES[0];

  return (
    <div className="qt-animate-in space-y-6 pb-8">
      <header className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <h1 className="text-2xl font-extrabold text-[#0A1D47]">Public Learning Resources</h1>
        <p className="mt-1 text-sm text-slate-600">
          Browse bilingual study articles, sample dialogues, and core guides anytime — no account required.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <aside className="space-y-2.5 lg:col-span-4">
          {EDUCATIONAL_ARTICLES.map((art) => (
            <button
              key={art.id}
              type="button"
              onClick={() => setSelectedArticleId(art.id)}
              className={`w-full rounded-2xl border p-4 text-left transition ${
                art.id === article.id
                  ? 'border-blue-500 bg-blue-50 text-[#0A1D47]'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="text-[11px] font-bold text-emerald-700">
                {art.category} · {art.readTime}
              </div>
              <div className="mt-1 text-sm font-extrabold">{art.title}</div>
              <p className="mt-1 text-xs text-slate-600 line-clamp-2">{art.excerpt}</p>
            </button>
          ))}
        </aside>

        <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-8 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-blue-700">
            <BookOpen className="h-4 w-4" />
            <span>{article.category} · {article.readTime}</span>
          </div>
          <h2 className="text-2xl font-extrabold text-[#0A1D47]">{article.title}</h2>
          <div className="space-y-3 text-sm leading-relaxed text-slate-700">
            {article.content.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>
          <div className="pt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRoute('arabic')}
              className="rounded-full bg-[#15803D] px-4 py-2 text-xs font-bold text-white"
            >
              Explore Arabic Academy
            </button>
            <button
              type="button"
              onClick={() => setRoute('english')}
              className="rounded-full bg-[#1D4ED8] px-4 py-2 text-xs font-bold text-white"
            >
              Explore English Academy
            </button>
          </div>
        </article>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-[#0A1D47]">Sample Bilingual Conversations</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {SAMPLE_CONVERSATIONS.map((sc) => {
            const isAr = sc.language === 'ar';
            return (
              <article key={sc.id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-blue-700" />
                    <h3 className="text-base font-extrabold text-[#0A1D47]">{sc.title}</h3>
                  </div>
                  <span className="text-xs font-bold text-emerald-700">{sc.level}</span>
                </div>
                <div className="space-y-2">
                  {sc.turns.map((turn, i) => (
                    <div key={i} className="rounded-2xl bg-slate-50 p-3 text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <p dir={isAr ? 'rtl' : 'ltr'} className={`font-bold text-[#0A1D47] ${isAr ? 'font-arabic text-lg leading-loose' : ''}`}>
                          <span className="text-blue-700 mr-1">{turn.speaker}:</span> {turn.text}
                        </p>
                        <button
                          type="button"
                          aria-label="Play turn audio"
                          onClick={() =>
                            speakText({ text: turn.text, lang: sc.language, accent: state.profile.englishModel })
                          }
                          className="shrink-0 rounded-full bg-white p-1.5 text-blue-700 shadow-xs hover:bg-blue-50"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{turn.translation}</p>
                    </div>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function SettingsView() {
  const {
    state,
    updateProfile,
    setUiLang,
    isSignedIn,
    signInWithGoogle,
    signOutUser,
    setRoute,
    showToast,
  } = useLinguaPath();

  const [form, setForm] = useState(state.profile);

  const handleSave = () => {
    updateProfile({ ...form, isRegistered: true });
    showToast('Your personalized learning profile has been saved.');
  };

  return (
    <div className="qt-animate-in space-y-6 pb-8 max-w-4xl">
      <header className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0A1D47]">Personalized Profile &amp; Settings</h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure independent Arabic &amp; English levels, dialects, explanation language, and schedule.
          </p>
        </div>
        {isSignedIn ? (
          <button
            type="button"
            onClick={signOutUser}
            className="inline-flex items-center gap-2 self-start rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={signInWithGoogle}
            className="inline-flex items-center gap-2 self-start rounded-full bg-[#1D4ED8] px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
          >
            <LogIn className="h-4 w-4" />
            <span>Sign In with Google</span>
          </button>
        )}
      </header>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-xs font-bold text-slate-700">
            <span>Full Name</span>
            <input
              type="text"
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-medium text-[#0A1D47]"
            />
          </label>

          <label className="space-y-1 text-xs font-bold text-slate-700">
            <span>Country</span>
            <input
              type="text"
              value={form.country}
              onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-medium text-[#0A1D47]"
            />
          </label>

          <label className="space-y-1 text-xs font-bold text-slate-700">
            <span>Arabic Proficiency (Independent)</span>
            <select
              value={form.arabicLevel}
              onChange={(e) => setForm((f) => ({ ...f, arabicLevel: e.target.value as ProficiencyLevel }))}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-[#0A1D47]"
            >
              {PROFICIENCY_LEVELS.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs font-bold text-slate-700">
            <span>English Proficiency (Independent)</span>
            <select
              value={form.englishLevel}
              onChange={(e) => setForm((f) => ({ ...f, englishLevel: e.target.value as ProficiencyLevel }))}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-[#0A1D47]"
            >
              {PROFICIENCY_LEVELS.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs font-bold text-slate-700">
            <span>Arabic Dialect Track</span>
            <select
              value={form.arabicDialect}
              onChange={(e) => setForm((f) => ({ ...f, arabicDialect: e.target.value as ArabicDialect }))}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-[#0A1D47]"
            >
              <option value="msa">Modern Standard Arabic (الفصحى)</option>
              <option value="egyptian">Egyptian Arabic (مصرية)</option>
              <option value="saudi">Saudi / Gulf Arabic</option>
              <option value="levantine">Levantine Arabic (شامية)</option>
            </select>
          </label>

          <label className="space-y-1 text-xs font-bold text-slate-700">
            <span>English Accent Model</span>
            <select
              value={form.englishModel}
              onChange={(e) => setForm((f) => ({ ...f, englishModel: e.target.value as EnglishModel }))}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-[#0A1D47]"
            >
              <option value="british">British English (UK)</option>
              <option value="american">American English (US)</option>
            </select>
          </label>

          <label className="space-y-1 text-xs font-bold text-slate-700">
            <span>Preferred Explanation Language</span>
            <select
              value={form.explainLanguage}
              onChange={(e) => setForm((f) => ({ ...f, explainLanguage: e.target.value as ExplainLang }))}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-[#0A1D47]"
            >
              <option value="en">English</option>
              <option value="ha">Hausa</option>
              <option value="ar">Arabic (العربية)</option>
            </select>
          </label>

          <label className="space-y-1 text-xs font-bold text-slate-700">
            <span>Interface Language (LTR / RTL)</span>
            <select
              value={state.uiLang}
              onChange={(e) => setUiLang(e.target.value as 'en' | 'ar')}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-[#0A1D47]"
            >
              <option value="en">English (LTR)</option>
              <option value="ar">العربية (RTL)</option>
            </select>
          </label>

          <label className="space-y-1 text-xs font-bold text-slate-700">
            <span>Preferred Study Schedule</span>
            <input
              type="text"
              value={form.schedule}
              onChange={(e) => setForm((f) => ({ ...f, schedule: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-medium text-[#0A1D47]"
            />
          </label>

          <label className="space-y-1 text-xs font-bold text-slate-700">
            <span>Career Objective</span>
            <select
              value={form.careerGoal}
              onChange={(e) => setForm((f) => ({ ...f, careerGoal: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-[#0A1D47]"
            >
              {CAREER_PATHS.map((c) => (
                <option key={c.id} value={c.label}>{c.label}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="block space-y-1 text-xs font-bold text-slate-700">
          <span>Learning Objectives</span>
          <textarea
            rows={2}
            value={form.objectives}
            onChange={(e) => setForm((f) => ({ ...f, objectives: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-medium text-[#0A1D47]"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-full bg-[#15803D] px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
          >
            <Save className="h-4 w-4" />
            <span>Save Profile</span>
          </button>
          <button
            type="button"
            onClick={() => setRoute('arabic')}
            className="rounded-full border border-slate-300 px-4 py-2 text-xs font-bold text-[#0A1D47] hover:bg-slate-50"
          >
            Take Arabic Placement Test
          </button>
          <button
            type="button"
            onClick={() => setRoute('english')}
            className="rounded-full border border-slate-300 px-4 py-2 text-xs font-bold text-[#0A1D47] hover:bg-slate-50"
          >
            Take English Placement Test
          </button>
        </div>
      </section>
    </div>
  );
}
