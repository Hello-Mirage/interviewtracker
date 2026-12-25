import { NextResponse } from "next/server";
import { z } from "zod";
import {
  parseJsonFromCompletion,
  SARVAM_MODELS,
  SarvamApiError,
  sarvamChatCompletion,
} from "@/lib/sarvam";
import type { InterviewReport } from "@/lib/types";

const evaluateSchema = z.object({
  config: z.object({
    role: z.string(),
    difficulty: z.string(),
    focus: z.string(),
    company: z.string().optional(),
  }),
  plan: z.object({
    title: z.string(),
    rubric: z.array(z.string()),
    questions: z.array(
      z.object({
        topic: z.string(),
        question: z.string(),
        intent: z.string(),
      })
    ),
  }),
  transcript: z.array(
    z.object({
      role: z.enum(["interviewer", "candidate"]),
      content: z.string(),
      topic: z.string().optional(),
    })
  ),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = evaluateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid evaluation payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { config, plan, transcript } = parsed.data;
    const formattedTranscript = transcript
      .map((t) => `${t.role === "interviewer" ? "Interviewer" : "Candidate"}: ${t.content}`)
      .join("\n\n");

    const systemPrompt = `You are a calibrated hiring bar-raiser evaluating an interview transcript.
Respond ONLY with a valid JSON object matching this exact schema (no markdown fences):
{
  "overallScore": 78,
  "verdict": "Strong Hire" | "Hire" | "Lean Hire" | "Needs Preparation",
  "executiveSummary": "2-3 crisp sentences summarizing overall performance",
  "strengths": ["3 concrete evidence-backed strengths"],
  "growthAreas": ["3 concrete gaps or missed opportunities"],
  "communicationNotes": "1-2 sentences on structure, clarity, conciseness, and ownership",
  "categories": [
    { "name": "Rubric Dimension", "score": 80, "feedback": "1 concise sentence" }
  ],
  "questionBreakdowns": [
    {
      "question": "Question asked",
      "topic": "Topic",
      "score": 76,
      "whatWentWell": "Specific positive signal",
      "whatToImprove": "Specific gap to close",
      "strongerSample": "A crisp 2-sentence example of how a bar-raising answer frames it"
    }
  ],
  "nextSteps": ["3 practical prep actions before the next real interview"]
}

Score strictly and honestly from 0 to 100 based solely on evidence in the transcript. If the interview ended early with few answers, reflect that accurately without inflating scores.`;

    const userPrompt = `Role: ${config.role} (${config.difficulty}, ${config.focus})
${config.company ? `Company: ${config.company}` : ""}
Interview Title: ${plan.title}
Rubric Dimensions: ${plan.rubric.join(", ")}

Transcript:
${formattedTranscript.slice(0, 14000)}`;

    const completion = await sarvamChatCompletion({
      model: SARVAM_MODELS.reasoning,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.3,
      maxTokens: 2200,
    });

    const parsedReport = parseJsonFromCompletion<Omit<InterviewReport, "modelUsed" | "generatedAt">>(
      completion.content
    );

    const report: InterviewReport = {
      overallScore: Math.max(0, Math.min(100, Math.round(Number(parsedReport.overallScore) || 0))),
      verdict: parsedReport.verdict || "Lean Hire",
      executiveSummary: parsedReport.executiveSummary || "",
      strengths: Array.isArray(parsedReport.strengths) ? parsedReport.strengths.slice(0, 5) : [],
      growthAreas: Array.isArray(parsedReport.growthAreas) ? parsedReport.growthAreas.slice(0, 5) : [],
      communicationNotes: parsedReport.communicationNotes || "",
      categories: Array.isArray(parsedReport.categories) ? parsedReport.categories.slice(0, 6) : [],
      questionBreakdowns: Array.isArray(parsedReport.questionBreakdowns)
        ? parsedReport.questionBreakdowns.slice(0, 10)
        : [],
      nextSteps: Array.isArray(parsedReport.nextSteps) ? parsedReport.nextSteps.slice(0, 5) : [],
      modelUsed: completion.model,
      generatedAt: new Date().toISOString(),
    };

    return NextResponse.json({
      report,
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
      { error: "Unexpected error generating interview scorecard." },
      { status: 500 }
    );
  }
}
