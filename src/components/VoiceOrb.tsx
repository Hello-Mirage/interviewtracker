"use client";

interface VoiceOrbProps {
  mode: "idle" | "speaking" | "listening" | "thinking";
  audioLevel?: number;
}

export function VoiceOrb({ mode, audioLevel = 0 }: VoiceOrbProps) {
  const clampedLevel = Math.min(1, Math.max(0, audioLevel));
  const dynamicScale = mode === "listening" ? 1 + clampedLevel * 0.28 : 1;

  const palette =
    mode === "listening"
      ? {
          ring: "border-emerald-400/40",
          glow: "from-emerald-500/30 via-teal-500/15 to-transparent",
          core: "from-emerald-400 via-teal-500 to-cyan-600",
          label: "Listening to your answer…",
        }
      : mode === "speaking"
        ? {
            ring: "border-amber-400/45",
            glow: "from-amber-500/35 via-orange-500/15 to-transparent",
            core: "from-amber-300 via-orange-500 to-rose-600",
            label: "Interviewer speaking (Bulbul)",
          }
        : mode === "thinking"
          ? {
              ring: "border-sky-400/40",
              glow: "from-sky-500/30 via-indigo-500/15 to-transparent",
              core: "from-sky-300 via-blue-500 to-indigo-600",
              label: "Sarvam 105B is thinking…",
            }
          : {
              ring: "border-white/15",
              glow: "from-amber-500/15 via-orange-500/5 to-transparent",
              core: "from-zinc-600 via-zinc-700 to-zinc-800",
              label: "Ready when you are",
            };

  const bars = [0.45, 0.85, 0.6, 1, 0.72, 0.9, 0.5];

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative flex h-44 w-44 items-center justify-center">
        {/* Ambient radial glow */}
        <div
          className={`absolute inset-0 rounded-full bg-gradient-to-tr blur-2xl transition-all duration-300 ${palette.glow} ${
            mode !== "idle" ? "opacity-100" : "opacity-60"
          }`}
          style={{ transform: `scale(${dynamicScale * 1.12})` }}
        />

        {/* Outer halo ring */}
        <div
          className={`absolute inset-3 rounded-full border transition-all duration-200 ${palette.ring} ${
            mode === "speaking" || mode === "thinking" ? "animate-orb-pulse" : ""
          }`}
          style={{ transform: `scale(${dynamicScale})` }}
        />

        {/* Inner orb core */}
        <div
          className={`relative flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br shadow-2xl transition-all duration-150 ${palette.core}`}
          style={{ transform: `scale(${mode === "listening" ? 1 + clampedLevel * 0.14 : 1})` }}
        >
          <div className="flex h-10 items-center gap-1.5">
            {bars.map((height, i) => {
              const isActive = mode === "speaking" || mode === "listening" || mode === "thinking";
              const barHeight =
                mode === "listening"
                  ? `${Math.max(22, Math.min(100, (height * 0.4 + clampedLevel * 0.9) * 100))}%`
                  : `${height * 100}%`;

              return (
                <span
                  key={i}
                  className={`w-1.5 rounded-full bg-white/95 transition-all duration-150 ${
                    mode === "speaking" || mode === "thinking" ? "animate-eq-bar" : ""
                  }`}
                  style={{
                    height: isActive ? barHeight : "24%",
                    animationDelay: `${i * 110}ms`,
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>

      <p className="text-xs font-medium tracking-wide text-zinc-300">{palette.label}</p>
    </div>
  );
}
