import { NextResponse } from "next/server";
import { isSarvamConfigured, SARVAM_MODELS } from "@/lib/sarvam";
import type { ApiHealthStatus } from "@/lib/types";

export async function GET() {
  const payload: ApiHealthStatus = {
    configured: isSarvamConfigured(),
    chatModel: SARVAM_MODELS.reasoning,
    conversationModel: SARVAM_MODELS.conversation,
    ttsModel: SARVAM_MODELS.tts,
    dictateModel: SARVAM_MODELS.dictate,
  };

  return NextResponse.json(payload);
}
