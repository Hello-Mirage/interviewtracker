import type { BulbulModel, DictateCorrection, LanguageCode } from "./types";

const SARVAM_BASE_URL = (process.env.SARVAM_BASE_URL || "https://api.sarvam.ai").replace(/\/$/, "");

export const SARVAM_MODELS = {
  reasoning: process.env.SARVAM_CHAT_MODEL || "sarvam-105b",
  conversation: process.env.SARVAM_CONVERSATION_MODEL || "sarvam-105b-conversations",
  dictate: process.env.SARVAM_DICTATE_MODEL || "dictate",
  tts: (process.env.SARVAM_TTS_MODEL as BulbulModel) || "bulbul:v3",
} as const;

export function isSarvamConfigured(): boolean {
  return Boolean(process.env.SARVAM_API_KEY && process.env.SARVAM_API_KEY.trim().length > 0);
}

export function getSarvamApiKey(): string {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) {
    throw new SarvamApiError(
      "SARVAM_API_KEY is not configured. Add it to .env.local to enable live Sarvam 105B, Dictate, and Bulbul API calls.",
      503
    );
  }
  return key;
}

export class SarvamApiError extends Error {
  status: number;
  details?: string;

  constructor(message: string, status = 500, details?: string) {
    super(message);
    this.name = "SarvamApiError";
    this.status = status;
    this.details = details;
  }
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatCompletionOptions {
  model?: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
}

export interface ChatCompletionResult {
  content: string;
  model: string;
  latencyMs: number;
}

export async function sarvamChatCompletion({
  model = SARVAM_MODELS.reasoning,
  messages,
  temperature = 0.6,
  maxTokens = 1400,
}: ChatCompletionOptions): Promise<ChatCompletionResult> {
  const apiKey = getSarvamApiKey();
  const startedAt = Date.now();

  const response = await fetch(`${SARVAM_BASE_URL}/v2/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new SarvamApiError(
      `Sarvam 105B request failed (${response.status})`,
      response.status,
      errorText.slice(0, 500)
    );
  }

  const data = (await response.json()) as {
    model?: string;
    choices?: { message?: { content?: string } }[];
  };

  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new SarvamApiError("Sarvam 105B returned an empty completion.", 502);
  }

  return {
    content,
    model: data.model || model,
    latencyMs: Date.now() - startedAt,
  };
}

export interface DictateOptions {
  audioBlob: Blob;
  filename: string;
  languageCode?: LanguageCode | "unknown";
  vocabulary?: string[];
  context?: string;
  style?: string;
}

export interface DictateResult {
  transcript: string;
  text: string;
  corrections: DictateCorrection[];
  model: string;
  audioDurationSeconds?: number;
  latencyMs: number;
}

export async function sarvamDictate({
  audioBlob,
  filename,
  languageCode = "en-IN",
  vocabulary,
  context,
  style,
}: DictateOptions): Promise<DictateResult> {
  const apiKey = getSarvamApiKey();
  const startedAt = Date.now();

  const formData = new FormData();
  formData.append("file", audioBlob, filename || "answer.webm");
  formData.append("language_code", languageCode);
  formData.append("model", SARVAM_MODELS.dictate);

  if (vocabulary && vocabulary.length > 0) {
    formData.append("vocabulary", JSON.stringify(vocabulary.slice(0, 40)));
  }

  if (context) {
    formData.append("context", JSON.stringify({ background: context.slice(0, 600) }));
  }

  if (style) {
    formData.append("style", JSON.stringify({ instructions: style }));
  }

  const response = await fetch(`${SARVAM_BASE_URL}/v2/dictate`, {
    method: "POST",
    headers: {
      "api-subscription-key": apiKey,
    },
    body: formData,
    cache: "no-store",
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new SarvamApiError(
      `Sarvam Dictate request failed (${response.status})`,
      response.status,
      errorText.slice(0, 500)
    );
  }

  const data = (await response.json()) as {
    transcript?: string;
    text?: string;
    output?: { text?: string };
    corrections?: DictateCorrection[];
    model?: string;
    usage?: { audio_duration_s?: number };
  };

  const rawTranscript = (data.transcript ?? data.text ?? "").trim();
  const polishedText = (data.text ?? data.output?.text ?? rawTranscript).trim();

  return {
    transcript: rawTranscript,
    text: polishedText,
    corrections: Array.isArray(data.corrections) ? data.corrections : [],
    model: data.model || SARVAM_MODELS.dictate,
    audioDurationSeconds: data.usage?.audio_duration_s,
    latencyMs: Date.now() - startedAt,
  };
}

export interface BulbulOptions {
  text: string;
  languageCode: LanguageCode;
  speaker?: string;
  model?: BulbulModel;
  pace?: number;
  speechSampleRate?: number;
}

export interface BulbulResult {
  audioBase64: string;
  mimeType: string;
  model: string;
  speaker: string;
  latencyMs: number;
}

export async function sarvamBulbulSpeak({
  text,
  languageCode,
  speaker = "priya",
  model = SARVAM_MODELS.tts,
  pace = 1.0,
  speechSampleRate = 24000,
}: BulbulOptions): Promise<BulbulResult> {
  const apiKey = getSarvamApiKey();
  const startedAt = Date.now();
  const trimmedText = text.trim().slice(0, 2400);

  if (!trimmedText) {
    throw new SarvamApiError("Cannot synthesize empty text.", 400);
  }

  const response = await fetch(`${SARVAM_BASE_URL}/text-to-speech`, {
    method: "POST",
    headers: {
      "api-subscription-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text: trimmedText,
      target_language_code: languageCode,
      model,
      speaker,
      pace,
      speech_sample_rate: speechSampleRate,
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new SarvamApiError(
      `Sarvam Bulbul TTS request failed (${response.status})`,
      response.status,
      errorText.slice(0, 500)
    );
  }

  const data = (await response.json()) as {
    audios?: string[];
  };

  const audioBase64 = data.audios?.[0];
  if (!audioBase64) {
    throw new SarvamApiError("Sarvam Bulbul returned no audio output.", 502);
  }

  return {
    audioBase64,
    mimeType: "audio/wav",
    model,
    speaker,
    latencyMs: Date.now() - startedAt,
  };
}

/**
 * Extracts and parses a JSON object from an LLM completion, handling optional markdown fences.
 */
export function parseJsonFromCompletion<T>(raw: string): T {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new SarvamApiError("Failed to parse structured JSON from Sarvam 105B response.", 502);
  }
}
