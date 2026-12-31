import type { Express } from 'express';
import type { GoogleGenAI } from '@google/genai';

interface LinguaPathRouteDeps {
  ai: GoogleGenAI;
  audioAi: GoogleGenAI;
  hasApiKey: () => boolean;
}

const DIALECT_LABELS: Record<string, string> = {
  msa: 'Modern Standard Arabic (العربية الفصحى)',
  egyptian: 'Egyptian Arabic (اللهجة المصرية) supported by MSA notes',
  saudi: 'Saudi / Gulf Arabic (اللهجة السعودية/الخليجية) supported by MSA notes',
  levantine: 'Levantine Arabic (اللهجة الشامية) supported by MSA notes',
};

const EXPLAIN_LABELS: Record<string, string> = {
  en: 'English',
  ha: 'Hausa',
  ar: 'Arabic',
};

function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    const trimmed = raw.trim().replace(/^```json\s*/i, '').replace(/```$/, '').trim();
    return JSON.parse(trimmed) as T;
  } catch {
    return fallback;
  }
}

export function registerLinguaPathRoutes(app: Express, deps: LinguaPathRouteDeps): void {
  const { ai, audioAi, hasApiKey } = deps;

  // 1. AI Arabic / English / Bilingual Conversation Teacher
  app.post('/api/lp/chat', async (req, res) => {
    try {
      if (!hasApiKey()) {
        res.status(503).json({ error: 'AI service key is not configured on the server.' });
        return;
      }

      const {
        mode = 'english',
        dialect = 'msa',
        englishModel = 'british',
        explainLanguage = 'en',
        level = 'Beginner',
        message = '',
        history = [],
        learnerName = 'Student',
      } = req.body ?? {};

      const cleanMessage = String(message ?? '').trim();
      if (!cleanMessage) {
        res.status(400).json({ error: 'Please type or speak a message to continue the conversation.' });
        return;
      }

      const explainLabel = EXPLAIN_LABELS[String(explainLanguage)] ?? 'English';
      const dialectLabel = DIALECT_LABELS[String(dialect)] ?? DIALECT_LABELS.msa;
      const engLabel = englishModel === 'american' ? 'American English (US)' : 'British English (UK)';

      const roleDescription =
        mode === 'arabic'
          ? `You are a warm, encouraging native Arabic language teacher conversing in ${dialectLabel}. Adapt to learner level: ${level}.`
          : mode === 'bilingual'
            ? `You are a bilingual Arabic & English communication tutor helping ${learnerName} bridge both languages naturally (using ${dialectLabel} and ${engLabel}). Gently encourage responding in the target language as confidence grows.`
            : `You are a warm, encouraging ${engLabel} communication teacher conversing naturally with ${learnerName}. Adapt to learner level: ${level}.`;

      const historyText = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h: { role?: string; text?: string }) =>
              `${h?.role === 'user' ? 'Student' : 'Teacher'}: ${String(h?.text ?? '').slice(0, 400)}`
            )
            .join('\n')
        : '';

      const systemInstruction = `${roleDescription}
Explanations must be written in ${explainLabel}.
Never embarrass or discourage learners. Always praise effort first before offering a gentle correction.
Keep replies natural, conversational, and concise (2–4 sentences) with a natural follow-up question to keep the dialogue flowing.
If the student makes ANY grammar, spelling, word choice, or phrasing mistake, set hasMistake to true and fill correction clearly with original, corrected, explanation, pronunciationTip, and anotherExample. If their message is natural and correct, set hasMistake to false and offer an optional elevated phrasing tip in correction.corrected or leave fields brief.
Include 2–3 useful vocabulary items from the exchange in suggestedVocabulary.
Return strictly valid JSON matching the schema.`;

      const inputPrompt = historyText
        ? `Conversation so far:\n${historyText}\n\nStudent just said: "${cleanMessage}"`
        : `Student (${learnerName}) just said: "${cleanMessage}"`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputPrompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: { type: 'string', description: 'Natural teacher reply in target language.' },
              replyTranslation: { type: 'string', description: 'Translation of reply in explanation language.' },
              hasMistake: { type: 'boolean' },
              correction: {
                type: 'object',
                properties: {
                  original: { type: 'string' },
                  corrected: { type: 'string' },
                  englishTranslation: { type: 'string' },
                  explanation: { type: 'string' },
                  pronunciationTip: { type: 'string' },
                  anotherExample: { type: 'string' },
                },
                required: ['original', 'corrected', 'englishTranslation', 'explanation', 'pronunciationTip', 'anotherExample'],
              },
              suggestedVocabulary: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    term: { type: 'string' },
                    meaning: { type: 'string' },
                    example: { type: 'string' },
                  },
                  required: ['term', 'meaning', 'example'],
                },
              },
              followUpQuestion: { type: 'string' },
            },
            required: ['reply', 'replyTranslation', 'hasMistake', 'correction', 'suggestedVocabulary', 'followUpQuestion'],
          },
        },
      });

      const parsed = safeJsonParse(interaction.output_text, null);
      if (!parsed) {
        res.status(502).json({ error: 'The AI teacher returned an unreadable response. Please try again.' });
        return;
      }

      res.json({ result: parsed });
    } catch (err) {
      console.error('[/api/lp/chat] error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to reach AI teacher.' });
    }
  });

  // 2. Bilingual Text-to-Speech (Arabic & British/American English, Normal & Slow)
  app.post('/api/lp/tts', async (req, res) => {
    try {
      if (!hasApiKey()) {
        res.status(503).json({ error: 'AI speech service is not configured on the server.' });
        return;
      }

      const { text = '', lang = 'en', accent = 'british', slow = false } = req.body ?? {};
      const cleanText = String(text ?? '').trim().slice(0, 700);
      if (!cleanText) {
        res.status(400).json({ error: 'Text is required for audio playback.' });
        return;
      }

      const speechLang = lang === 'ar' ? 'ar-EG' : accent === 'american' ? 'en-US' : 'en-GB';
      const voice = lang === 'ar' ? 'Charon' : accent === 'american' ? 'Puck' : 'Aoede';
      const pace = slow ? 'very slowly, clearly enunciating every syllable for a beginner learner' : 'at a clear, warm, natural teacher pace';
      const style =
        lang === 'ar'
          ? `Native Arabic teacher speaking ${pace}`
          : `${accent === 'american' ? 'American' : 'British'} English teacher speaking ${pace}`;

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: cleanText,
            annotations: [{ type: 'speech_metadata', style }],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ language: speechLang, voice }],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'Speech synthesis did not return audio data.' });
        return;
      }

      res.json({ audioBase64: audio.data, mimeType: 'audio/wav' });
    } catch (err) {
      console.error('[/api/lp/tts] error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to generate speech audio.' });
    }
  });

  // 3. Speech Transcription & Practical Pronunciation / Fluency Feedback
  app.post('/api/lp/transcribe-assess', async (req, res) => {
    try {
      if (!hasApiKey()) {
        res.status(503).json({ error: 'AI speech service is not configured on the server.' });
        return;
      }

      const {
        audioBase64,
        mimeType = 'audio/webm',
        targetLanguage = 'en',
        expectedText = '',
        dialect = 'msa',
        englishModel = 'british',
        explainLanguage = 'en',
        spokenTextFallback = '',
      } = req.body ?? {};

      let transcription = String(spokenTextFallback ?? '').trim();

      if (audioBase64 && typeof audioBase64 === 'string') {
        const cleanBase64 = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;
        const langHint =
          targetLanguage === 'ar'
            ? `Arabic (${DIALECT_LABELS[String(dialect)] ?? 'Modern Standard Arabic'})`
            : englishModel === 'american'
              ? 'American English'
              : 'British English';
        const transResult = await audioAi.interactions.create({
          model: 'gemini-3.5-transcribe',
          input: [
            {
              type: 'audio',
              data: cleanBase64,
              mime_type: typeof mimeType === 'string' ? mimeType : 'audio/webm',
            },
            {
              type: 'text',
              text: `Transcribe this ${langHint} learner speech verbatim. Output only the transcribed words.`,
            },
          ],
          store: false,
        });
        transcription = transResult.output_text?.trim() || transcription;
      }

      if (!transcription) {
        res.status(400).json({ error: 'No clear speech was captured. Please hold closer to your microphone and try again.' });
        return;
      }

      const explainLabel = EXPLAIN_LABELS[String(explainLanguage)] ?? 'English';
      const prompt = expectedText
        ? `Compare this learner's ${targetLanguage === 'ar' ? 'Arabic' : 'English'} speech transcription against the target phrase.
Target phrase: "${expectedText}"
Transcribed speech: "${transcription}"
Provide warm, honest, practical coaching in ${explainLabel}. Note explicitly that this feedback is based on speech transcription and text comparison (not acoustic formant/phonetic analysis).`
        : `Evaluate this learner's free-spoken ${targetLanguage === 'ar' ? 'Arabic' : 'English'} speech transcription: "${transcription}".
Provide warm, constructive grammar, word-choice, clarity, and practice drill feedback in ${explainLabel}. Note explicitly that feedback is based on speech transcription.`;

      const feedback = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: 'Practical bilingual speaking coach. Never claim lab-grade phonetic precision from transcription alone. Be encouraging and return strictly valid JSON.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              transcription: { type: 'string' },
              accuracyEstimate: { type: 'number', description: 'Estimated text-match or clarity percentage 0-100' },
              correctedText: { type: 'string' },
              strengths: { type: 'array', items: { type: 'string' } },
              improvements: { type: 'array', items: { type: 'string' } },
              practiceDrill: { type: 'string' },
              disclaimer: { type: 'string' },
            },
            required: ['transcription', 'accuracyEstimate', 'correctedText', 'strengths', 'improvements', 'practiceDrill', 'disclaimer'],
          },
        },
      });

      const parsed = safeJsonParse(feedback.output_text, null);
      if (!parsed) {
        res.status(502).json({ error: 'Could not analyze speech right now.' });
        return;
      }

      res.json({ result: parsed });
    } catch (err) {
      console.error('[/api/lp/transcribe-assess] error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to assess speaking.' });
    }
  });

  // 4. Personalized Bilingual AI Learning Plan Generator
  app.post('/api/lp/learning-plan', async (req, res) => {
    try {
      if (!hasApiKey()) {
        res.status(503).json({ error: 'AI planner service is not configured on the server.' });
        return;
      }

      const {
        arabicLevel = 'Beginner',
        englishLevel = 'Intermediate',
        objectives = 'Everyday & professional communication',
        schedule = '30 minutes daily',
        durationDays = 60,
        careerGoal = 'General Bilingual Communicator',
        explainLanguage = 'en',
      } = req.body ?? {};

      const explainLabel = EXPLAIN_LABELS[String(explainLanguage)] ?? 'English';
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Build a realistic, adaptive ${durationDays}-day bilingual study plan in ${explainLabel}.
Arabic Level: ${arabicLevel}
English Level: ${englishLevel}
Objectives: ${objectives}
Career Goal: ${careerGoal}
Study Schedule: ${schedule}
Do NOT promise guaranteed fluency within a fixed period; explain that progress adapts to consistent practice.`,
        system_instruction: 'Experienced Arabic & English curriculum designer. Provide structured, realistic, actionable study plans. Return strictly valid JSON.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              summary: { type: 'string' },
              arabicFocus: { type: 'array', items: { type: 'string' } },
              englishFocus: { type: 'array', items: { type: 'string' } },
              dailyRoutine: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    block: { type: 'string' },
                    minutes: { type: 'number' },
                    activity: { type: 'string' },
                  },
                  required: ['block', 'minutes', 'activity'],
                },
              },
              weeklyMilestones: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    phase: { type: 'string' },
                    arabicGoal: { type: 'string' },
                    englishGoal: { type: 'string' },
                    assessmentTask: { type: 'string' },
                  },
                  required: ['phase', 'arabicGoal', 'englishGoal', 'assessmentTask'],
                },
              },
              vocabularyTargetPerWeek: { type: 'number' },
              note: { type: 'string' },
            },
            required: ['title', 'summary', 'arabicFocus', 'englishFocus', 'dailyRoutine', 'weeklyMilestones', 'vocabularyTargetPerWeek', 'note'],
          },
        },
      });

      const parsed = safeJsonParse(interaction.output_text, null);
      if (!parsed) {
        res.status(502).json({ error: 'Unable to generate learning plan.' });
        return;
      }

      res.json({ result: parsed });
    } catch (err) {
      console.error('[/api/lp/learning-plan] error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to generate learning plan.' });
    }
  });

  // 5. AI Writing Evaluation (Arabic or English essays, emails, sentences)
  app.post('/api/lp/writing-feedback', async (req, res) => {
    try {
      if (!hasApiKey()) {
        res.status(503).json({ error: 'AI writing coach is not configured on the server.' });
        return;
      }

      const {
        text = '',
        targetLanguage = 'en',
        taskType = 'Paragraph',
        explainLanguage = 'en',
      } = req.body ?? {};

      const cleanText = String(text ?? '').trim();
      if (cleanText.length < 4) {
        res.status(400).json({ error: 'Please write at least a short sentence for feedback.' });
        return;
      }

      const explainLabel = EXPLAIN_LABELS[String(explainLanguage)] ?? 'English';
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Review this ${targetLanguage === 'ar' ? 'Arabic' : 'English'} ${taskType} and give constructive writing feedback in ${explainLabel}:
"""
${cleanText.slice(0, 3000)}
"""`,
        system_instruction: 'Supportive bilingual writing instructor. Correct grammar, spelling, punctuation, and tone while preserving the student’s voice. Return strictly valid JSON.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              correctedText: { type: 'string' },
              overallFeedback: { type: 'string' },
              grammarNotes: { type: 'array', items: { type: 'string' } },
              vocabularyUpgrades: { type: 'array', items: { type: 'string' } },
              encouragement: { type: 'string' },
            },
            required: ['correctedText', 'overallFeedback', 'grammarNotes', 'vocabularyUpgrades', 'encouragement'],
          },
        },
      });

      const parsed = safeJsonParse(interaction.output_text, null);
      if (!parsed) {
        res.status(502).json({ error: 'Could not evaluate writing right now.' });
        return;
      }

      res.json({ result: parsed });
    } catch (err) {
      console.error('[/api/lp/writing-feedback] error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to evaluate writing.' });
    }
  });
}
