"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flag,
  Loader2,
  Mic,
  RotateCcw,
  Send,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { getLanguageLabel } from "@/lib/presets";
import type { DictateMetadata, InterviewConfig, InterviewPlan, InterviewTurn } from "@/lib/types";
import { VoiceOrb } from "./VoiceOrb";

interface LiveInterviewRoomProps {
  config: InterviewConfig;
  plan: InterviewPlan;
  turns: InterviewTurn[];
  currentQuestionIndex: number;
  shouldConclude: boolean;
  onAddTurn: (turn: InterviewTurn) => void;
  onAdvanceQuestion: (nextIndex: number, conclude: boolean) => void;
  onEndInterview: () => void;
  isEvaluating: boolean;
}

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function LiveInterviewRoom({
  config,
  plan,
  turns,
  currentQuestionIndex,
  shouldConclude,
  onAddTurn,
  onAdvanceQuestion,
  onEndInterview,
  isEvaluating,
}: LiveInterviewRoomProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [statusPhase, setStatusPhase] = useState<"idle" | "speaking" | "listening" | "thinking">(
    "idle"
  );
  const [typedAnswer, setTypedAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [expandedDiffId, setExpandedDiffId] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const spokenTurnIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isRecording) {
      setRecordingSeconds(0);
      return;
    }
    const timer = setInterval(() => setRecordingSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, busyLabel]);

  const stopAudioMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      stopAudioMeter();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      audioElRef.current?.pause();
    };
  }, [stopAudioMeter]);

  const playBulbulAudio = useCallback(
    async (text: string) => {
      if (!text.trim()) return;
      try {
        setStatusPhase("speaking");
        const res = await fetch("/api/interview/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            languageCode: config.languageCode,
            speaker: config.speaker,
            model: config.ttsModel,
            pace: 1.0,
          }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(data.error || "Bulbul voice playback failed.");
          setStatusPhase("idle");
          return;
        }

        const data = (await res.json()) as {
          audioBase64: string;
          mimeType: string;
        };

        if (audioElRef.current) {
          audioElRef.current.pause();
        }

        const audio = new Audio(`data:${data.mimeType};base64,${data.audioBase64}`);
        audioElRef.current = audio;

        audio.onended = () => setStatusPhase("idle");
        audio.onerror = () => setStatusPhase("idle");
        await audio.play();
      } catch {
        setStatusPhase("idle");
      }
    },
    [config.languageCode, config.speaker, config.ttsModel]
  );

  // Auto-speak the latest interviewer turn once
  useEffect(() => {
    if (!autoSpeak || turns.length === 0) return;
    const last = turns[turns.length - 1];
    if (last.role === "interviewer" && !spokenTurnIdsRef.current.has(last.id)) {
      spokenTurnIdsRef.current.add(last.id);
      playBulbulAudio(last.content);
    }
  }, [turns, autoSpeak, playBulbulAudio]);

  const submitCandidateAnswer = useCallback(
    async (answerText: string, dictate?: DictateMetadata) => {
      const cleaned = answerText.trim();
      if (!cleaned) return;

      setError(null);
      const candidateTurn: InterviewTurn = {
        id: `cand-${Date.now()}`,
        role: "candidate",
        content: cleaned,
        timestamp: new Date().toISOString(),
        questionIndex: currentQuestionIndex,
        topic: plan.questions[currentQuestionIndex]?.topic,
        dictate,
      };

      onAddTurn(candidateTurn);
      setTypedAnswer("");
      setStatusPhase("thinking");
      setBusyLabel("Sarvam 105B is crafting the next question…");

      try {
        const nextHistory = [...turns, candidateTurn].map((t) => ({
          role: t.role,
          content: t.content,
        }));

        const res = await fetch("/api/interview/turn", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            config: {
              role: config.role,
              company: config.company,
              difficulty: config.difficulty,
              focus: config.focus,
              languageCode: config.languageCode,
              interviewerPersona: config.interviewerPersona,
            },
            plan: {
              title: plan.title,
              rubric: plan.rubric,
              questions: plan.questions,
            },
            history: nextHistory,
            currentQuestionIndex,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to get interviewer response.");
        }

        const aiTurn: InterviewTurn = {
          id: `int-${Date.now()}`,
          role: "interviewer",
          content: data.reply,
          timestamp: new Date().toISOString(),
          questionIndex: data.nextQuestionIndex,
          topic: plan.questions[data.nextQuestionIndex]?.topic,
          llmLatencyMs: data.latencyMs,
          modelUsed: data.modelUsed,
        };

        onAdvanceQuestion(data.nextQuestionIndex, Boolean(data.shouldConclude));
        onAddTurn(aiTurn);
        setBusyLabel(null);
        if (!autoSpeak) {
          setStatusPhase("idle");
        }
      } catch (err) {
        setBusyLabel(null);
        setStatusPhase("idle");
        setError(err instanceof Error ? err.message : "Could not reach interviewer model.");
      }
    },
    [config, currentQuestionIndex, onAddTurn, onAdvanceQuestion, plan, turns, autoSpeak]
  );

  const transcribeAndSend = useCallback(
    async (blob: Blob) => {
      setStatusPhase("thinking");
      setBusyLabel("Polishing your speech with Sarvam Dictate…");
      setError(null);

      try {
        const formData = new FormData();
        formData.append("file", blob, "candidate-answer.webm");
        formData.append("language_code", config.languageCode);
        if (plan.keyVocabulary.length > 0) {
          formData.append("vocabulary", JSON.stringify(plan.keyVocabulary));
        }
        formData.append(
          "context",
          `Live interview for ${config.role}. Current question: ${
            plan.questions[currentQuestionIndex]?.question ?? ""
          }`
        );

        const res = await fetch("/api/interview/dictate", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Sarvam Dictate failed to transcribe audio.");
        }

        const text = (data.polishedText || data.rawTranscript || "").trim();
        if (!text) {
          setBusyLabel(null);
          setStatusPhase("idle");
          setError("No clear speech detected. Try speaking a bit closer to the microphone.");
          return;
        }

        const dictateMeta: DictateMetadata = {
          rawTranscript: data.rawTranscript || text,
          polishedText: text,
          corrections: Array.isArray(data.corrections) ? data.corrections : [],
          audioDurationSeconds: data.audioDurationSeconds,
          model: data.model,
          latencyMs: data.latencyMs,
        };

        await submitCandidateAnswer(text, dictateMeta);
      } catch (err) {
        setBusyLabel(null);
        setStatusPhase("idle");
        setError(err instanceof Error ? err.message : "Dictate transcription error.");
      }
    },
    [config.languageCode, config.role, currentQuestionIndex, plan.keyVocabulary, plan.questions, submitCandidateAnswer]
  );

  const startRecording = async () => {
    setError(null);
    if (audioElRef.current) {
      audioElRef.current.pause();
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Setup live audio level visualizer
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioContextClass();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const buffer = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(buffer);
        const avg = buffer.reduce((sum, v) => sum + v, 0) / buffer.length;
        setAudioLevel(Math.min(1, avg / 90));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        stopAudioMeter();
        stream.getTracks().forEach((t) => t.stop());
        if (blob.size > 0) {
          void transcribeAndSend(blob);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setStatusPhase("listening");
    } catch {
      setError(
        "Microphone access denied or unavailable. Allow mic permissions in your browser or type your answer below."
      );
      setStatusPhase("idle");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedAnswer.trim() || busyLabel || isRecording) return;
    void submitCandidateAnswer(typedAnswer);
  };

  const candidateTurnCount = turns.filter((t) => t.role === "candidate").length;

  return (
    <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:px-8">
      {/* Main live voice stage & transcript */}
      <div className="flex flex-col gap-5 lg:col-span-8">
        {/* Session top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#12161F] px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <h2 className="truncate text-sm font-semibold text-white">{plan.title}</h2>
            </div>
            <p className="mt-0.5 text-xs text-zinc-400">
              {getLanguageLabel(config.languageCode)} · Voice: {config.speaker} ({config.ttsModel})
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/30 px-3 py-1 font-mono text-xs text-zinc-200">
              <Clock className="h-3.5 w-3.5 text-amber-400" />
              {formatClock(elapsedSeconds)}
            </span>

            <button
              type="button"
              onClick={() => {
                if (autoSpeak && audioElRef.current) {
                  audioElRef.current.pause();
                  setStatusPhase("idle");
                }
                setAutoSpeak((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.09]"
              title="Toggle automatic Bulbul voice playback"
            >
              {autoSpeak ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-amber-400" />
                  Voice On
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-zinc-500" />
                  Muted
                </>
              )}
            </button>
          </div>
        </div>

        {/* Voice Orb Stage */}
        <div className="flex flex-col items-center justify-center rounded-3xl border border-white/10 bg-gradient-to-b from-[#141925] to-[#0E121A] px-6 py-8">
          <VoiceOrb mode={statusPhase} audioLevel={audioLevel} />

          {error && (
            <div className="mt-4 w-full max-w-lg rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-center text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* Primary record controls */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {!isRecording ? (
              <button
                type="button"
                onClick={startRecording}
                disabled={Boolean(busyLabel) || isEvaluating}
                className="inline-flex items-center gap-2.5 rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 px-6 py-3 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Mic className="h-4 w-4" />
                {candidateTurnCount === 0 ? "Record Answer" : "Hold Your Turn & Speak"}
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-2.5 rounded-full bg-rose-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-500/25 transition hover:bg-rose-400"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop & Send ({formatClock(recordingSeconds)})
              </button>
            )}

            <button
              type="button"
              onClick={onEndInterview}
              disabled={isEvaluating || candidateTurnCount === 0}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-5 py-3 text-sm font-medium text-zinc-100 transition hover:bg-white/[0.12] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isEvaluating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Scoring…
                </>
              ) : (
                <>
                  <Flag className="h-4 w-4 text-amber-400" />
                  {shouldConclude ? "View Final Scorecard" : "Finish & Score"}
                </>
              )}
            </button>
          </div>

          <p className="mt-3 text-[11px] text-zinc-500">
            Audio is polished via Sarvam Dictate (removes fillers & fixes technical terms) · Replies
            generated by Sarvam 105B Conversations
          </p>
        </div>

        {/* Live Transcript Feed */}
        <div className="flex flex-col rounded-3xl border border-white/10 bg-[#12161F]">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              Live Transcript
            </span>
            <span className="text-xs text-zinc-500">{turns.length} turns</span>
          </div>

          <div className="max-h-[420px] space-y-4 overflow-y-auto p-5">
            {turns.map((turn) => {
              const isAI = turn.role === "interviewer";
              const hasDiff =
                turn.dictate &&
                turn.dictate.rawTranscript &&
                turn.dictate.rawTranscript !== turn.dictate.polishedText;
              const isExpanded = expandedDiffId === turn.id;

              return (
                <div
                  key={turn.id}
                  className={`flex flex-col ${isAI ? "items-start" : "items-end"}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isAI
                        ? "border border-white/10 bg-white/[0.04] text-zinc-100"
                        : "border border-amber-400/25 bg-amber-500/10 text-amber-50"
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-4 text-[11px]">
                      <span
                        className={`font-semibold ${
                          isAI ? "text-amber-300" : "text-emerald-300"
                        }`}
                      >
                        {isAI ? "Interviewer" : "You"}
                        {turn.topic ? ` · ${turn.topic}` : ""}
                      </span>

                      <div className="flex items-center gap-2 text-zinc-500">
                        {turn.llmLatencyMs && <span>{turn.llmLatencyMs}ms</span>}
                        {turn.dictate?.latencyMs && <span>Dictate {turn.dictate.latencyMs}ms</span>}
                        {isAI && (
                          <button
                            type="button"
                            onClick={() => playBulbulAudio(turn.content)}
                            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
                            title="Replay audio with Bulbul"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Play
                          </button>
                        )}
                      </div>
                    </div>

                    <p>{turn.content}</p>

                    {hasDiff && turn.dictate && (
                      <div className="mt-2.5 border-t border-white/10 pt-2">
                        <button
                          type="button"
                          onClick={() => setExpandedDiffId(isExpanded ? null : turn.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300 hover:text-emerald-200"
                        >
                          Dictate cleaned your speech
                          {isExpanded ? (
                            <ChevronUp className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )}
                        </button>
                        {isExpanded && (
                          <p className="mt-1.5 rounded-lg bg-black/30 px-2.5 py-1.5 font-mono text-[11px] text-zinc-400">
                            Raw: “{turn.dictate.rawTranscript}”
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {busyLabel && (
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
                {busyLabel}
              </div>
            )}
            <div ref={transcriptEndRef} />
          </div>

          {/* Optional typed fallback */}
          <form
            onSubmit={handleTypedSubmit}
            className="flex items-center gap-2 border-t border-white/10 p-3"
          >
            <input
              type="text"
              value={typedAnswer}
              onChange={(e) => setTypedAnswer(e.target.value)}
              disabled={Boolean(busyLabel) || isRecording}
              placeholder="Or type your answer here if you prefer not to use the mic…"
              className="flex-1 rounded-xl border border-white/10 bg-black/30 px-3.5 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-amber-400/50"
            />
            <button
              type="submit"
              disabled={!typedAnswer.trim() || Boolean(busyLabel) || isRecording}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-white/20 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </form>
        </div>
      </div>

      {/* Right sidebar: Roadmap & Rubric */}
      <aside className="space-y-5 lg:col-span-4">
        <div className="rounded-3xl border border-white/10 bg-[#12161F] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Interview Roadmap
            </h3>
            <span className="font-mono text-xs text-amber-300">
              Q{Math.min(currentQuestionIndex + 1, plan.questions.length)}/{plan.questions.length}
            </span>
          </div>

          <div className="space-y-2.5">
            {plan.questions.map((q, idx) => {
              const done = idx < currentQuestionIndex || shouldConclude;
              const active = idx === currentQuestionIndex && !shouldConclude;

              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border p-3 transition ${
                    active
                      ? "border-amber-400/45 bg-amber-500/10"
                      : done
                        ? "border-emerald-500/25 bg-emerald-500/5"
                        : "border-white/5 bg-white/[0.02]"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 shrink-0">
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                            active
                              ? "bg-amber-400 text-zinc-950"
                              : "bg-white/10 text-zinc-400"
                          }`}
                        >
                          {idx + 1}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-200">{q.topic}</p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-zinc-400">
                        {active ? q.question : q.intent || q.question}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#12161F] p-5">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Evaluation Rubric
          </h3>
          <ul className="space-y-2 text-xs text-zinc-300">
            {plan.rubric.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {plan.keyVocabulary.length > 0 && (
            <div className="mt-5 border-t border-white/10 pt-4">
              <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                Dictate Vocabulary Boost
              </p>
              <div className="flex flex-wrap gap-1.5">
                {plan.keyVocabulary.slice(0, 12).map((term) => (
                  <span
                    key={term}
                    className="rounded-md bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] text-zinc-400"
                  >
                    {term}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
