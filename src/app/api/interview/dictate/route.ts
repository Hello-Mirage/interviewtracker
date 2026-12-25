import { NextResponse } from "next/server";
import { SarvamApiError, sarvamDictate } from "@/lib/sarvam";
import type { LanguageCode } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof Blob) || file.size === 0) {
      return NextResponse.json(
        { error: "Audio file is missing or empty." },
        { status: 400 }
      );
    }

    const languageCode = (formData.get("language_code")?.toString() || "en-IN") as
      | LanguageCode
      | "unknown";
    const vocabularyRaw = formData.get("vocabulary")?.toString();
    const context = formData.get("context")?.toString() || undefined;

    let vocabulary: string[] = [];
    if (vocabularyRaw) {
      try {
        const parsed = JSON.parse(vocabularyRaw);
        if (Array.isArray(parsed)) {
          vocabulary = parsed.filter((v): v is string => typeof v === "string");
        }
      } catch {
        vocabulary = [];
      }
    }

    const filename =
      file instanceof File && file.name ? file.name : "candidate-answer.webm";

    const result = await sarvamDictate({
      audioBlob: file,
      filename,
      languageCode,
      vocabulary,
      context,
      style:
        "Clean up filler words and false starts while preserving technical accuracy, numbers, acronyms, and the candidate's natural voice.",
    });

    return NextResponse.json({
      rawTranscript: result.transcript,
      polishedText: result.text,
      corrections: result.corrections,
      model: result.model,
      audioDurationSeconds: result.audioDurationSeconds,
      latencyMs: result.latencyMs,
    });
  } catch (err) {
    if (err instanceof SarvamApiError) {
      return NextResponse.json(
        { error: err.message, details: err.details },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Unexpected error during speech dictation." },
      { status: 500 }
    );
  }
}
