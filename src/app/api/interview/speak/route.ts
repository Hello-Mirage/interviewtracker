import { NextResponse } from "next/server";
import { z } from "zod";
import { SarvamApiError, sarvamBulbulSpeak } from "@/lib/sarvam";
import type { LanguageCode } from "@/lib/types";

const speakSchema = z.object({
  text: z.string().min(1).max(2400),
  languageCode: z.string().min(2).max(10).default("en-IN"),
  speaker: z.string().min(1).max(80).default("priya"),
  model: z.enum(["bulbul:v3", "bulbul:v4-flash"]).optional(),
  pace: z.number().min(0.6).max(1.6).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = speakSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid speech synthesis request.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await sarvamBulbulSpeak({
      text: parsed.data.text,
      languageCode: parsed.data.languageCode as LanguageCode,
      speaker: parsed.data.speaker,
      model: parsed.data.model,
      pace: parsed.data.pace ?? 1.0,
    });

    return NextResponse.json({
      audioBase64: result.audioBase64,
      mimeType: result.mimeType,
      model: result.model,
      speaker: result.speaker,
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
      { error: "Unexpected error synthesizing voice audio." },
      { status: 500 }
    );
  }
}
