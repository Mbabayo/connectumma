export type LpRouteId =
  | 'home'
  | 'arabic'
  | 'english'
  | 'ai-teachers'
  | 'speaking'
  | 'audio-rooms'
  | 'discussions'
  | 'vocabulary'
  | 'progress'
  | 'resources'
  | 'settings'
  | 'admin';

export type ProficiencyLevel =
  | 'Complete Beginner'
  | 'Beginner'
  | 'Elementary'
  | 'Intermediate'
  | 'Upper Intermediate'
  | 'Advanced'
  | 'Fluent Practice';

export const PROFICIENCY_LEVELS: readonly ProficiencyLevel[] = [
  'Complete Beginner',
  'Beginner',
  'Elementary',
  'Intermediate',
  'Upper Intermediate',
  'Advanced',
  'Fluent Practice',
] as const;

export type ArabicDialect = 'msa' | 'egyptian' | 'saudi' | 'levantine';
export type EnglishModel = 'british' | 'american';
export type ExplainLang = 'en' | 'ha' | 'ar';
export type UiLang = 'en' | 'ar';
export type TeacherMode = 'arabic' | 'english' | 'bilingual';

export interface LearnerProfile {
  fullName: string;
  email: string;
  avatarUrl: string;
  country: string;
  explainLanguage: ExplainLang;
  arabicLevel: ProficiencyLevel;
  englishLevel: ProficiencyLevel;
  arabicDialect: ArabicDialect;
  englishModel: EnglishModel;
  objectives: string;
  schedule: string;
  careerGoal: string;
  isRegistered: boolean;
  uid?: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface GrammarLesson {
  id: string;
  language: 'ar' | 'en';
  order: number;
  title: string;
  subtitle: string;
  level: ProficiencyLevel;
  summary: string;
  explanationEn: string;
  explanationHa: string;
  explanationAr: string;
  examples: {
    target: string;
    transliteration?: string;
    translation: string;
    note?: string;
  }[];
  quiz: QuizQuestion[];
  isCustom?: boolean;
}

export interface VocabItem {
  id: string;
  language: 'ar' | 'en';
  category: string;
  word: string;
  vowelized?: string;
  pronunciation: string;
  englishMeaning: string;
  hausaMeaning: string;
  exampleSentence: string;
  exampleTranslation: string;
  usageNote: string;
  isCustom?: boolean;
}

export interface ListeningLesson {
  id: string;
  language: 'ar' | 'en';
  title: string;
  level: ProficiencyLevel;
  scenario: string;
  accentOrDialect: string;
  transcript: string;
  translation: string;
  dictationTarget: string;
  questions: QuizQuestion[];
}

export interface SpeakingScenario {
  id: string;
  language: 'ar' | 'en';
  title: string;
  category: string;
  level: ProficiencyLevel;
  prompt: string;
  samplePhrase: string;
  sampleTranslation: string;
  keyExpressions: string[];
}

export interface AlphabetLetter {
  letter: string;
  name: string;
  sound: string;
  isolated: string;
  initial: string;
  medial: string;
  final: string;
  exampleWord: string;
  exampleMeaning: string;
}

export interface PlacementQuestion {
  id: string;
  language: 'ar' | 'en';
  levelWeight: number;
  question: string;
  options: string[];
  correctIndex: number;
}

export interface AiCorrection {
  original: string;
  corrected: string;
  englishTranslation: string;
  explanation: string;
  pronunciationTip: string;
  anotherExample: string;
}

export interface SuggestedVocab {
  term: string;
  meaning: string;
  example: string;
}

export interface TeacherChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  translation?: string;
  hasMistake?: boolean;
  correction?: AiCorrection;
  suggestedVocabulary?: SuggestedVocab[];
  timestamp: string;
  mode: TeacherMode;
}

export interface AssessmentResult {
  transcription: string;
  accuracyEstimate: number;
  correctedText: string;
  strengths: string[];
  improvements: string[];
  practiceDrill: string;
  disclaimer: string;
}

export interface WritingFeedbackResult {
  correctedText: string;
  overallFeedback: string;
  grammarNotes: string[];
  vocabularyUpgrades: string[];
  encouragement: string;
}

export interface LearningPlanResult {
  title: string;
  summary: string;
  arabicFocus: string[];
  englishFocus: string[];
  dailyRoutine: {
    block: string;
    minutes: number;
    activity: string;
  }[];
  weeklyMilestones: {
    phase: string;
    arabicGoal: string;
    englishGoal: string;
    assessmentTask: string;
  }[];
  vocabularyTargetPerWeek: number;
  note: string;
  durationDays?: number;
  createdAt?: string;
}

export interface AudioRoomParticipant {
  id: string;
  name: string;
  role: 'moderator' | 'speaker' | 'listener';
  muted: boolean;
  handRaised: boolean;
  country: string;
}

export interface AudioRoom {
  id: string;
  language: 'ar' | 'en' | 'bilingual';
  title: string;
  topic: string;
  level: ProficiencyLevel;
  hostName: string;
  isLive: boolean;
  scheduledTime: string;
  participants: AudioRoomParticipant[];
}

export interface DiscussionReply {
  id: string;
  authorName: string;
  authorCountry: string;
  text: string;
  createdAt: string;
}

export interface DiscussionPost {
  id: string;
  channel: 'arabic' | 'english' | 'bilingual' | 'direct';
  authorName: string;
  authorCountry: string;
  title: string;
  body: string;
  createdAt: string;
  likes: number;
  likedByMe?: boolean;
  reported?: boolean;
  replies: DiscussionReply[];
}

export interface DailyChallengeTask {
  id: string;
  language: 'ar' | 'en';
  title: string;
  description: string;
  xp: number;
  targetRoute: LpRouteId;
}

export interface EducationalArticle {
  id: string;
  language: 'ar' | 'en' | 'bilingual';
  category: string;
  title: string;
  readTime: string;
  excerpt: string;
  content: string[];
}

export interface SampleConversation {
  id: string;
  language: 'ar' | 'en';
  title: string;
  level: ProficiencyLevel;
  turns: { speaker: string; text: string; translation: string }[];
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
}

export interface AdminManagedUser {
  id: string;
  fullName: string;
  email: string;
  country: string;
  arabicLevel: ProficiencyLevel;
  englishLevel: ProficiencyLevel;
  lessonsCompleted: number;
  streakDays: number;
  role: 'student' | 'moderator' | 'admin';
  status: 'active' | 'suspended';
}
