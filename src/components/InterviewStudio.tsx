"use client";

import { useEffect, useState } from "react";
import { AudioWaveform, CircleDot, FileCheck2, Mic } from "lucide-react";
import { DEFAULT_CONFIG } from "@/lib/presets";
import type {
  ApiHealthStatus,
  InterviewConfig,
  InterviewPlan,
  InterviewReport,
  InterviewTurn,
} from "@/lib/types";
import { InterviewSetup } from "./InterviewSetup";
import { LiveInterviewRoom } from "./LiveInterviewRoom";
import { ResumeChecker } from "./ResumeChecker";
import { ScorecardView } from "./ScorecardView";

type Section = "interview" | "resume";
type Stage = "setup" | "live" | "report";

export function InterviewStudio() {
  const [section, setSection] = useState<Section>("interview");
  const [stage, setStage] = useState<Stage>("setup");
  const [health, setHealth] = useState<ApiHealthStatus | null>(null);
  const [config, setConfig] = useState<InterviewConfig>(DEFAULT_CONFIG);
  const [plan, setPlan] = useState<InterviewPlan | null>(null);
  const [turns, setTurns] = useState<InterviewTurn[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [shouldConclude, setShouldConclude] = useState(false);
  const [report, setReport] = useState<InterviewReport | null>(null);
  const [isPlanning, setIsPlanning] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((data: ApiHealthStatus) => setHealth(data))
      .catch(() => setHealth(null));
  }, []);

  const handleStartInterview = async () => {
    setError(null);
    setIsPlanning(true);
    try {
      const res = await fetch("/api/interview/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not create interview plan.");
      }

      const generatedPlan = data.plan as InterviewPlan;
      setPlan(generatedPlan);
      setCurrentQuestionIndex(0);
      setShouldConclude(false);
      setReport(null);
      setTurns([
        {
          id: `int-open-${Date.now()}`,
          role: "interviewer",
          content: generatedPlan.openingMessage,
          timestamp: new Date().toISOString(),
          questionIndex: 0,
          topic: "Opening",
          modelUsed: generatedPlan.modelUsed,
          llmLatencyMs: data.latencyMs,
        },
      ]);
      setStage("live");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to initialize interview.");
    } finally {
      setIsPlanning(false);
    }
  };

  const handleAddTurn = (turn: InterviewTurn) => {
    setTurns((prev) => [...prev, turn]);
  };

  const handleAdvanceQuestion = (nextIndex: number, conclude: boolean) => {
    setCurrentQuestionIndex(nextIndex);
    setShouldConclude(conclude);
  };

  const handleEndInterview = async () => {
    if (!plan) return;
    setIsEvaluating(true);
    setError(null);

    try {
      const res = await fetch("/api/interview/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config: {
            role: config.role,
            difficulty: config.difficulty,
            focus: config.focus,
            company: config.company,
          },
          plan: {
            title: plan.title,
            rubric: plan.rubric,
            questions: plan.questions.map((q) => ({
              topic: q.topic,
              question: q.question,
              intent: q.intent,
            })),
          },
          transcript: turns.map((t) => ({
            role: t.role,
            content: t.content,
            topic: t.topic,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not generate scorecard.");
      }

      setReport(data.report as InterviewReport);
      setStage("report");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to score interview.");
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleRestart = () => {
    setSection("interview");
    setStage("setup");
    setPlan(null);
    setTurns([]);
    setReport(null);
    setCurrentQuestionIndex(0);
    setShouldConclude(false);
    setError(null);
  };

  const handlePracticeFromResume = (payload: {
    role: string;
    topics: string[];
    context: string;
  }) => {
    setConfig((prev) => ({
      ...prev,
      role: payload.role || prev.role,
      customTopics: payload.topics.slice(0, 8),
      jobDescription: payload.context
        ? `${payload.context}${prev.jobDescription ? `\n\n${prev.jobDescription}` : ""}`
        : prev.jobDescription,
    }));
    setSection("interview");
    setStage("setup");
    setError(null);
  };

  return (
    <div className="min-h-screen studio-grid">
      {/* Persistent Header */}
      <header className="no-print sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0D12]/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={handleRestart}
            className="flex shrink-0 items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 shadow-lg shadow-orange-500/20">
              <AudioWaveform className="h-5 w-5 text-zinc-950" />
            </div>
            <div className="hidden sm:block">
              <p className="text-sm font-semibold tracking-tight text-white">Svara Interview</p>
              <p className="text-[11px] text-zinc-500">Sarvam 105B · Dictate · Bulbul</p>
            </div>
          </button>

          {/* Primary section tabs */}
          <nav className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] p-1">
            <button
              type="button"
              onClick={() => setSection("interview")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                section === "interview"
                  ? "bg-amber-400 text-zinc-950 shadow-sm"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              <Mic className="h-3.5 w-3.5" />
              Interview Studio
            </button>
            <button
              type="button"
              onClick={() => setSection("resume")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                section === "resume"
                  ? "bg-amber-400 text-zinc-950 shadow-sm"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              Resume Checker
            </button>
          </nav>

          <div className="flex items-center gap-3">
            {/* Step indicator */}
            {section === "interview" && (
              <div className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] text-zinc-400 lg:flex">
                <span className={stage === "setup" ? "font-semibold text-amber-300" : ""}>
                  1. Build
                </span>
                <span className="text-zinc-600">/</span>
                <span className={stage === "live" ? "font-semibold text-amber-300" : ""}>
                  2. Live
                </span>
                <span className="text-zinc-600">/</span>
                <span className={stage === "report" ? "font-semibold text-amber-300" : ""}>
                  3. Scorecard
                </span>
              </div>
            )}

            {health && (
              <div
                className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium sm:inline-flex ${
                  health.configured
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-300"
                }`}
              >
                <CircleDot className="h-3 w-3" />
                {health.configured ? "Sarvam Live" : "Key Needed"}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="pb-16">
        {section === "resume" && (
          <ResumeChecker
            languageCode={config.languageCode}
            speaker={config.speaker}
            ttsModel={config.ttsModel}
            onPracticeFromResume={handlePracticeFromResume}
          />
        )}

        {section === "interview" && stage === "setup" && (
          <InterviewSetup
            config={config}
            onChange={setConfig}
            onStart={handleStartInterview}
            isLoading={isPlanning}
            error={error}
            health={health}
          />
        )}

        {section === "interview" && stage === "live" && plan && (
          <>
            {error && (
              <div className="mx-auto mt-4 max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
                  {error}
                </div>
              </div>
            )}
            <LiveInterviewRoom
              config={config}
              plan={plan}
              turns={turns}
              currentQuestionIndex={currentQuestionIndex}
              shouldConclude={shouldConclude}
              onAddTurn={handleAddTurn}
              onAdvanceQuestion={handleAdvanceQuestion}
              onEndInterview={handleEndInterview}
              isEvaluating={isEvaluating}
            />
          </>
        )}

        {section === "interview" && stage === "report" && plan && report && (
          <ScorecardView
            config={config}
            plan={plan}
            turns={turns}
            report={report}
            onRestart={handleRestart}
          />
        )}
      </main>
    </div>
  );
}
