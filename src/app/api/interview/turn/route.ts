import { NextResponse } from "next/server";
import { z } from "zod";
import { getLanguageLabel } from "@/lib/presets";
import {
  SARVAM_MODELS,
  SarvamApiError,
  sarvamChatCompletion,
  type ChatMessage,
} from "@/lib/sarvam";
import type { LanguageCode } from "@/lib/types";

const turnSchema = z.object({
  config: z.object({
    role: z.string(),
    company: z.string().optional(),
    difficulty: z.enum(["foundational", "intermediate", "senior", "staff"]),
    focus: z.enum(["technical", "behavioral", "system-design", "product", "mixed"]),
    languageCode: z.string(),
    interviewerPersona: z.enum(["warm", "balanced", "challenging"]),
  }),
  plan: z.object({
    title: z.string(),
    rubric: z.array(z.string()),
    questions: z.array(
      z.object({
        id: z.string(),
        topic: z.string(),
        question: z.string(),
        intent: z.string(),
        followUpHint: z.string(),
      })
    ),
  }),
  history: z.array(
    z.object({
      role: z.enum(["interviewer", "candidate"]),
      content: z.string(),
    })
  ),
  currentQuestionIndex: z.number().int().min(0),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = turnSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid turn payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { config, plan, history, currentQuestionIndex } = parsed.data;
    const languageLabel = getLanguageLabel(config.languageCode as LanguageCode);
    const totalQuestions = plan.questions.length;
    const currentQ = plan.questions[Math.min(currentQuestionIndex, Math.max(0, totalQuestions - 1))];
    const candidateTurns = history.filter((h) => h.role === "candidate").length;

    const shouldWrapUp = candidateTurns >= totalQuestions + 1;
    const nextQuestionIndex = Math.min(currentQuestionIndex + 1, Math.max(0, totalQuestions - 1));
    const nextQ = plan.questions[nextQuestionIndex];

    const personaGuidance =
      config.interviewerPersona === "warm"
        ? "Be encouraging, collaborative, and conversational while keeping high standards."
        : config.interviewerPersona === "challenging"
          ? "Be crisp, incisive, and probe deeply for trade-offs, metrics, and edge cases."
          : "Be calm, fair, respectful, and focused on real engineering/role signal.";

    const systemPrompt = `You are conducting a live voice interview for the role of "${config.role}" (${config.difficulty}, ${config.focus})${config.company ? ` at ${config.company}` : ""}.
Respond strictly in ${languageLabel} (${config.languageCode}) using natural, spoken prose suitable for text-to-speech.
${personaGuidance}

Critical output rules:
- Keep responses concise: 2 to 4 spoken sentences max.
- Never use markdown, bullet points, asterisks, emojis, headings, or stage directions.
- Acknowledge something specific from the candidate's last answer before asking your next question.
- Do NOT reveal the rubric or give full textbook answers.
${
  shouldWrapUp
    ? `- All core questions have been covered. Thank the candidate warmly for their time, mention that their detailed scorecard is ready to generate, and keep your closing to 2 sentences.`
    : `- We are currently on question ${Math.min(currentQuestionIndex + 1, totalQuestions)} of ${totalQuestions}: "${currentQ?.question ?? ""}" (Topic: ${currentQ?.topic ?? ""}).
- If the candidate just gave a brief intro or a complete answer, transition smoothly to the next planned question: "${nextQ?.question ?? currentQ?.question ?? ""}".
- If their answer was very thin or skipped the core trade-off, ask one crisp follow-up angle: ${currentQ?.followUpHint || "probe their concrete decision and impact"}.`
}`;

    const messages: ChatMessage[] = [
      { role: "system", content: systemPrompt },
      ...history.slice(-14).map<ChatMessage>((turn) => ({
        role: turn.role === "interviewer" ? "assistant" : "user",
        content: turn.content,
      })),
    ];

    const completion = await sarvamChatCompletion({
      model: SARVAM_MODELS.conversation,
      messages,
      temperature: 0.65,
      maxTokens: 320,
    });

    const cleanReply = completion.content
      .replace(/[*_`#]+/g, "")
      .replace(/\s+/g, " ")
      .trim();

    const advanceQuestion = !shouldWrapUp && candidateTurns >= 1 && currentQuestionIndex < totalQuestions - 1;

    return NextResponse.json({
      reply: cleanReply,
      nextQuestionIndex: advanceQuestion ? currentQuestionIndex + 1 : currentQuestionIndex,
      shouldConclude: shouldWrapUp,
      modelUsed: completion.model,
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
      { error: "Unexpected error generating interviewer response." },
      { status: 500 }
    );
  }
}
