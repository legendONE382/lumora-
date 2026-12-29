"use client";

import { useEffect, useState } from "react";
import Header from "@/components/Header";
import { PLATFORMS, STEPS, VIDEO_TYPES } from "@/components/create/options";
import { CheckCircle2, Circle, Loader2 } from "lucide-react";

interface CreateProgressProps {
  progress: { step: string; message: string; progress: number } | null;
  projectTitle: string | null;
  source: string;
  contentType: string;
  duration: number;
  voiceEngine: string;
  platform: string;
}

export default function CreateProgress({
  progress,
  projectTitle,
  source,
  contentType,
  duration,
  voiceEngine,
  platform,
}: CreateProgressProps) {
  const activeIndex = STEPS.findIndex((step) => step.id === progress?.step);
  const percentage = Math.round(progress?.progress || 0);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const started = Date.now();
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="min-h-screen">
      <Header />
      <div className="mx-auto max-w-[1500px] px-4 pb-24 pt-12 sm:px-6 sm:pt-16 lg:px-10">
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
          <div>
            <div className="mb-5 flex items-center gap-3">
              <span className="h-px w-8 bg-flame" />
              <span className="eyebrow">Rendering / live</span>
            </div>
            <h1 className="max-w-3xl font-display text-[clamp(3rem,6vw,6rem)] font-semibold leading-[0.86] tracking-[-0.07em]">
              {projectTitle || "Your film is in the studio."}
            </h1>
            <p className="mt-5 max-w-2xl truncate text-sm text-muted">
              {source || "Building from your brief…"}
            </p>

            <div className="mt-10 overflow-hidden rounded-[2rem] border border-ink/20 bg-ink p-5 text-canvas sm:p-7" aria-live="polite">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-canvas/45">Progress</p>
                  <p className="mt-2 font-display text-5xl font-semibold tracking-[-0.06em] sm:text-6xl">
                    {percentage}<span className="ml-1 text-2xl text-canvas/40">%</span>
                  </p>
                </div>
                <div className="text-right">
                  <span className="rounded-full border border-canvas/15 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-canvas/55">
                    Keep tab open
                  </span>
                  <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.12em] text-canvas/35">
                    {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")} elapsed
                  </p>
                </div>
              </div>
              <div
                className="mt-5 h-1.5 overflow-hidden rounded-full bg-canvas/10"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percentage}
                aria-label="Film generation progress"
              >
                <div className="h-full rounded-full bg-lime transition-[width] duration-700" style={{ width: `${percentage}%` }} />
              </div>

              <div className="mt-8 space-y-2">
                {STEPS.map((step, index) => {
                  const isActive = progress?.step === step.id;
                  const isCompleted = activeIndex > index || progress?.step === "done";
                  return (
                    <div
                      key={step.id}
                      className={`flex items-center gap-4 rounded-2xl border px-4 py-3.5 transition ${
                        isActive
                          ? "border-lime/30 bg-canvas/[0.04]"
                          : isCompleted
                            ? "border-transparent bg-transparent"
                            : "border-transparent opacity-40"
                      }`}
                    >
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[10px] ${
                        isCompleted
                          ? "border-lime bg-lime text-ink"
                          : isActive
                            ? "border-lime text-lime"
                            : "border-canvas/20 text-canvas/40"
                      }`}>
                        {isCompleted ? <CheckCircle2 className="h-4 w-4" /> : isActive ? <Loader2 className="h-4 w-4 animate-spin" /> : <Circle className="h-3 w-3" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm font-medium ${isActive || isCompleted ? "text-canvas" : "text-canvas/50"}`}>
                          {step.label}
                        </p>
                        <p className="mt-0.5 truncate font-mono text-[9px] uppercase tracking-[0.12em] text-canvas/40">
                          {isActive ? progress?.message : step.description}
                        </p>
                      </div>
                      <span className="font-mono text-[9px] text-canvas/30">0{index + 1}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24">
            <div className="paper-card p-5">
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">The brief</p>
              <p className="mt-4 line-clamp-6 text-sm leading-6 text-ink/75">
                {source || "Your submitted idea"}
              </p>
              <div className="mt-5 space-y-2 border-t border-ink/10 pt-4">
                {[
                  ["Type", VIDEO_TYPES.find((type) => type.value === contentType)?.label || "Auto"],
                  ["Duration", `${duration}s`],
                  ["Voice", voiceEngine === "gemini" ? "Gemini TTS" : "Piper"],
                  ["Optimised for", PLATFORMS.find((item) => item.value === platform)?.label || platform],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-3">
                    <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">{label}</span>
                    <span className="text-xs text-ink/70">{value}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-ink/15 bg-lime p-4">
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-ink/60">Typical time</p>
              <p className="mt-1 font-display text-3xl font-semibold tracking-[-0.05em]">1–3 min</p>
              <p className="mt-2 text-xs leading-5 text-ink/60">
                Rendering runs on the server. Lumora will take you to the finished film automatically.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
