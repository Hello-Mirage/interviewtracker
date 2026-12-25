export type InterviewDifficulty = "foundational" | "intermediate" | "senior" | "staff";

export type InterviewFocus =
  | "technical"
  | "behavioral"
  | "system-design"
  | "product"
  | "mixed";

export type LanguageCode =
  | "en-IN"
  | "hi-IN"
  | "bn-IN"
  | "ta-IN"
  | "te-IN"
  | "kn-IN"
  | "ml-IN"
  | "mr-IN"
  | "gu-IN"
  | "pa-IN"
  | "or-IN";

export type BulbulModel = "bulbul:v3" | "bulbul:v4-flash";

export interface InterviewConfig {
  role: string;
  company?: string;
  difficulty: InterviewDifficulty;
  focus: InterviewFocus;
  durationMinutes: number;
  questionCount: number;
  languageCode: LanguageCode;
  speaker: string;
  ttsModel: BulbulModel;
  jobDescription?: string;
  customTopics: string[];
  interviewerPersona: "warm" | "balanced" | "challenging";
}

export interface PlannedQuestion {
  id: string;
  topic: string;
  question: string;
  intent: string;
  followUpHint: string;
  estimatedMinutes: number;
}

export interface InterviewPlan {
  title: string;
  summary: string;
  openingMessage: string;
  rubric: string[];
  keyVocabulary: string[];
  questions: PlannedQuestion[];
  modelUsed: string;
}

export interface DictateCorrection {
  original?: string;
  corrected?: string;
  [key: string]: unknown;
}

export interface DictateMetadata {
  rawTranscript: string;
  polishedText: string;
  corrections: DictateCorrection[];
  audioDurationSeconds?: number;
  model?: string;
  latencyMs?: number;
}

export interface InterviewTurn {
  id: string;
  role: "interviewer" | "candidate";
  content: string;
  timestamp: string;
  questionIndex?: number;
  topic?: string;
  dictate?: DictateMetadata;
  audioLatencyMs?: number;
  llmLatencyMs?: number;
  modelUsed?: string;
}

export interface CategoryScore {
  name: string;
  score: number;
  feedback: string;
}

export interface QuestionBreakdown {
  question: string;
  topic: string;
  score: number;
  whatWentWell: string;
  whatToImprove: string;
  strongerSample: string;
}

export interface InterviewReport {
  overallScore: number;
  verdict: "Strong Hire" | "Hire" | "Lean Hire" | "Needs Preparation";
  executiveSummary: string;
  strengths: string[];
  growthAreas: string[];
  communicationNotes: string;
  categories: CategoryScore[];
  questionBreakdowns: QuestionBreakdown[];
  nextSteps: string[];
  modelUsed: string;
  generatedAt: string;
}

export interface ApiHealthStatus {
  configured: boolean;
  chatModel: string;
  conversationModel: string;
  ttsModel: string;
  dictateModel: string;
}

export interface ResumeSectionOpinion {
  section: string;
  score: number;
  opinion: string;
  fix: string;
}

export interface ResumeBulletRewrite {
  original: string;
  improved: string;
  why: string;
}

export interface ResumeReview {
  candidateName?: string;
  inferredRole?: string;
  overallScore: number;
  atsScore: number;
  roleFitScore?: number;
  verdict: "Standout" | "Strong" | "Solid — Needs Polish" | "Major Revision Needed";
  hiringManagerOpinion: string;
  firstImpression: string;
  strengths: string[];
  redFlags: string[];
  missingKeywords: string[];
  sectionOpinions: ResumeSectionOpinion[];
  bulletRewrites: ResumeBulletRewrite[];
  quickWins: string[];
  suggestedInterviewTopics: string[];
  modelUsed: string;
  generatedAt: string;
}
