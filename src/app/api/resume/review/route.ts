import { NextResponse } from "next/server";
import {
  parseJsonFromCompletion,
  SARVAM_MODELS,
  SarvamApiError,
  sarvamChatCompletion,
} from "@/lib/sarvam";
import type { ResumeReview } from "@/lib/types";

export const runtime = "nodejs";

async function extractTextFromFile(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (name.endsWith(".txt") || name.endsWith(".md") || file.type.startsWith("text/")) {
    return buffer.toString("utf-8").trim();
  }

  if (name.endsWith(".pdf") || file.type === "application/pdf") {
    const { extractText } = await import("unpdf");
    const result = await extractText(new Uint8Array(arrayBuffer), { mergePages: true });
    const text = Array.isArray(result.text) ? result.text.join("\n") : result.text;
    return (text || "").trim();
  }

  if (
    name.endsWith(".docx") ||
    file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return (result.value || "").trim();
  }

  throw new SarvamApiError(
    "Unsupported file format. Please upload a PDF, DOCX, TXT, or MD file — or paste your resume text directly.",
    400
  );
}

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let resumeText = "";
    let targetRole = "";
    let jobDescription = "";
    let reviewTone = "candid";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      const pastedText = formData.get("resumeText")?.toString() || "";
      targetRole = formData.get("targetRole")?.toString().trim() || "";
      jobDescription = formData.get("jobDescription")?.toString().trim() || "";
      reviewTone = formData.get("tone")?.toString() || "candid";

      if (file instanceof File && file.size > 0) {
        if (file.size > 8 * 1024 * 1024) {
          return NextResponse.json(
            { error: "File is too large. Please upload a resume under 8 MB." },
            { status: 400 }
          );
        }
        resumeText = await extractTextFromFile(file);
      } else {
        resumeText = pastedText.trim();
      }
    } else {
      const body = (await req.json()) as {
        resumeText?: string;
        targetRole?: string;
        jobDescription?: string;
        tone?: string;
      };
      resumeText = (body.resumeText || "").trim();
      targetRole = (body.targetRole || "").trim();
      jobDescription = (body.jobDescription || "").trim();
      reviewTone = body.tone || "candid";
    }

    if (resumeText.length < 80) {
      return NextResponse.json(
        {
          error:
            "Not enough readable resume text found. If you uploaded a scanned image PDF, please paste the text manually.",
        },
        { status: 400 }
      );
    }

    const toneGuidance =
      reviewTone === "brutal"
        ? "Be blunt, unfiltered, and direct like a skeptical staff hiring bar-raiser reviewing 200 resumes a week."
        : reviewTone === "encouraging"
          ? "Be supportive, constructive, and confidence-building while still giving honest, specific critiques."
          : "Be candid, balanced, and sharply practical — tell the truth clearly without being unnecessarily harsh.";

    const systemPrompt = `You are an experienced hiring manager and resume strategist.
First inspect the resume carefully, then deliver sharp, honest, specific opinions backed by evidence from the actual text.
${toneGuidance}

Respond ONLY with a valid JSON object matching this exact schema (no markdown fences, no extra prose):
{
  "candidateName": "Name if visible, otherwise empty string",
  "inferredRole": "Best-fit role inferred from the resume",
  "overallScore": 74,
  "atsScore": 78,
  "roleFitScore": 72,
  "verdict": "Standout" | "Strong" | "Solid — Needs Polish" | "Major Revision Needed",
  "hiringManagerOpinion": "A candid 3-4 sentence spoken-style opinion explaining whether you would shortlist this candidate right now and why. Reference specific details from the resume.",
  "firstImpression": "1 crisp sentence describing what jumps out in a 6-second recruiter skim.",
  "strengths": ["3-4 concrete strengths directly evidenced in the resume"],
  "redFlags": ["3-4 honest critiques, weak signals, vague claims, or missing proof"],
  "missingKeywords": ["5-8 skills, concepts, or domain keywords worth adding for the target role"],
  "sectionOpinions": [
    {
      "section": "Summary / Headline | Experience & Impact | Projects | Skills & Stack | Education & Formatting",
      "score": 70,
      "opinion": "Your candid 1-2 sentence opinion on this section",
      "fix": "One concrete, actionable change"
    }
  ],
  "bulletRewrites": [
    {
      "original": "Exact weak bullet copied from the resume",
      "improved": "Stronger rewrite leading with action, scope, and measurable impact placeholder where needed",
      "why": "Short note on why the rewrite lands harder"
    }
  ],
  "quickWins": ["3 high-leverage edits the candidate can finish in under 15 minutes"],
  "suggestedInterviewTopics": ["4-6 specific topics or weak spots to probe in a live interview based on this resume"]
}

Rules:
- Ground every opinion and rewrite in the actual resume provided — never invent fake companies or metrics (use [X%] style placeholders when suggesting a missing metric).
- Omit or adjust roleFitScore cleanly (0-100) based on the target role or inferred fit.
- Return 3-4 bulletRewrites drawn from real bullets or sentences in the resume.`;

    const userPrompt = [
      targetRole ? `Target Role: ${targetRole}` : "Target Role: Infer from resume",
      jobDescription
        ? `Job Description / Requirements:\n${jobDescription.slice(0, 2200)}`
        : null,
      `Resume Content:\n${resumeText.slice(0, 14000)}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const completion = await sarvamChatCompletion({
      model: SARVAM_MODELS.reasoning,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.4,
      maxTokens: 2400,
    });

    const raw = parseJsonFromCompletion<Omit<ResumeReview, "modelUsed" | "generatedAt">>(
      completion.content
    );

    const clamp = (n: unknown, fallback = 65) =>
      Math.max(0, Math.min(100, Math.round(Number(n) || fallback)));

    const review: ResumeReview = {
      candidateName: raw.candidateName || undefined,
      inferredRole: raw.inferredRole || targetRole || undefined,
      overallScore: clamp(raw.overallScore),
      atsScore: clamp(raw.atsScore),
      roleFitScore: raw.roleFitScore !== undefined ? clamp(raw.roleFitScore) : undefined,
      verdict: raw.verdict || "Solid — Needs Polish",
      hiringManagerOpinion: raw.hiringManagerOpinion || "",
      firstImpression: raw.firstImpression || "",
      strengths: Array.isArray(raw.strengths) ? raw.strengths.slice(0, 5) : [],
      redFlags: Array.isArray(raw.redFlags) ? raw.redFlags.slice(0, 5) : [],
      missingKeywords: Array.isArray(raw.missingKeywords) ? raw.missingKeywords.slice(0, 10) : [],
      sectionOpinions: Array.isArray(raw.sectionOpinions) ? raw.sectionOpinions.slice(0, 6) : [],
      bulletRewrites: Array.isArray(raw.bulletRewrites) ? raw.bulletRewrites.slice(0, 5) : [],
      quickWins: Array.isArray(raw.quickWins) ? raw.quickWins.slice(0, 5) : [],
      suggestedInterviewTopics: Array.isArray(raw.suggestedInterviewTopics)
        ? raw.suggestedInterviewTopics.slice(0, 8)
        : [],
      modelUsed: completion.model,
      generatedAt: new Date().toISOString(),
    };

    return NextResponse.json({
      review,
      extractedCharacters: resumeText.length,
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
      { error: "Unexpected error while checking the resume." },
      { status: 500 }
    );
  }
}
