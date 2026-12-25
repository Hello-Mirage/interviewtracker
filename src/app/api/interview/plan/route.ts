import { NextResponse } from "next/server";
import { z } from "zod";
import { getLanguageLabel } from "@/lib/presets";
import {
  parseJsonFromCompletion,
  SARVAM_MODELS,
  SarvamApiError,
  sarvamChatCompletion,
} from "@/lib/sarvam";
import type { InterviewPlan, LanguageCode } from "@/lib/types";

const configSchema = z.object({
  role: z.string().min(2).max(120),
  company: z.string().max(100).optional(),
  difficulty: z.enum(["foundational", "intermediate", "senior", "staff"]),
  focus: z.enum(["technical", "behavioral", "system-design", "product", "mixed"]),
  durationMinutes: z.number().int().min(5).max(90),
  questionCount: z.number().int().min(2).max(12),
  languageCode: z.string().min(2).max(10),
  speaker: z.string().min(1).max(80),
  ttsModel: z.enum(["bulbul:v3", "bulbul:v4-flash"]),
  jobDescription: z.string().max(4000).optional(),
  customTopics: z.array(z.string().max(80)).max(12),
  interviewerPersona: z.enum(["warm", "balanced", "challenging"]),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = configSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid interview configuration.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const cfg = parsed.data;
    const languageLabel = getLanguageLabel(cfg.languageCode as LanguageCode);

    const systemPrompt = `You are a principal hiring architect designing a realistic, high-signal voice interview plan.
Respond ONLY with a valid JSON object matching this exact schema (no markdown fences, no commentary):
{
  "title": "short interview title",
  "summary": "1-2 sentence overview of what this interview assesses",
  "openingMessage": "Natural, warm spoken greeting (2-3 sentences max) written for text-to-speech in ${languageLabel}. Introduce yourself briefly as the interviewer and ask the candidate to give a concise intro before diving in.",
  "rubric": ["4 concise evaluation dimensions"],
  "keyVocabulary": ["8-15 domain terms, acronyms, or names the candidate might say so speech dictation spells them accurately"],
  "questions": [
    {
      "id": "q1",
      "topic": "short topic label",
      "question": "Crisp spoken interview question in ${languageLabel}, no markdown or bullet lists",
      "intent": "What strong signal looks like",
      "followUpHint": "Smart probing follow-up angle",
      "estimatedMinutes": 4
    }
  ]
}

Guidelines:
- Keep every question and openingMessage natural to speak aloud via TTS (no asterisks, numbered lists, or code blocks).
- Tailor depth strictly to the "${cfg.difficulty}" level and "${cfg.focus}" focus.
- Include exactly ${cfg.questionCount} distinct questions.`;

    const userPrompt = [
      `Target Role: ${cfg.role}`,
      cfg.company ? `Company Context: ${cfg.company}` : null,
      `Level: ${cfg.difficulty}`,
      `Interview Focus: ${cfg.focus}`,
      `Duration: ${cfg.durationMinutes} minutes (${cfg.questionCount} core questions)`,
      `Interviewer Style: ${cfg.interviewerPersona}`,
      `Interview Language: ${languageLabel} (${cfg.languageCode})`,
      cfg.customTopics.length > 0 ? `Priority Topics: ${cfg.customTopics.join(", ")}` : null,
      cfg.jobDescription?.trim()
        ? `Job Description Excerpt:\n${cfg.jobDescription.trim().slice(0, 2000)}`
        : null,
    ]
      .filter(Boolean)
      .join("\n");

    const completion = await sarvamChatCompletion({
      model: SARVAM_MODELS.reasoning,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.5,
      maxTokens: 1800,
    });

    const rawPlan = parseJsonFromCompletion<Omit<InterviewPlan, "modelUsed">>(completion.content);

    const plan: InterviewPlan = {
      title: rawPlan.title || `${cfg.role} Interview`,
      summary: rawPlan.summary || `Structured ${cfg.focus} interview calibrated for ${cfg.difficulty} level.`,
      openingMessage: rawPlan.openingMessage,
      rubric: Array.isArray(rawPlan.rubric) ? rawPlan.rubric.slice(0, 6) : [],
      keyVocabulary: Array.isArray(rawPlan.keyVocabulary) ? rawPlan.keyVocabulary.slice(0, 25) : [],
      questions: Array.isArray(rawPlan.questions)
        ? rawPlan.questions.map((q, idx) => ({
            id: q.id || `q${idx + 1}`,
            topic: q.topic || `Topic ${idx + 1}`,
            question: q.question,
            intent: q.intent || "",
            followUpHint: q.followUpHint || "",
            estimatedMinutes: Number(q.estimatedMinutes) || Math.max(2, Math.round(cfg.durationMinutes / cfg.questionCount)),
          }))
        : [],
      modelUsed: completion.model,
    };

    if (!plan.openingMessage || plan.questions.length === 0) {
      throw new SarvamApiError("Sarvam 105B returned an incomplete interview plan.", 502);
    }

    return NextResponse.json({
      plan,
      latencyMs: completion.latencyMs,
    });
  } catch (err) {
    if (err instanceof SarvamApiError) {
      return NextResponse.json(
        { error: err.message, details: err.details },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Unexpected error while generating interview plan." },
      { status: 500 }
    );
  }
}
