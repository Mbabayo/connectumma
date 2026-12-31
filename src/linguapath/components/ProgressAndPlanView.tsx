import { useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  Award,
  CheckCircle2,
  Download,
  Loader2,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import { CAREER_PATHS } from '../data/curriculum';
import { useLinguaPath } from '../context/LinguaPathContext';
import { generateLearningPlan } from '../lib/lpApi';

export function ProgressAndPlanView() {
  const {
    state,
    arabicProgressPct,
    englishProgressPct,
    earnedBadges,
    dailyChallenges,
    completeChallenge,
    setSavedPlan,
    updateProfile,
    setRoute,
    showToast,
  } = useLinguaPath();

  const [durationDays, setDurationDays] = useState<number>(60);
  const [careerGoal, setCareerGoal] = useState<string>(state.profile.careerGoal || CAREER_PATHS[0].label);
  const [generating, setGenerating] = useState(false);

  const handleGeneratePlan = async () => {
    setGenerating(true);
    try {
      updateProfile({ careerGoal });
      const plan = await generateLearningPlan({
        arabicLevel: state.profile.arabicLevel,
        englishLevel: state.profile.englishLevel,
        objectives: state.profile.objectives,
        schedule: state.profile.schedule,
        durationDays,
        careerGoal,
        explainLanguage: state.profile.explainLanguage,
      });
      setSavedPlan(plan);
      showToast('Your personalized bilingual study plan is ready!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to generate study plan.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadCertificate = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFillColor(10, 29, 71);
    doc.rect(0, 0, 297, 210, 'F');
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(14, 14, 269, 182, 6, 6, 'F');
    doc.setDrawColor(21, 128, 61);
    doc.setLineWidth(1.5);
    doc.roundedRect(19, 19, 259, 172, 4, 4);

    doc.setTextColor(10, 29, 71);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(30);
    doc.text('LINGUAPATH AI', 148.5, 50, { align: 'center' });

    doc.setFontSize(14);
    doc.setTextColor(21, 128, 61);
    doc.text('CERTIFICATE OF LEARNING PROGRESS', 148.5, 64, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(13);
    doc.setTextColor(71, 85, 105);
    doc.text('This certifies that', 148.5, 84, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(26);
    doc.setTextColor(10, 29, 71);
    doc.text(state.profile.fullName || 'Learner', 148.5, 101, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    doc.setTextColor(51, 65, 85);
    doc.text(
      `has actively completed ${state.completedLessons.length} lessons, mastered ${state.learnedVocabIds.length} bilingual words,`,
      148.5,
      119,
      { align: 'center' }
    );
    doc.text(
      `and maintained a ${state.streakDays}-day study streak across Arabic (${state.profile.arabicLevel}) and English (${state.profile.englishLevel}).`,
      148.5,
      128,
      { align: 'center' }
    );

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(29, 78, 216);
    doc.text(`Arabic Progress: ${arabicProgressPct}%   |   English Progress: ${englishProgressPct}%   |   Total XP: ${state.xp}`, 148.5, 148, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(`Issued: ${new Date().toLocaleDateString()}`, 148.5, 174, { align: 'center' });

    doc.save('LINGUAPATH-AI-Progress-Certificate.pdf');
    showToast('Progress certificate downloaded.');
  };

  return (
    <div className="qt-animate-in space-y-6 pb-8">
      <header className="rounded-3xl bg-gradient-to-r from-[#0A1D47] to-[#15803D] p-6 text-white shadow-md flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">My Progress &amp; AI Learning Plan</h1>
          <p className="mt-1 text-sm text-emerald-100">
            Track Arabic &amp; English growth, badges, daily challenges, and generate an adaptive study roadmap.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadCertificate}
          className="inline-flex items-center gap-2 self-start rounded-full bg-[#FACC15] px-5 py-2.5 text-xs font-extrabold text-[#06122E] hover:bg-[#FDE047]"
        >
          <Download className="h-4 w-4" />
          <span>Download Certificate (PDF)</span>
        </button>
      </header>

      {/* Metrics Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-3xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-bold text-emerald-700">Arabic Mastery</div>
          <div className="font-mono-num mt-1 text-3xl font-extrabold text-[#0A1D47]">{arabicProgressPct}%</div>
          <div className="text-xs text-slate-500">{state.profile.arabicLevel}</div>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-bold text-blue-700">English Mastery</div>
          <div className="font-mono-num mt-1 text-3xl font-extrabold text-[#0A1D47]">{englishProgressPct}%</div>
          <div className="text-xs text-slate-500">{state.profile.englishLevel}</div>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-1 text-xs font-bold text-amber-600">
            <Star className="h-3.5 w-3.5" />
            <span>Study Streak</span>
          </div>
          <div className="font-mono-num mt-1 text-3xl font-extrabold text-[#0A1D47]">{state.streakDays}</div>
          <div className="text-xs text-slate-500">Consecutive days</div>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-1 text-xs font-bold text-indigo-700">
            <Trophy className="h-3.5 w-3.5" />
            <span>Total XP</span>
          </div>
          <div className="font-mono-num mt-1 text-3xl font-extrabold text-[#0A1D47]">{state.xp}</div>
          <div className="text-xs text-slate-500">{state.speakingSessions} speaking sessions</div>
        </div>
      </div>

      {/* Daily Challenges & Badges */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7 space-y-3">
          <h2 className="text-lg font-extrabold text-[#0A1D47]">Daily Challenges</h2>
          {dailyChallenges.map((task) => {
            const done = state.completedChallenges.includes(task.id);
            return (
              <div
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-[#0A1D47]">
                    {task.title} <span className="font-mono-num text-xs text-emerald-700">+{task.xp} XP</span>
                  </div>
                  <div className="text-xs text-slate-500">{task.description}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRoute(task.targetRoute)}
                    className="rounded-full bg-white border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    disabled={done}
                    onClick={() => completeChallenge(task.id, task.xp)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                      done ? 'bg-emerald-100 text-emerald-800' : 'bg-[#15803D] text-white hover:bg-emerald-800'
                    }`}
                  >
                    {done ? 'Done' : 'Complete'}
                  </button>
                </div>
              </div>
            );
          })}
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5 space-y-3">
          <h2 className="text-lg font-extrabold text-[#0A1D47]">Achievement Badges</h2>
          <div className="grid grid-cols-2 gap-3">
            {earnedBadges.map((b) => (
              <div
                key={b.id}
                className={`rounded-2xl border p-3 text-center ${
                  b.earned ? 'border-amber-300 bg-amber-50/60 text-[#0A1D47]' : 'border-slate-200 bg-slate-50 text-slate-400'
                }`}
              >
                <Award className={`mx-auto h-6 w-6 ${b.earned ? 'text-amber-500' : 'text-slate-300'}`} />
                <div className="mt-1.5 text-xs font-extrabold">{b.title}</div>
                <div className="text-[10px] font-semibold">{b.earned ? 'Unlocked' : 'In Progress'}</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Personalized AI Learning Plan Generator */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-[#0A1D47]">Adaptive Bilingual AI Learning Plan</h2>
            <p className="text-sm text-slate-600">
              Choose a timeframe and career goal. Progress adapts to consistent practice rather than rigid guarantees.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={durationDays}
              onChange={(e) => setDurationDays(Number(e.target.value))}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-[#0A1D47]"
            >
              {[30, 60, 90, 180, 365].map((d) => (
                <option key={d} value={d}>{d}-Day Plan</option>
              ))}
            </select>
            <select
              value={careerGoal}
              onChange={(e) => setCareerGoal(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-[#0A1D47]"
            >
              {CAREER_PATHS.map((c) => (
                <option key={c.id} value={c.label}>{c.label}</option>
              ))}
            </select>
            <button
              type="button"
              disabled={generating}
              onClick={handleGeneratePlan}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>{generating ? 'Building Plan...' : 'Generate AI Plan'}</span>
            </button>
          </div>
        </div>

        {state.savedPlan && (
          <div className="space-y-4 rounded-2xl border border-blue-200 bg-blue-50/40 p-5">
            <div>
              <h3 className="text-lg font-extrabold text-[#0A1D47]">{state.savedPlan.title}</h3>
              <p className="mt-1 text-sm text-slate-700">{state.savedPlan.summary}</p>
              <p className="mt-1 text-xs font-bold text-blue-800">
                Weekly vocabulary target: {state.savedPlan.vocabularyTargetPerWeek} words · Generated {state.savedPlan.createdAt}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-2xl bg-white p-4 space-y-1.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wide text-emerald-700">Arabic Focus</h4>
                {state.savedPlan.arabicFocus.map((item, i) => (
                  <p key={i} className="flex items-start gap-2 text-xs text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{item}</span>
                  </p>
                ))}
              </div>
              <div className="rounded-2xl bg-white p-4 space-y-1.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wide text-blue-700">English Focus</h4>
                {state.savedPlan.englishFocus.map((item, i) => (
                  <p key={i} className="flex items-start gap-2 text-xs text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                    <span>{item}</span>
                  </p>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {state.savedPlan.dailyRoutine.map((blk, i) => (
                <div key={i} className="rounded-2xl bg-white p-3.5 border border-slate-200">
                  <div className="text-xs font-extrabold text-[#0A1D47]">
                    {blk.block} · <span className="font-mono-num text-blue-700">{blk.minutes} min</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{blk.activity}</p>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#0A1D47]">Phase Milestones</h4>
              {state.savedPlan.weeklyMilestones.map((m, i) => (
                <div key={i} className="rounded-2xl bg-white p-3.5 border border-slate-200 text-xs space-y-1">
                  <div className="font-extrabold text-[#0A1D47]">{m.phase}</div>
                  <p><strong>Arabic:</strong> {m.arabicGoal}</p>
                  <p><strong>English:</strong> {m.englishGoal}</p>
                  <p className="text-emerald-700"><strong>Check-in:</strong> {m.assessmentTask}</p>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-slate-600">{state.savedPlan.note}</p>
          </div>
        )}
      </section>
    </div>
  );
}
