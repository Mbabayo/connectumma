import type {
  AiCorrection,
  ArabicDialect,
  AssessmentResult,
  EnglishModel,
  ExplainLang,
  LearningPlanResult,
  ProficiencyLevel,
  SuggestedVocab,
  TeacherMode,
  WritingFeedbackResult,
} from '../types';

export interface ChatResponsePayload {
  reply: string;
  replyTranslation: string;
  hasMistake: boolean;
  correction: AiCorrection;
  suggestedVocabulary: SuggestedVocab[];
  followUpQuestion: string;
}

const ttsAudioCache = new Map<string, string>();
let activeAudio: HTMLAudioElement | null = null;

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : `Request failed (${response.status})`);
  }
  return data as T;
}

export async function sendTeacherChat(params: {
  mode: TeacherMode;
  dialect: ArabicDialect;
  englishModel: EnglishModel;
  explainLanguage: ExplainLang;
  level: ProficiencyLevel;
  message: string;
  history: { role: 'user' | 'assistant'; text: string }[];
  learnerName: string;
}): Promise<ChatResponsePayload> {
  const res = await postJson<{ result: ChatResponsePayload }>('/api/lp/chat', params);
  return res.result;
}

export async function assessSpeaking(params: {
  audioBase64?: string;
  mimeType?: string;
  targetLanguage: 'ar' | 'en';
  expectedText?: string;
  dialect: ArabicDialect;
  englishModel: EnglishModel;
  explainLanguage: ExplainLang;
  spokenTextFallback?: string;
}): Promise<AssessmentResult> {
  const res = await postJson<{ result: AssessmentResult }>('/api/lp/transcribe-assess', params);
  return res.result;
}

export async function generateLearningPlan(params: {
  arabicLevel: ProficiencyLevel;
  englishLevel: ProficiencyLevel;
  objectives: string;
  schedule: string;
  durationDays: number;
  careerGoal: string;
  explainLanguage: ExplainLang;
}): Promise<LearningPlanResult> {
  const res = await postJson<{ result: LearningPlanResult }>('/api/lp/learning-plan', params);
  return {
    ...res.result,
    durationDays: params.durationDays,
    createdAt: new Date().toLocaleDateString(),
  };
}

export async function evaluateWriting(params: {
  text: string;
  targetLanguage: 'ar' | 'en';
  taskType: string;
  explainLanguage: ExplainLang;
}): Promise<WritingFeedbackResult> {
  const res = await postJson<{ result: WritingFeedbackResult }>('/api/lp/writing-feedback', params);
  return res.result;
}

export function stopActiveSpeech(): void {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export async function speakText(params: {
  text: string;
  lang: 'ar' | 'en';
  accent?: EnglishModel;
  slow?: boolean;
}): Promise<'ai' | 'browser'> {
  stopActiveSpeech();
  const cleanText = params.text.trim();
  if (!cleanText) return 'browser';

  const key = `${params.lang}|${params.accent ?? 'british'}|${params.slow ? 'slow' : 'norm'}|${cleanText.slice(0, 220)}`;
  let audioSrc = ttsAudioCache.get(key);

  if (!audioSrc) {
    try {
      const res = await postJson<{ audioBase64: string; mimeType?: string }>('/api/lp/tts', {
        text: cleanText,
        lang: params.lang,
        accent: params.accent ?? 'british',
        slow: Boolean(params.slow),
      });
      audioSrc = `data:${res.mimeType || 'audio/wav'};base64,${res.audioBase64}`;
      if (ttsAudioCache.size > 40) {
        const oldestKey = ttsAudioCache.keys().next().value;
        if (oldestKey) ttsAudioCache.delete(oldestKey);
      }
      ttsAudioCache.set(key, audioSrc);
    } catch {
      // Fallback gracefully to browser SpeechSynthesis when offline or TTS unavailable
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const utter = new SpeechSynthesisUtterance(cleanText);
        utter.lang = params.lang === 'ar' ? 'ar-SA' : params.accent === 'american' ? 'en-US' : 'en-GB';
        utter.rate = params.slow ? 0.68 : 0.96;
        window.speechSynthesis.speak(utter);
      }
      return 'browser';
    }
  }

  const audio = new Audio(audioSrc);
  if (params.slow) audio.playbackRate = 0.85;
  activeAudio = audio;
  await audio.play().catch(() => {});
  return 'ai';
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
  for (const type of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

export async function requestMicrophoneStream(): Promise<MediaStream> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Microphone is not supported in this browser or requires HTTPS.');
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'OverconstrainedError' || name === 'TypeError') {
      return await navigator.mediaDevices.getUserMedia({ audio: true });
    }
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
      throw new Error('Microphone access was denied. Allow microphone permission in your browser settings and try again.');
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      throw new Error('No microphone was found on this device. Connect a microphone and try again.');
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      throw new Error('Your microphone is currently busy in another app. Close it and try again.');
    }
    throw new Error('Unable to access microphone. Please check your browser permissions.');
  }
}
