"use client";

import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Printer,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import type { InterviewConfig, InterviewPlan, InterviewReport, InterviewTurn } from "@/lib/types";

interface ScorecardViewProps {
  config: InterviewConfig;
  plan: InterviewPlan;
  turns: InterviewTurn[];
  report: InterviewReport;
  onRestart: () => void;
}

export function ScorecardView({
  config,
  plan,
  turns,
  report,
  onRestart,
}: ScorecardViewProps) {
  const verdictTone =
    report.verdict === "Strong Hire"
      ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
      : report.verdict === "Hire"
        ? "border-teal-400/40 bg-teal-500/15 text-teal-200"
        : report.verdict === "Lean Hire"
          ? "border-amber-400/40 bg-amber-500/15 text-amber-200"
          : "border-rose-400/40 bg-rose-500/15 text-rose-200";

  const exportJson = () => {
    const payload = {
      interview: plan.title,
      role: config.role,
      difficulty: config.difficulty,
      language: config.languageCode,
      report,
      transcript: turns,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `svara-scorecard-${config.role.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (report.overallScore / 100) * circumference;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top actions */}
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onRestart}
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.1]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          New Interview
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.1]"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-amber-300"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Report
          </button>
        </div>
      </div>

      {/* Hero score card */}
      <div className="mb-6 flex flex-col gap-6 rounded-3xl border border-white/10 bg-[#12161F] p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
            <circle
              cx="50"
              cy="50"
              r={radius}
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="8"
              fill="none"
            />
            <circle
              cx="50"
              cy="50"
              r={radius}
              stroke="#f59e0b"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              fill="none"
            />
          </svg>
          <div className="absolute text-center">
            <p className="text-2xl font-bold text-white">{report.overallScore}</p>
            <p className="text-[10px] uppercase tracking-wider text-zinc-400">Score</p>
          </div>
        </div>

        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${verdictTone}`}>
              {report.verdict}
            </span>
            <span className="text-xs text-zinc-500">
              Evaluated by {report.modelUsed} · {config.role}
            </span>
          </div>
          <h2 className="mt-2.5 text-xl font-semibold text-white">{plan.title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-300">{report.executiveSummary}</p>
        </div>
      </div>

      {/* Category breakdown */}
      {report.categories.length > 0 && (
        <div className="mb-6 rounded-3xl border border-white/10 bg-[#12161F] p-6">
          <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Rubric Breakdown
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {report.categories.map((cat) => (
              <div key={cat.name} className="rounded-2xl border border-white/5 bg-black/20 p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-white">{cat.name}</span>
                  <span className="font-mono font-semibold text-amber-300">{cat.score}/100</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500"
                    style={{ width: `${Math.min(100, Math.max(0, cat.score))}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-zinc-400">{cat.feedback}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Strengths & Growth */}
      <div className="mb-6 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-3xl border border-emerald-500/20 bg-emerald-500/[0.04] p-6">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            Key Strengths
          </div>
          <ul className="space-y-2.5 text-sm text-zinc-200">
            {report.strengths.map((s, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-3xl border border-amber-500/20 bg-amber-500/[0.04] p-6">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-300">
            <TrendingUp className="h-4 w-4" />
            Growth Areas
          </div>
          <ul className="space-y-2.5 text-sm text-zinc-200">
            {report.growthAreas.map((g, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                <span>{g}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Question-by-question deep dive */}
      {report.questionBreakdowns.length > 0 && (
        <div className="mb-6 rounded-3xl border border-white/10 bg-[#12161F] p-6">
          <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Question-by-Question Coaching
          </h3>
          <div className="space-y-4">
            {report.questionBreakdowns.map((qb, i) => (
              <div
                key={i}
                className="rounded-2xl border border-white/10 bg-black/20 p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-medium uppercase tracking-wider text-amber-300">
                      {qb.topic}
                    </span>
                    <h4 className="mt-0.5 text-sm font-medium text-white">{qb.question}</h4>
                  </div>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-zinc-100">
                    {qb.score}/100
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div>
                    <p className="font-semibold text-emerald-300">What went well</p>
                    <p className="mt-1 text-zinc-300">{qb.whatWentWell}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-amber-300">What to sharpen</p>
                    <p className="mt-1 text-zinc-300">{qb.whatToImprove}</p>
                  </div>
                </div>

                {qb.strongerSample && (
                  <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-zinc-200">
                      <Sparkles className="h-3 w-3 text-amber-400" />
                      Stronger framing example
                    </span>
                    <p className="mt-1 italic text-zinc-300">“{qb.strongerSample}”</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Communication & next steps */}
      <div className="rounded-3xl border border-white/10 bg-[#12161F] p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Target className="h-4 w-4 text-amber-400" />
          Communication & Recommended Next Steps
        </div>
        {report.communicationNotes && (
          <p className="mt-2 text-sm text-zinc-300">{report.communicationNotes}</p>
        )}
        <ol className="mt-4 space-y-2 text-sm text-zinc-200">
          {report.nextSteps.map((step, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/20 font-mono text-[11px] font-semibold text-amber-300">
                {i + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
