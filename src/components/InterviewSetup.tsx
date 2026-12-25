"use client";

import { useState } from "react";
import {
  ArrowRight,
  AudioLines,
  Brain,
  CheckCircle2,
  Loader2,
  Mic,
  Plus,
  Sparkles,
  Volume2,
  X,
  AlertTriangle,
} from "lucide-react";
import { LANGUAGE_OPTIONS, ROLE_PRESETS, SPEAKER_OPTIONS } from "@/lib/presets";
import type {
  ApiHealthStatus,
  BulbulModel,
  InterviewConfig,
  InterviewDifficulty,
  InterviewFocus,
  LanguageCode,
} from "@/lib/types";

interface InterviewSetupProps {
  config: InterviewConfig;
  onChange: (next: InterviewConfig) => void;
  onStart: () => void;
  isLoading: boolean;
  error: string | null;
  health: ApiHealthStatus | null;
}

export function InterviewSetup({
  config,
  onChange,
  onStart,
  isLoading,
  error,
  health,
}: InterviewSetupProps) {
  const [topicInput, setTopicInput] = useState("");

  const applyPreset = (presetId: string) => {
    const preset = ROLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    onChange({
      ...config,
      role: preset.role,
      difficulty: preset.difficulty,
      focus: preset.focus,
      customTopics: [...preset.customTopics],
      questionCount: preset.questionCount,
      durationMinutes: preset.durationMinutes,
    });
  };

  const addTopic = () => {
    const trimmed = topicInput.trim();
    if (!trimmed || config.customTopics.includes(trimmed) || config.customTopics.length >= 10) {
      return;
    }
    onChange({ ...config, customTopics: [...config.customTopics, trimmed] });
    setTopicInput("");
  };

  const removeTopic = (topic: string) => {
    onChange({
      ...config,
      customTopics: config.customTopics.filter((t) => t !== topic),
    });
  };

  const handleModelChange = (model: BulbulModel) => {
    const firstSpeaker = SPEAKER_OPTIONS[model][0]?.id ?? "priya";
    onChange({
      ...config,
      ttsModel: model,
      speaker: firstSpeaker,
    });
  };

  const speakers = SPEAKER_OPTIONS[config.ttsModel];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Hero section */}
      <div className="mb-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-500/25 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Voice-First AI Interview Studio</span>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-5xl">
            Build & run realistic{" "}
            <span className="bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 bg-clip-text text-transparent">
              live AI interviews
            </span>
          </h1>
          <p className="mt-3 text-base leading-relaxed text-zinc-400 sm:text-lg">
            Design structured mock or screening interviews in seconds. Speak naturally in
            English or 10 Indian languages, get real-time follow-ups, and receive a
            bar-raiser scorecard.
          </p>
        </div>

        {/* Model pipeline summary */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-[#12161F]/90 p-3 text-xs sm:gap-3 sm:p-4">
          <div className="flex flex-col gap-1.5 rounded-xl bg-white/[0.03] px-3 py-2.5">
            <Brain className="h-4 w-4 text-amber-400" />
            <span className="font-semibold text-zinc-100">Sarvam 105B</span>
            <span className="text-[11px] text-zinc-500">Plan, chat & eval</span>
          </div>
          <div className="flex flex-col gap-1.5 rounded-xl bg-white/[0.03] px-3 py-2.5">
            <Mic className="h-4 w-4 text-emerald-400" />
            <span className="font-semibold text-zinc-100">Dictate</span>
            <span className="text-[11px] text-zinc-500">Clean live STT</span>
          </div>
          <div className="flex flex-col gap-1.5 rounded-xl bg-white/[0.03] px-3 py-2.5">
            <Volume2 className="h-4 w-4 text-orange-400" />
            <span className="font-semibold text-zinc-100">Bulbul TTS</span>
            <span className="text-[11px] text-zinc-500">Natural voice</span>
          </div>
        </div>
      </div>

      {/* API configuration banner if missing */}
      {health && !health.configured && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <p className="font-medium text-amber-100">Add your Sarvam API key to go live</p>
            <p className="mt-1 text-amber-200/80">
              Create a <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-xs">.env.local</code>{" "}
              file in the project root with{" "}
              <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-xs">
                SARVAM_API_KEY=your_key
              </code>{" "}
              and restart the dev server. All three APIs (105B, Dictate, and Bulbul) run
              securely through Next.js server routes.
            </p>
          </div>
        </div>
      )}

      {/* Role presets */}
      <div className="mb-6">
        <p className="mb-2.5 text-xs font-medium uppercase tracking-wider text-zinc-500">
          Quick-start templates
        </p>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {ROLE_PRESETS.map((preset) => {
            const active = config.role === preset.role;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`group rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? "border-amber-400/50 bg-amber-500/10"
                    : "border-white/10 bg-[#12161F] hover:border-white/20 hover:bg-[#171C28]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-zinc-100">{preset.label}</span>
                  {active && <CheckCircle2 className="h-4 w-4 text-amber-400" />}
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-zinc-400">{preset.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main builder form */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left 2 columns: Role & structure */}
        <div className="space-y-5 rounded-3xl border border-white/10 bg-[#12161F] p-6 lg:col-span-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-300">Target Role *</span>
              <input
                type="text"
                value={config.role}
                onChange={(e) => onChange({ ...config, role: e.target.value })}
                placeholder="e.g. Senior Frontend Engineer"
                className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-amber-400/60"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                Company / Domain (optional)
              </span>
              <input
                type="text"
                value={config.company || ""}
                onChange={(e) => onChange({ ...config, company: e.target.value })}
                placeholder="e.g. High-growth fintech startup"
                className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-amber-400/60"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-300">Level</span>
              <select
                value={config.difficulty}
                onChange={(e) =>
                  onChange({ ...config, difficulty: e.target.value as InterviewDifficulty })
                }
                className="w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2.5 text-sm text-white outline-none transition focus:border-amber-400/60"
              >
                <option value="foundational">Foundational</option>
                <option value="intermediate">Intermediate</option>
                <option value="senior">Senior</option>
                <option value="staff">Staff / Principal</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-300">Focus</span>
              <select
                value={config.focus}
                onChange={(e) => onChange({ ...config, focus: e.target.value as InterviewFocus })}
                className="w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2.5 text-sm text-white outline-none transition focus:border-amber-400/60"
              >
                <option value="mixed">Mixed (Tech + Behavioral)</option>
                <option value="technical">Deep Technical</option>
                <option value="system-design">System Design</option>
                <option value="product">Product Sense</option>
                <option value="behavioral">Behavioral / Leadership</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-300">Questions</span>
              <select
                value={config.questionCount}
                onChange={(e) =>
                  onChange({ ...config, questionCount: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2.5 text-sm text-white outline-none transition focus:border-amber-400/60"
              >
                <option value={3}>3 questions (~10 min)</option>
                <option value={4}>4 questions (~15 min)</option>
                <option value={5}>5 questions (~20 min)</option>
                <option value={6}>6 questions (~25 min)</option>
                <option value={8}>8 questions (~35 min)</option>
              </select>
            </label>
          </div>

          {/* Priority topics */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-zinc-300">
              Priority Topics & Vocabulary
            </span>
            <div className="mb-2 flex flex-wrap gap-2">
              {config.customTopics.map((topic) => (
                <span
                  key={topic}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs text-zinc-200"
                >
                  {topic}
                  <button
                    type="button"
                    onClick={() => removeTopic(topic)}
                    className="text-zinc-500 transition hover:text-white"
                    aria-label={`Remove ${topic}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={topicInput}
                onChange={(e) => setTopicInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addTopic();
                  }
                }}
                placeholder="Add topic (e.g. Kubernetes, GraphQL, conflict resolution)"
                className="flex-1 rounded-xl border border-white/10 bg-black/30 px-3.5 py-2 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-amber-400/60"
              />
              <button
                type="button"
                onClick={addTopic}
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.12]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
          </div>

          {/* Optional Job Description */}
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-zinc-300">
              Job Description / Context (optional)
            </span>
            <textarea
              rows={4}
              value={config.jobDescription || ""}
              onChange={(e) => onChange({ ...config, jobDescription: e.target.value })}
              placeholder="Paste a role description or specific skills to calibrate Sarvam 105B's interview plan and Dictate's vocabulary..."
              className="w-full resize-none rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-amber-400/60"
            />
          </label>
        </div>

        {/* Right column: Voice & Language */}
        <div className="flex flex-col justify-between gap-6 rounded-3xl border border-white/10 bg-[#12161F] p-6">
          <div className="space-y-5">
            <div className="flex items-center gap-2 text-sm font-medium text-white">
              <AudioLines className="h-4 w-4 text-amber-400" />
              Voice & Language Settings
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                Interview Language
              </span>
              <select
                value={config.languageCode}
                onChange={(e) =>
                  onChange({ ...config, languageCode: e.target.value as LanguageCode })
                }
                className="w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2.5 text-sm text-white outline-none transition focus:border-amber-400/60"
              >
                {LANGUAGE_OPTIONS.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label} — {lang.native}
                  </option>
                ))}
              </select>
            </label>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                Bulbul Voice Model
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(["bulbul:v3", "bulbul:v4-flash"] as BulbulModel[]).map((model) => (
                  <button
                    key={model}
                    type="button"
                    onClick={() => handleModelChange(model)}
                    className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                      config.ttsModel === model
                        ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                        : "border-white/10 bg-black/20 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {model === "bulbul:v3" ? "Bulbul v3" : "Bulbul v4 Flash"}
                  </button>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                Interviewer Voice
              </span>
              <select
                value={config.speaker}
                onChange={(e) => onChange({ ...config, speaker: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2.5 text-sm text-white outline-none transition focus:border-amber-400/60"
              >
                {speakers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label} · {s.tone}
                  </option>
                ))}
              </select>
            </label>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                Interviewer Style
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(["warm", "balanced", "challenging"] as const).map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => onChange({ ...config, interviewerPersona: style })}
                    className={`rounded-xl border px-2 py-2 text-xs font-medium capitalize transition ${
                      config.interviewerPersona === style
                        ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                        : "border-white/10 bg-black/20 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={onStart}
              disabled={isLoading || config.role.trim().length < 2}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-5 py-3.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-orange-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Designing interview with 105B…
                </>
              ) : (
                <>
                  Start Live Interview
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
            <p className="text-center text-[11px] text-zinc-500">
              Your mic audio is only sent when you press Record to answer.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
