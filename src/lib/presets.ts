import type { BulbulModel, InterviewConfig, LanguageCode } from "./types";

export interface RolePreset {
  id: string;
  label: string;
  role: string;
  difficulty: InterviewConfig["difficulty"];
  focus: InterviewConfig["focus"];
  customTopics: string[];
  description: string;
  questionCount: number;
  durationMinutes: number;
}

export const ROLE_PRESETS: RolePreset[] = [
  {
    id: "frontend",
    label: "Frontend Engineer",
    role: "Senior Frontend Engineer",
    difficulty: "senior",
    focus: "technical",
    customTopics: ["React performance", "Accessibility", "State architecture", "Core Web Vitals"],
    description: "UI architecture, rendering optimization, and product craft.",
    questionCount: 5,
    durationMinutes: 20,
  },
  {
    id: "backend-sys",
    label: "Backend & Systems",
    role: "Staff Backend Engineer",
    difficulty: "staff",
    focus: "system-design",
    customTopics: ["Distributed caching", "Queues & idempotency", "Observability", "Data modeling"],
    description: "High-throughput APIs, reliability trade-offs, and scale.",
    questionCount: 5,
    durationMinutes: 25,
  },
  {
    id: "ml-ai",
    label: "AI / ML Engineer",
    role: "Applied AI Engineer",
    difficulty: "intermediate",
    focus: "mixed",
    customTopics: ["RAG evaluation", "Latency & streaming", "Prompt reliability", "Model selection"],
    description: "Production LLM pipelines, evals, and voice-first systems.",
    questionCount: 5,
    durationMinutes: 20,
  },
  {
    id: "pm",
    label: "Product Manager",
    role: "Senior Product Manager",
    difficulty: "senior",
    focus: "product",
    customTopics: ["North star metrics", "Discovery", "Prioritization", "Go-to-market"],
    description: "Ambiguous problem framing, metrics, and stakeholder judgment.",
    questionCount: 5,
    durationMinutes: 20,
  },
  {
    id: "behavioral",
    label: "Leadership & Behavioral",
    role: "Engineering Manager",
    difficulty: "senior",
    focus: "behavioral",
    customTopics: ["Conflict resolution", "Mentorship", "Ownership", "Delivery under ambiguity"],
    description: "STAR-based leadership stories and team effectiveness.",
    questionCount: 5,
    durationMinutes: 20,
  },
];

export const LANGUAGE_OPTIONS: { code: LanguageCode; label: string; native: string }[] = [
  { code: "en-IN", label: "English (India)", native: "English" },
  { code: "hi-IN", label: "Hindi", native: "हिन्दी" },
  { code: "bn-IN", label: "Bengali", native: "বাংলা" },
  { code: "ta-IN", label: "Tamil", native: "தமிழ்" },
  { code: "te-IN", label: "Telugu", native: "తెలుగు" },
  { code: "mr-IN", label: "Marathi", native: "मराठी" },
  { code: "kn-IN", label: "Kannada", native: "ಕನ್ನಡ" },
  { code: "ml-IN", label: "Malayalam", native: "മലയാളം" },
  { code: "gu-IN", label: "Gujarati", native: "ગુજરાતી" },
  { code: "pa-IN", label: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { code: "or-IN", label: "Odia", native: "ଓଡ଼ିଆ" },
];

export const SPEAKER_OPTIONS: Record<
  BulbulModel,
  { id: string; label: string; tone: string }[]
> = {
  "bulbul:v3": [
    { id: "shubh", label: "Shubh", tone: "Warm, balanced (Male)" },
    { id: "priya", label: "Priya", tone: "Crisp, clear (Female)" },
    { id: "rahul", label: "Rahul", tone: "Calm, analytical (Male)" },
    { id: "neha", label: "Neha", tone: "Friendly, engaging (Female)" },
    { id: "rohan", label: "Rohan", tone: "Direct, confident (Male)" },
    { id: "kavya", label: "Kavya", tone: "Articulate, poised (Female)" },
    { id: "simran", label: "Simran", tone: "Bright, conversational (Female)" },
    { id: "pooja", label: "Pooja", tone: "Composed, thoughtful (Female)" },
  ],
  "bulbul:v4-flash": [
    { id: "simran_en_customer", label: "Simran (v4 Flash)", tone: "Ultra-low latency English" },
    { id: "ishita_enhi_companion", label: "Ishita (v4 Flash)", tone: "Natural En-Hi bilingual" },
    { id: "shubh_enhi_ads", label: "Shubh (v4 Flash)", tone: "Expressive En-Hi voice" },
  ],
};

export const DEFAULT_CONFIG: InterviewConfig = {
  role: "Senior Frontend Engineer",
  company: "",
  difficulty: "senior",
  focus: "mixed",
  durationMinutes: 20,
  questionCount: 5,
  languageCode: "en-IN",
  speaker: "priya",
  ttsModel: "bulbul:v3",
  jobDescription: "",
  customTopics: ["React performance", "System trade-offs", "Debugging production issues"],
  interviewerPersona: "balanced",
};

export function getLanguageLabel(code: LanguageCode): string {
  return LANGUAGE_OPTIONS.find((l) => l.code === code)?.label ?? code;
}
