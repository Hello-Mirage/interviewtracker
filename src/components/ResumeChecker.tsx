"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  MessageSquareQuote,
  Mic,
  Printer,
  RotateCcw,
  Sparkles,
  Upload,
  Volume2,
  Wand2,
  X,
} from "lucide-react";
import type { BulbulModel, LanguageCode, ResumeReview } from "@/lib/types";

interface ResumeCheckerProps {
  languageCode: LanguageCode;
  speaker: string;
  ttsModel: BulbulModel;
  onPracticeFromResume: (payload: {
    role: string;
    topics: string[];
    context: string;
  }) => void;
}

type ReviewTone = "encouraging" | "candid" | "brutal";

export function ResumeChecker({
  languageCode,
  speaker,
  ttsModel,
  onPracticeFromResume,
}: ResumeCheckerProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [tone, setTone] = useState<ReviewTone>("candid");
  const [isDragging, setIsDragging] = useState(false);

  const [isReviewing, setIsReviewing] = useState(false);
  const [review, setReview] = useState<ResumeReview | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const handleFilePick = (file: File | null) => {
    if (!file) return;
    setError(null);
    setSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFilePick(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedFile && resumeText.trim().length < 80) {
      setError("Upload a PDF/DOCX/TXT resume or paste at least a few lines of your resume text.");
      return;
    }

    setIsReviewing(true);
    try {
      const formData = new FormData();
      if (selectedFile) {
        formData.append("file", selectedFile);
      } else {
        formData.append("resumeText", resumeText.trim());
      }
      formData.append("targetRole", targetRole.trim());
      formData.append("jobDescription", jobDescription.trim());
      formData.append("tone", tone);

      const res = await fetch("/api/resume/review", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not review resume.");
      }

      setReview(data.review as ResumeReview);
      setLatencyMs(data.latencyMs ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze resume.");
    } finally {
      setIsReviewing(false);
    }
  };

  const handleSpeakOpinion = async () => {
    if (!review) return;
    if (audioRef.current && isSpeaking) {
      audioRef.current.pause();
      setIsSpeaking(false);
      return;
    }

    try {
      setIsSpeaking(true);
      const speechText = `${review.firstImpression} ${review.hiringManagerOpinion}`;
      const res = await fetch("/api/interview/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: speechText,
          languageCode,
          speaker,
          model: ttsModel,
          pace: 1.0,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Bulbul voice playback failed.");
        setIsSpeaking(false);
        return;
      }
      const data = (await res.json()) as { audioBase64: string; mimeType: string };
      const audio = new Audio(`data:${data.mimeType};base64,${data.audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => setIsSpeaking(false);
      audio.onerror = () => setIsSpeaking(false);
      await audio.play();
    } catch {
      setIsSpeaking(false);
    }
  };

  const exportReviewJson = () => {
    if (!review) return;
    const blob = new Blob([JSON.stringify(review, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `svara-resume-review-${(targetRole || review.inferredRole || "resume")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    audioRef.current?.pause();
    setIsSpeaking(false);
    setReview(null);
    setError(null);
  };

  const verdictStyle = (verdict: ResumeReview["verdict"]) => {
    if (verdict === "Standout") return "border-emerald-400/40 bg-emerald-500/15 text-emerald-200";
    if (verdict === "Strong") return "border-teal-400/40 bg-teal-500/15 text-teal-200";
    if (verdict === "Solid — Needs Polish")
      return "border-amber-400/40 bg-amber-500/15 text-amber-200";
    return "border-rose-400/40 bg-rose-500/15 text-rose-200";
  };

  if (review) {
    const radius = 42;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (review.overallScore / 100) * circumference;

    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Actions */}
        <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.1]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Check Another Resume
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={exportReviewJson}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.1]"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.1]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={() =>
                onPracticeFromResume({
                  role: targetRole.trim() || review.inferredRole || "Software Engineer",
                  topics:
                    review.suggestedInterviewTopics.length > 0
                      ? review.suggestedInterviewTopics
                      : review.missingKeywords.slice(0, 5),
                  context: `Resume check summary: ${review.firstImpression}\nAreas to probe: ${review.redFlags.join(
                    "; "
                  )}`,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:brightness-110"
            >
              <Mic className="h-3.5 w-3.5" />
              Practice Interview from This Resume
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Hero Score + Hiring Manager Opinion */}
        <div className="mb-6 rounded-3xl border border-white/10 bg-[#12161F] p-6 sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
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
                <p className="text-2xl font-bold text-white">{review.overallScore}</p>
                <p className="text-[10px] uppercase tracking-wider text-zinc-400">Overall</p>
              </div>
            </div>

            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${verdictStyle(
                    review.verdict
                  )}`}
                >
                  {review.verdict}
                </span>
                <span className="rounded-full border border-white/10 bg-black/30 px-2.5 py-1 font-mono text-[11px] text-zinc-300">
                  ATS: {review.atsScore}/100
                </span>
                {review.roleFitScore !== undefined && (
                  <span className="rounded-full border border-white/10 bg-black/30 px-2.5 py-1 font-mono text-[11px] text-zinc-300">
                    Role Fit: {review.roleFitScore}/100
                  </span>
                )}
                {latencyMs && (
                  <span className="text-[11px] text-zinc-500">
                    {review.modelUsed} · {(latencyMs / 1000).toFixed(1)}s
                  </span>
                )}
              </div>

              <h2 className="mt-2.5 text-xl font-semibold text-white">
                {review.candidateName ? `${review.candidateName} — ` : ""}
                {targetRole.trim() || review.inferredRole || "Resume Review"}
              </h2>
              <p className="mt-1.5 text-sm font-medium text-amber-200/90">
                “{review.firstImpression}”
              </p>
            </div>
          </div>

          {/* Candid Hiring Manager Opinion card */}
          <div className="mt-6 rounded-2xl border border-amber-400/25 bg-amber-500/[0.06] p-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
                <MessageSquareQuote className="h-4 w-4" />
                Honest Hiring Manager Opinion
              </span>
              <button
                type="button"
                onClick={handleSpeakOpinion}
                className="no-print inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/15 px-3 py-1 text-[11px] font-medium text-amber-200 transition hover:bg-amber-500/25"
              >
                <Volume2 className="h-3.5 w-3.5" />
                {isSpeaking ? "Stop Audio" : "Hear Opinion (Bulbul)"}
              </button>
            </div>
            <p className="text-sm leading-relaxed text-zinc-100">{review.hiringManagerOpinion}</p>
          </div>
        </div>

        {/* Strengths & Red Flags */}
        <div className="mb-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-3xl border border-emerald-500/20 bg-emerald-500/[0.04] p-6">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              What Works Well
            </div>
            <ul className="space-y-2.5 text-sm text-zinc-200">
              {review.strengths.map((s, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-3xl border border-rose-500/20 bg-rose-500/[0.04] p-6">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-rose-300">
              <AlertCircle className="h-4 w-4" />
              Red Flags & Candid Critiques
            </div>
            <ul className="space-y-2.5 text-sm text-zinc-200">
              {review.redFlags.map((r, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Section-by-section opinions */}
        {review.sectionOpinions.length > 0 && (
          <div className="mb-6 rounded-3xl border border-white/10 bg-[#12161F] p-6">
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Section-by-Section Opinions
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {review.sectionOpinions.map((sec, i) => (
                <div key={i} className="rounded-2xl border border-white/5 bg-black/25 p-4">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-semibold text-white">{sec.section}</span>
                    <span className="font-mono text-xs font-semibold text-amber-300">
                      {sec.score}/100
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500"
                      style={{ width: `${Math.min(100, Math.max(0, sec.score))}%` }}
                    />
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-zinc-300">{sec.opinion}</p>
                  <p className="mt-2 rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-[11px] text-emerald-300">
                    Fix: {sec.fix}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Before / After Bullet Rewrites */}
        {review.bulletRewrites.length > 0 && (
          <div className="mb-6 rounded-3xl border border-white/10 bg-[#12161F] p-6">
            <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <Wand2 className="h-4 w-4 text-amber-400" />
              Before & After Bullet Rewrites
            </div>
            <div className="space-y-4">
              {review.bulletRewrites.map((b, i) => (
                <div key={i} className="rounded-2xl border border-white/10 bg-black/25 p-4">
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="rounded-xl border border-rose-500/15 bg-rose-500/[0.04] p-3">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-rose-300">
                        Original
                      </span>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-300">{b.original}</p>
                    </div>
                    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.05] p-3">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                        Stronger Rewrite
                      </span>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-100">{b.improved}</p>
                    </div>
                  </div>
                  <p className="mt-2.5 text-[11px] text-zinc-400">Why it works: {b.why}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Missing Keywords + Quick Wins */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-3xl border border-white/10 bg-[#12161F] p-6">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Missing Keywords & Signals
            </h3>
            <div className="flex flex-wrap gap-2">
              {review.missingKeywords.map((kw) => (
                <span
                  key={kw}
                  className="rounded-full border border-amber-400/25 bg-amber-500/10 px-3 py-1 text-xs text-amber-200"
                >
                  + {kw}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-[#12161F] p-6">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              15-Minute Quick Wins
            </h3>
            <ol className="space-y-2 text-xs text-zinc-200">
              {review.quickWins.map((win, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/20 font-mono text-[10px] font-semibold text-amber-300">
                    {i + 1}
                  </span>
                  <span className="leading-relaxed">{win}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 max-w-2xl">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-500/25 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Sarvam 105B Resume Review</span>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Check your resume & get{" "}
          <span className="bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 bg-clip-text text-transparent">
            honest hiring opinions
          </span>
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-zinc-400 sm:text-base">
          Upload a PDF, DOCX, or TXT resume — or paste the text directly. Get ATS readiness,
          red flags, section-by-section opinions, before/after bullet rewrites, and a
          one-click jump into a tailored live interview.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Upload & Paste area */}
        <div className="space-y-5 rounded-3xl border border-white/10 bg-[#12161F] p-6 lg:col-span-2">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-8 text-center transition ${
              isDragging
                ? "border-amber-400 bg-amber-500/10"
                : selectedFile
                  ? "border-emerald-400/50 bg-emerald-500/[0.06]"
                  : "border-white/20 bg-black/25 hover:border-amber-400/50"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0] || null)}
            />

            {selectedFile ? (
              <>
                <FileText className="h-8 w-8 text-emerald-400" />
                <p className="mt-2 text-sm font-medium text-white">{selectedFile.name}</p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {(selectedFile.size / 1024).toFixed(1)} KB ready to check
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFile(null);
                  }}
                  className="mt-3 inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs text-zinc-200 hover:bg-white/20"
                >
                  <X className="h-3 w-3" />
                  Remove file
                </button>
              </>
            ) : (
              <>
                <Upload className="h-8 w-8 text-amber-400" />
                <p className="mt-2 text-sm font-medium text-white">
                  Drop your resume here or click to browse
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Supports PDF, DOCX, TXT, or MD (up to 8 MB)
                </p>
              </>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs text-zinc-500">
            <span className="h-px flex-1 bg-white/10" />
            <span>or paste resume text</span>
            <span className="h-px flex-1 bg-white/10" />
          </div>

          <textarea
            rows={8}
            value={resumeText}
            onChange={(e) => {
              setResumeText(e.target.value);
              if (selectedFile && e.target.value.trim().length > 0) {
                setSelectedFile(null);
              }
            }}
            placeholder="Paste your full resume content here..."
            className="w-full resize-none rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-amber-400/60"
          />
        </div>

        {/* Review options */}
        <div className="flex flex-col justify-between gap-6 rounded-3xl border border-white/10 bg-[#12161F] p-6">
          <div className="space-y-5">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                Target Role (optional)
              </span>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. Full-Stack Engineer"
                className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-amber-400/60"
              />
            </label>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                Opinion Style
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "encouraging", label: "Helpful" },
                    { id: "candid", label: "Candid" },
                    { id: "brutal", label: "Brutal" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTone(opt.id)}
                    className={`rounded-xl border px-2 py-2 text-xs font-medium transition ${
                      tone === opt.id
                        ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                        : "border-white/10 bg-black/20 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                Job Description (optional)
              </span>
              <textarea
                rows={5}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste a JD to score role fit and spot missing keywords..."
                className="w-full resize-none rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-amber-400/60"
              />
            </label>
          </div>

          <div className="space-y-3">
            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isReviewing}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-5 py-3.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-orange-500/20 transition hover:brightness-110 disabled:opacity-50"
            >
              {isReviewing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Reviewing resume with 105B…
                </>
              ) : (
                <>
                  Check Resume & Get Opinions
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
            <p className="text-center text-[11px] text-zinc-500">
              Processed securely on the server via Sarvam 105B. Nothing is stored.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
