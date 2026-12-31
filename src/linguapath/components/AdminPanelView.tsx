import { useState } from 'react';
import { Shield, Trash2 } from 'lucide-react';
import { useLinguaPath } from '../context/LinguaPathContext';
import { PROFICIENCY_LEVELS, type ProficiencyLevel } from '../types';

type AdminTab = 'overview' | 'users' | 'content' | 'moderation' | 'settings';

export function AdminPanelView() {
  const {
    state,
    allArabicLessons,
    allEnglishLessons,
    allVocab,
    addCustomLesson,
    deleteCustomLesson,
    saveCustomVocab,
    deleteDiscussion,
    updateAdminUser,
    pushNotification,
    updatePlatformSettings,
    showToast,
  } = useLinguaPath();

  const [tab, setTab] = useState<AdminTab>('overview');

  // New lesson form
  const [lessonLang, setLessonLang] = useState<'ar' | 'en'>('ar');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonSubtitle, setLessonSubtitle] = useState('');
  const [lessonExplainEn, setLessonExplainEn] = useState('');

  // New vocab form
  const [vocabLang, setVocabLang] = useState<'ar' | 'en'>('ar');
  const [vocabWord, setVocabWord] = useState('');
  const [vocabCategory, setVocabCategory] = useState('Greetings');
  const [vocabEn, setVocabEn] = useState('');
  const [vocabHa, setVocabHa] = useState('');

  // Announcement
  const [announceTitle, setAnnounceTitle] = useState('');
  const [announceBody, setAnnounceBody] = useState('');

  const handleAddLesson = () => {
    if (!lessonTitle.trim() || !lessonExplainEn.trim()) {
      showToast('Enter a lesson title and explanation.', 'info');
      return;
    }
    addCustomLesson({
      language: lessonLang,
      order: (lessonLang === 'ar' ? allArabicLessons.length : allEnglishLessons.length) + 1,
      title: lessonTitle.trim(),
      subtitle: lessonSubtitle.trim() || 'Custom Academy Lesson',
      level: 'Intermediate',
      summary: lessonExplainEn.trim().slice(0, 90),
      explanationEn: lessonExplainEn.trim(),
      explanationHa: lessonExplainEn.trim(),
      explanationAr: lessonExplainEn.trim(),
      examples: [{ target: lessonTitle.trim(), translation: lessonSubtitle.trim() || 'Practice example' }],
      quiz: [],
    });
    setLessonTitle('');
    setLessonSubtitle('');
    setLessonExplainEn('');
  };

  const handleAddVocab = () => {
    if (!vocabWord.trim() || !vocabEn.trim()) {
      showToast('Enter the word and English meaning.', 'info');
      return;
    }
    saveCustomVocab({
      language: vocabLang,
      category: vocabCategory.trim() || 'General',
      word: vocabWord.trim(),
      vowelized: vocabWord.trim(),
      pronunciation: '',
      englishMeaning: vocabEn.trim(),
      hausaMeaning: vocabHa.trim() || '-',
      exampleSentence: vocabWord.trim(),
      exampleTranslation: vocabEn.trim(),
      usageNote: 'Added from Administration Dashboard.',
    });
    setVocabWord('');
    setVocabEn('');
    setVocabHa('');
  };

  return (
    <div className="qt-animate-in space-y-6 pb-8">
      <header className="rounded-3xl bg-[#0A1D47] p-6 text-white shadow-md flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300">
            <Shield className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold">Administration Dashboard</h1>
            <p className="text-xs text-slate-300">Manage learners, bilingual curriculum, rooms, moderation, and announcements.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['overview', 'users', 'content', 'moderation', 'settings'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold capitalize ${
                tab === t ? 'bg-[#FACC15] text-[#06122E]' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </header>

      {tab === 'overview' && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-3xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-bold text-slate-500">Registered Learners</div>
            <div className="font-mono-num mt-1 text-3xl font-extrabold text-[#0A1D47]">{state.adminUsers.length}</div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-bold text-slate-500">Arabic / English Lessons</div>
            <div className="font-mono-num mt-1 text-3xl font-extrabold text-[#0A1D47]">
              {allArabicLessons.length + allEnglishLessons.length}
            </div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-bold text-slate-500">Vocabulary Entries</div>
            <div className="font-mono-num mt-1 text-3xl font-extrabold text-[#0A1D47]">{allVocab.length}</div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-bold text-slate-500">Flagged Discussions</div>
            <div className="font-mono-num mt-1 text-3xl font-extrabold text-rose-600">
              {state.discussions.filter((d) => d.reported).length}
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <section className="overflow-x-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5">Learner</th>
                <th>Country</th>
                <th>Arabic Level</th>
                <th>English Level</th>
                <th>Role</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.adminUsers.map((u) => (
                <tr key={u.id}>
                  <td className="py-3">
                    <div className="font-bold text-[#0A1D47]">{u.fullName}</div>
                    <div className="text-[11px] text-slate-500">{u.email}</div>
                  </td>
                  <td>{u.country}</td>
                  <td>
                    <select
                      value={u.arabicLevel}
                      onChange={(e) => updateAdminUser(u.id, { arabicLevel: e.target.value as ProficiencyLevel })}
                      className="rounded-lg border border-slate-200 px-2 py-1"
                    >
                      {PROFICIENCY_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </td>
                  <td>
                    <select
                      value={u.englishLevel}
                      onChange={(e) => updateAdminUser(u.id, { englishLevel: e.target.value as ProficiencyLevel })}
                      className="rounded-lg border border-slate-200 px-2 py-1"
                    >
                      {PROFICIENCY_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </td>
                  <td className="capitalize font-semibold">{u.role}</td>
                  <td>
                    <button
                      type="button"
                      onClick={() =>
                        updateAdminUser(u.id, { status: u.status === 'active' ? 'suspended' : 'active' })
                      }
                      className={`rounded-full px-3 py-1 font-bold ${
                        u.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {u.status}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === 'content' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-base font-extrabold text-[#0A1D47]">Publish Grammar Lesson</h2>
            <select value={lessonLang} onChange={(e) => setLessonLang(e.target.value as 'ar' | 'en')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="ar">Arabic Academy</option>
              <option value="en">English Academy</option>
            </select>
            <input type="text" value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)} placeholder="Lesson title" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input type="text" value={lessonSubtitle} onChange={(e) => setLessonSubtitle(e.target.value)} placeholder="Subtitle" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <textarea rows={3} value={lessonExplainEn} onChange={(e) => setLessonExplainEn(e.target.value)} placeholder="Core explanation..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <button type="button" onClick={handleAddLesson} className="rounded-full bg-[#15803D] px-5 py-2 text-xs font-bold text-white">
              Publish Lesson
            </button>

            {state.customLessons.length > 0 && (
              <div className="border-t border-slate-100 pt-3 space-y-2">
                {state.customLessons.map((l) => (
                  <div key={l.id} className="flex items-center justify-between text-xs bg-slate-50 rounded-xl px-3 py-2">
                    <span className="font-bold text-[#0A1D47]">{l.title} ({l.language.toUpperCase()})</span>
                    <button type="button" onClick={() => deleteCustomLesson(l.id)} className="text-rose-600"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-base font-extrabold text-[#0A1D47]">Add Vocabulary Word</h2>
            <select value={vocabLang} onChange={(e) => setVocabLang(e.target.value as 'ar' | 'en')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="ar">Arabic</option>
              <option value="en">English</option>
            </select>
            <input type="text" value={vocabWord} onChange={(e) => setVocabWord(e.target.value)} placeholder="Word (with harakat if Arabic)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input type="text" value={vocabCategory} onChange={(e) => setVocabCategory(e.target.value)} placeholder="Category" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input type="text" value={vocabEn} onChange={(e) => setVocabEn(e.target.value)} placeholder="English meaning" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input type="text" value={vocabHa} onChange={(e) => setVocabHa(e.target.value)} placeholder="Hausa meaning (optional)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <button type="button" onClick={handleAddVocab} className="rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-bold text-white">
              Add Word
            </button>
          </section>
        </div>
      )}

      {tab === 'moderation' && (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-base font-extrabold text-[#0A1D47]">Community Moderation Queue</h2>
          {state.discussions.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div>
                <div className="font-bold text-[#0A1D47]">
                  {d.title} {d.reported && <span className="text-rose-600">(Flagged)</span>}
                </div>
                <div className="text-slate-500">{d.authorName} · {d.channel} · {d.replies.length} replies</div>
              </div>
              <button
                type="button"
                onClick={() => deleteDiscussion(d.id)}
                className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remove</span>
              </button>
            </div>
          ))}
        </section>
      )}

      {tab === 'settings' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-base font-extrabold text-[#0A1D47]">Send Learner Announcement</h2>
            <input type="text" value={announceTitle} onChange={(e) => setAnnounceTitle(e.target.value)} placeholder="Title" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <textarea rows={2} value={announceBody} onChange={(e) => setAnnounceBody(e.target.value)} placeholder="Message..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <button
              type="button"
              onClick={() => {
                if (!announceTitle.trim() || !announceBody.trim()) return;
                pushNotification(announceTitle.trim(), announceBody.trim());
                setAnnounceTitle('');
                setAnnounceBody('');
              }}
              className="rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-bold text-white"
            >
              Send Notification
            </button>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-base font-extrabold text-[#0A1D47]">Platform Preferences</h2>
            <label className="block space-y-1 text-xs font-bold text-slate-700">
              <span>Platform Title</span>
              <input
                type="text"
                value={state.platformSettings.siteTitle}
                onChange={(e) => updatePlatformSettings({ siteTitle: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={state.platformSettings.allowGuestRooms}
                onChange={(e) => updatePlatformSettings({ allowGuestRooms: e.target.checked })}
              />
              <span>Allow guests to preview live audio rooms</span>
            </label>
          </section>
        </div>
      )}
    </div>
  );
}
