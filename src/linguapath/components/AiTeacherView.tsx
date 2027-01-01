import { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Loader2,
  Mic,
  MicOff,
  Send,
  Volume2,
} from 'lucide-react';
import aiMentorImg from '../../assets/images/lp_ai_mentor_avatar_1798721934735.jpg';
import { useLinguaPath } from '../context/LinguaPathContext';
import {
  assessSpeaking,
  blobToBase64,
  pickRecorderMimeType,
  requestMicrophoneStream,
  sendTeacherChat,
  speakText,
} from '../lib/lpApi';
import type { TeacherChatMessage, TeacherMode } from '../types';
import { ArabicKeyboard } from './ArabicKeyboard';

function buildStarterGreeting(mode: TeacherMode, name: string): TeacherChatMessage {
  const first = name === 'Guest Learner' ? 'friend' : name.split(' ')[0];
  if (mode === 'arabic') {
    return {
      id: 'init-ar',
      role: 'assistant',
      mode: 'arabic',
      text: `السَّلَامُ عَلَيْكُمْ! كَيْفَ حَالُكَ اليَوْمَ يَا ${first}؟ حَدِّثْنِي قَلِيلًا عَنْ يَوْمِكَ.`,
      translation: 'Peace be upon you! How are you today? Tell me a little about your day.',
      timestamp: 'Now',
    };
  }
  if (mode === 'bilingual') {
    return {
      id: 'init-bi',
      role: 'assistant',
      mode: 'bilingual',
      text: `Hello ${first}! مَرْحَبًا بِكَ! Try writing or speaking in Arabic, English, or a mix of both — I will gently correct mistakes and help you bridge both languages.`,
      translation: 'Bilingual tutoring mode active.',
      timestamp: 'Now',
    };
  }
  return {
    id: 'init-en',
    role: 'assistant',
    mode: 'english',
    text: `Welcome back, ${first}! How has your day been so far? Tell me one thing you are looking forward to practicing today.`,
    translation: 'Natural English conversation practice.',
    timestamp: 'Now',
  };
}

export function AiTeacherView() {
  const {
    state,
    teacherModePreset,
    updateProfile,
    saveCustomVocab,
    recordSpeakingSession,
    showToast,
  } = useLinguaPath();

  const [mode, setMode] = useState<TeacherMode>(teacherModePreset);
  const [messages, setMessages] = useState<TeacherChatMessage[]>([
    buildStarterGreeting(teacherModePreset, state.profile.fullName),
  ]);
  const [input, setInput] = useState('');
  const [showKeyboard, setShowKeyboard] = useState(teacherModePreset === 'arabic');
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const switchMode = (next: TeacherMode) => {
    setMode(next);
    setMessages([buildStarterGreeting(next, state.profile.fullName)]);
    setShowKeyboard(next === 'arabic');
  };

  const handleSendText = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || loading) return;

    const userMsg: TeacherChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      mode,
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setInput('');
    setLoading(true);

    try {
      const history = messages.slice(-6).map((m) => ({ role: m.role, text: m.text }));
      const level = mode === 'arabic' ? state.profile.arabicLevel : state.profile.englishLevel;
      const result = await sendTeacherChat({
        mode,
        dialect: state.profile.arabicDialect,
        englishModel: state.profile.englishModel,
        explainLanguage: state.profile.explainLanguage,
        level,
        message: text,
        history,
        learnerName: state.profile.fullName,
      });

      const botMsg: TeacherChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        mode,
        text: result.reply,
        translation: result.replyTranslation,
        hasMistake: result.hasMistake,
        correction: result.correction,
        suggestedVocabulary: result.suggestedVocabulary,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, botMsg]);
      recordSpeakingSession();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to reach AI teacher.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await requestMicrophoneStream();
      streamRef.current = stream;
      const mimeType = pickRecorderMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 200) {
          showToast('Recording was too short. Please try speaking clearly again.', 'info');
          return;
        }
        setTranscribing(true);
        try {
          const base64 = await blobToBase64(blob);
          const assessed = await assessSpeaking({
            audioBase64: base64,
            mimeType: blob.type || 'audio/webm',
            targetLanguage: mode === 'arabic' ? 'ar' : 'en',
            dialect: state.profile.arabicDialect,
            englishModel: state.profile.englishModel,
            explainLanguage: state.profile.explainLanguage,
          });
          if (assessed.transcription) {
            await handleSendText(assessed.transcription);
          }
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not transcribe audio.', 'error');
        } finally {
          setTranscribing(false);
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      showToast(
        err instanceof Error
          ? err.message
          : 'Microphone permission is required for voice conversations.',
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

  const targetLangForSpeech = (msg: TeacherChatMessage): 'ar' | 'en' =>
    msg.mode === 'arabic' || /[\u0600-\u06FF]/.test(msg.text) ? 'ar' : 'en';

  return (
    <div className="qt-animate-in space-y-4 pb-6">
      {/* Header & Teacher Mode Selector */}
      <header className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3.5">
          <img
            src={aiMentorImg}
            alt="AI Conversation Teacher"
            referrerPolicy="no-referrer"
            className="h-14 w-14 rounded-2xl object-cover ring-2 ring-blue-100"
          />
          <div>
            <h1 className="text-xl font-extrabold text-[#0A1D47]">AI Conversation Teachers</h1>
            <p className="text-xs text-slate-600">
              Natural voice &amp; text tutoring with gentle grammar corrections, replay, and slow audio.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {([
            { id: 'arabic', label: 'Arabic Teacher' },
            { id: 'english', label: 'English Teacher' },
            { id: 'bilingual', label: 'Bilingual Bridge' },
          ] as const).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => switchMode(m.id)}
              className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                mode === m.id
                  ? m.id === 'arabic'
                    ? 'bg-[#15803D] text-white'
                    : m.id === 'english'
                      ? 'bg-[#1D4ED8] text-white'
                      : 'bg-[#0A1D47] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </header>

      {/* Compact Dialect / Accent / Explanation Controls */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs">
        <label className="flex items-center gap-2 font-semibold text-slate-600">
          <span>Arabic Dialect:</span>
          <select
            value={state.profile.arabicDialect}
            onChange={(e) => updateProfile({ arabicDialect: e.target.value as typeof state.profile.arabicDialect })}
            className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 font-bold text-[#0A1D47]"
          >
            <option value="msa">MSA (الفصحى)</option>
            <option value="egyptian">Egyptian (مصرية)</option>
            <option value="saudi">Saudi / Gulf</option>
            <option value="levantine">Levantine (شامية)</option>
          </select>
        </label>

        <label className="flex items-center gap-2 font-semibold text-slate-600">
          <span>English Model:</span>
          <select
            value={state.profile.englishModel}
            onChange={(e) => updateProfile({ englishModel: e.target.value as typeof state.profile.englishModel })}
            className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 font-bold text-[#0A1D47]"
          >
            <option value="british">British (UK)</option>
            <option value="american">American (US)</option>
          </select>
        </label>

        <label className="flex items-center gap-2 font-semibold text-slate-600">
          <span>Explanations:</span>
          <select
            value={state.profile.explainLanguage}
            onChange={(e) => updateProfile({ explainLanguage: e.target.value as typeof state.profile.explainLanguage })}
            className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 font-bold text-[#0A1D47]"
          >
            <option value="en">English</option>
            <option value="ha">Hausa</option>
            <option value="ar">Arabic</option>
          </select>
        </label>
      </div>

      {/* Chat Thread */}
      <section className="flex flex-col rounded-3xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="max-h-[480px] min-h-[320px] overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/60">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            const isArabicMsg = /[\u0600-\u06FF]/.test(msg.text);
            return (
              <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[90%] sm:max-w-[78%] rounded-2xl p-4 shadow-xs ${
                    isUser
                      ? 'bg-[#1D4ED8] text-white'
                      : 'border border-slate-200 bg-white text-[#0A1D47]'
                  }`}
                >
                  <p
                    dir={isArabicMsg ? 'rtl' : 'ltr'}
                    className={`text-sm leading-relaxed ${isArabicMsg ? 'font-arabic text-xl leading-loose' : ''}`}
                  >
                    {msg.text}
                  </p>
                  {msg.translation && !isUser && (
                    <p className="mt-2 border-t border-slate-100 pt-2 text-xs text-slate-600">
                      {msg.translation}
                    </p>
                  )}

                  {!isUser && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          speakText({
                            text: msg.text,
                            lang: targetLangForSpeech(msg),
                            accent: state.profile.englishModel,
                            slow: false,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>Replay Audio</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          speakText({
                            text: msg.text,
                            lang: targetLangForSpeech(msg),
                            accent: state.profile.englishModel,
                            slow: true,
                          })
                        }
                        className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
                      >
                        Slow Speed
                      </button>
                    </div>
                  )}
                </div>

                {/* Gentle Correction Card */}
                {!isUser && msg.hasMistake && msg.correction && (
                  <div className="mt-2 max-w-[90%] sm:max-w-[78%] rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-slate-800 space-y-1.5">
                    <div className="font-extrabold text-amber-900">Gentle Coaching &amp; Correction</div>
                    <p>
                      <span className="font-bold">Original:</span>{' '}
                      <span className="line-through text-slate-500">{msg.correction.original}</span>
                    </p>
                    <p>
                      <span className="font-bold text-emerald-800">Better phrasing:</span>{' '}
                      <span className="font-bold text-emerald-900">{msg.correction.corrected}</span>
                    </p>
                    <p>
                      <span className="font-bold">Meaning:</span> {msg.correction.englishTranslation}
                    </p>
                    <p>
                      <span className="font-bold">Why:</span> {msg.correction.explanation}
                    </p>
                    <p>
                      <span className="font-bold">Pronunciation tip:</span> {msg.correction.pronunciationTip}
                    </p>
                    <p>
                      <span className="font-bold">Another example:</span> {msg.correction.anotherExample}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        speakText({
                          text: msg.correction!.corrected,
                          lang: /[\u0600-\u06FF]/.test(msg.correction!.corrected) ? 'ar' : 'en',
                          accent: state.profile.englishModel,
                          slow: true,
                        })
                      }
                      className="mt-1 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 border border-emerald-200"
                    >
                      <Volume2 className="h-3 w-3" />
                      <span>Hear corrected sentence</span>
                    </button>
                  </div>
                )}

                {/* Suggested Vocabulary Quick-Save */}
                {!isUser && msg.suggestedVocabulary && msg.suggestedVocabulary.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 max-w-[90%]">
                    {msg.suggestedVocabulary.map((sv, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() =>
                          saveCustomVocab({
                            language: /[\u0600-\u06FF]/.test(sv.term) ? 'ar' : 'en',
                            category: 'Saved from AI Teacher',
                            word: sv.term,
                            pronunciation: '',
                            englishMeaning: sv.meaning,
                            hausaMeaning: 'Added from AI chat',
                            exampleSentence: sv.example,
                            exampleTranslation: sv.meaning,
                            usageNote: 'Practiced during live conversation.',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-3 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-50"
                      >
                        <BookmarkPlus className="h-3 w-3" />
                        <span>Save: {sv.term}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {(loading || transcribing) && (
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{transcribing ? 'Transcribing your voice...' : 'AI Teacher is replying...'}</span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Composer */}
        <div className="border-t border-slate-200 bg-white p-4 space-y-3">
          {showKeyboard && (
            <ArabicKeyboard
              onInsert={(ch) => setInput((v) => v + ch)}
              onBackspace={() => setInput((v) => v.slice(0, -1))}
              onClear={() => setInput('')}
            />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={recording ? stopRecording : startRecording}
              aria-label={recording ? 'Stop recording' : 'Record voice message'}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition ${
                recording ? 'bg-rose-600 animate-pulse shadow-lg' : 'bg-[#15803D] hover:bg-emerald-800'
              }`}
            >
              {recording ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>

            <input
              dir={mode === 'arabic' ? 'rtl' : 'ltr'}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSendText();
              }}
              placeholder={
                recording
                  ? 'Listening... tap mic to stop & send'
                  : mode === 'arabic'
                    ? 'اكتب أو تحدّث بالعربية...'
                    : 'Type or tap the mic to practice speaking...'
              }
              className={`h-11 flex-1 rounded-full border border-slate-300 bg-slate-50 px-4 text-sm text-[#0A1D47] focus:border-blue-500 ${
                mode === 'arabic' ? 'font-arabic text-lg' : ''
              }`}
            />

            <button
              type="button"
              onClick={() => handleSendText()}
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1D4ED8] text-white transition hover:bg-blue-800 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <button
              type="button"
              onClick={() => setShowKeyboard((s) => !s)}
              className="font-bold text-emerald-700 hover:underline"
            >
              {showKeyboard ? 'Hide Arabic Keyboard' : 'Open Arabic Keyboard'}
            </button>
            <span>Press mic to speak · AI replies can be replayed slowly</span>
          </div>
        </div>
      </section>
    </div>
  );
}
