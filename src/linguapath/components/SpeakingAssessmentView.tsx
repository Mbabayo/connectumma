import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, MicOff, Volume2 } from 'lucide-react';
import { SPEAKING_SCENARIOS } from '../data/curriculum';
import { useLinguaPath } from '../context/LinguaPathContext';
import {
  assessSpeaking,
  blobToBase64,
  pickRecorderMimeType,
  requestMicrophoneStream,
  speakText,
} from '../lib/lpApi';
import type { AssessmentResult } from '../types';

export function SpeakingAssessmentView() {
  const { state, speakingLangPreset, recordSpeakingSession, showToast } = useLinguaPath();
  const [lang, setLang] = useState<'ar' | 'en'>(speakingLangPreset);
  const scenarios = SPEAKING_SCENARIOS.filter((s) => s.language === lang);
  const [selectedId, setSelectedId] = useState<string>(scenarios[0]?.id ?? '');
  const [recording, setRecording] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AssessmentResult | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const activeScenario = scenarios.find((s) => s.id === selectedId) ?? scenarios[0];

  useEffect(() => {
    setSelectedId(SPEAKING_SCENARIOS.find((s) => s.language === lang)?.id ?? '');
    setResult(null);
  }, [lang]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  const stopMeter = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    setAudioLevel(0);
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
  };

  const startRecording = async () => {
    try {
      const stream = await requestMicrophoneStream();
      streamRef.current = stream;

      // Live Web Audio amplitude visualization
      const ctx = new AudioContext();
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        setAudioLevel(Math.min(100, Math.round(avg * 1.8)));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();

      const mimeType = pickRecorderMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stopMeter();
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 200) {
          showToast('Recording was too short. Please try again.', 'info');
          return;
        }
        setAnalyzing(true);
        try {
          const base64 = await blobToBase64(blob);
          const assessed = await assessSpeaking({
            audioBase64: base64,
            mimeType: blob.type || 'audio/webm',
            targetLanguage: lang,
            expectedText: activeScenario?.samplePhrase || '',
            dialect: state.profile.arabicDialect,
            englishModel: state.profile.englishModel,
            explainLanguage: state.profile.explainLanguage,
          });
          setResult(assessed);
          recordSpeakingSession();
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Unable to assess recording.', 'error');
        } finally {
          setAnalyzing(false);
        }
      };

      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setResult(null);
    } catch (err) {
      stopMeter();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      showToast(
        err instanceof Error
          ? err.message
          : 'Please allow microphone access to record your speaking practice.',
        'error'
      );
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  return (
    <div className="qt-animate-in space-y-5 pb-8">
      <header className="rounded-3xl bg-gradient-to-r from-[#06122E] via-[#0A1D47] to-[#1D4ED8] p-6 text-white shadow-md flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">Pronunciation &amp; Speaking Coach</h1>
          <p className="mt-1 text-sm text-slate-200">
            Listen to the reference phrase, record your voice, and review practical transcription-based feedback.
          </p>
        </div>
        <div className="flex rounded-full bg-white/15 p-1 self-start">
          <button
            type="button"
            onClick={() => setLang('ar')}
            className={`rounded-full px-4 py-1.5 text-xs font-bold ${lang === 'ar' ? 'bg-[#16A34A] text-white' : 'text-white/80'}`}
          >
            Arabic
          </button>
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`rounded-full px-4 py-1.5 text-xs font-bold ${lang === 'en' ? 'bg-white text-[#0A1D47]' : 'text-white/80'}`}
          >
            English
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <aside className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4 space-y-2">
          <h2 className="text-sm font-extrabold text-[#0A1D47] px-1">Select Practice Prompt</h2>
          {scenarios.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => {
                setSelectedId(sc.id);
                setResult(null);
              }}
              className={`w-full rounded-2xl border p-3 text-left transition ${
                activeScenario?.id === sc.id
                  ? 'border-blue-500 bg-blue-50 text-[#0A1D47]'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="text-[11px] font-bold text-emerald-700">
                {sc.category} · {sc.level}
              </div>
              <div className="mt-0.5 text-sm font-bold">{sc.title}</div>
            </button>
          ))}
        </aside>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-8 space-y-5">
          {activeScenario && (
            <>
              <div>
                <p className="text-xs font-bold text-blue-700">{activeScenario.category} · {activeScenario.level}</p>
                <h2 className="mt-1 text-xl font-extrabold text-[#0A1D47]">{activeScenario.title}</h2>
                <p className="mt-1 text-sm text-slate-600">{activeScenario.prompt}</p>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-3">
                <p
                  dir={lang === 'ar' ? 'rtl' : 'ltr'}
                  className={`text-lg font-extrabold text-[#0A1D47] ${lang === 'ar' ? 'font-arabic text-2xl leading-loose' : ''}`}
                >
                  {activeScenario.samplePhrase}
                </p>
                <p className="text-xs text-slate-600">{activeScenario.sampleTranslation}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      speakText({
                        text: activeScenario.samplePhrase,
                        lang,
                        accent: state.profile.englishModel,
                        slow: false,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3.5 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-200"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Hear Reference</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      speakText({
                        text: activeScenario.samplePhrase,
                        lang,
                        accent: state.profile.englishModel,
                        slow: true,
                      })
                    }
                    className="rounded-full bg-white border border-slate-200 px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    Hear Slowly
                  </button>
                </div>
              </div>

              <div className="flex flex-col items-center rounded-3xl bg-[#0A1D47] p-6 text-white">
                <button
                  type="button"
                  onClick={recording ? stopRecording : startRecording}
                  disabled={analyzing}
                  className={`flex h-20 w-20 items-center justify-center rounded-full text-white transition ${
                    recording
                      ? 'bg-rose-600 shadow-[0_0_0_12px_rgba(225,29,72,0.28)]'
                      : 'bg-[#16A34A] shadow-[0_0_0_10px_rgba(22,163,74,0.24)] hover:scale-105'
                  }`}
                >
                  {recording ? <MicOff className="h-9 w-9" /> : <Mic className="h-9 w-9" />}
                </button>
                <p className="mt-4 text-sm font-bold">
                  {analyzing ? 'Analyzing your recording...' : recording ? 'Recording... Tap to stop & evaluate' : 'Tap Microphone to Speak'}
                </p>

                <div className="mt-3 h-2 w-48 overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-sky-400 transition-all duration-75"
                    style={{ width: `${recording ? Math.max(8, audioLevel) : 0}%` }}
                  />
                </div>
                {analyzing && <Loader2 className="mt-3 h-5 w-5 animate-spin text-sky-300" />}
              </div>

              <p className="text-[11px] text-slate-500">
                Note: Speaking feedback uses AI speech transcription and text comparison rather than laboratory acoustic phonetic analysis.
              </p>

              {result && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-extrabold text-emerald-900">Speaking Feedback</h3>
                    <span className="font-mono-num text-lg font-extrabold text-emerald-700">
                      {result.accuracyEstimate}% Match
                    </span>
                  </div>
                  <div className="rounded-xl bg-white p-3 text-sm">
                    <span className="text-xs font-bold text-slate-500">We heard:</span>
                    <p dir={lang === 'ar' ? 'rtl' : 'ltr'} className={`font-bold text-[#0A1D47] ${lang === 'ar' ? 'font-arabic text-xl' : ''}`}>
                      {result.transcription}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                    <div className="rounded-xl bg-white p-3">
                      <div className="font-bold text-emerald-800">What went well</div>
                      <ul className="mt-1 list-disc pl-4 space-y-1 text-slate-700">
                        {result.strengths.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl bg-white p-3">
                      <div className="font-bold text-amber-800">Focus next</div>
                      <ul className="mt-1 list-disc pl-4 space-y-1 text-slate-700">
                        {result.improvements.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <p className="text-xs font-semibold text-[#0A1D47]">
                    <strong>Practice drill:</strong> {result.practiceDrill}
                  </p>
                  <p className="text-[11px] text-slate-500">{result.disclaimer}</p>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
