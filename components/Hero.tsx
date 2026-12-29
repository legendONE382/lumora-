"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Clapperboard, Link2, Sparkles, Type } from "lucide-react";
import ExampleVideo from "@/components/ExampleVideo";

const EXAMPLE_PROMPTS = [
  "Why leaves change colour",
  "Why we procrastinate",
  "The story of a city market before sunrise",
  "How small habits compound",
];

export default function Hero() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [idea, setIdea] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!url && !idea) return;
    setLoading(true);
    router.push(
      `/create?url=${encodeURIComponent(url)}&idea=${encodeURIComponent(idea)}`
    );
  };

  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 grid-lines opacity-40" />
      <div className="pointer-events-none absolute -right-40 top-20 h-[34rem] w-[34rem] rounded-full bg-lime/25 blur-[120px]" />
      <div className="pointer-events-none absolute -left-40 top-72 h-[28rem] w-[28rem] rounded-full bg-flame/10 blur-[120px]" />

      <div className="relative mx-auto max-w-[1500px] px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10 lg:pb-24 lg:pt-20">
        <div className="grid items-start gap-12 lg:grid-cols-[1.08fr_.82fr] lg:gap-16 xl:gap-24">
          <div>
            <div className="animate-rise flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-paper px-3.5 py-1.5">
                <span className="h-2 w-2 rounded-full bg-flame" />
                <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                  Your AI director for short-form explainers
                </span>
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                Explainers / documentaries / psychology
              </span>
            </div>

            <h1 className="animate-rise delay-1 mt-7 font-display text-[clamp(3.7rem,8.2vw,8.4rem)] font-semibold leading-[0.82] tracking-[-0.075em]">
              Real ideas.
              <br />
              <span className="relative inline-block">
                <span className="relative z-10">Directed</span>
                <span className="absolute bottom-[0.1em] left-0 h-[0.22em] w-full -rotate-1 bg-lime" />
              </span>{" "}
              films.
            </h1>

            <p className="animate-rise delay-2 mt-8 max-w-xl text-balance text-base leading-7 text-ink/70 sm:text-lg sm:leading-8">
              Turn real-world ideas into short, directed videos. Lumora plans the
              story, selects relevant footage, creates narration and assembles
              captions and music into a finished film.
            </p>

            <form
              onSubmit={handleSubmit}
              className="animate-rise delay-3 mt-9 max-w-2xl rounded-[2rem] border border-ink/15 bg-paper p-2.5 shadow-[0_24px_80px_-32px_rgba(23,22,17,0.5)]"
            >
              <div className="space-y-2">
                <div className="relative">
                  <Type className="absolute left-4 top-4 h-4 w-4 text-muted" />
                  <textarea
                    value={idea}
                    onChange={(event) => setIdea(event.target.value)}
                    placeholder="What should the film explain? Give Lumora the idea, the story, or the question…"
                    rows={4}
                    className="w-full resize-none rounded-[1.35rem] border border-transparent bg-canvas/70 py-3.5 pl-11 pr-4 text-sm leading-6 text-ink outline-none transition placeholder:text-muted/80 focus:border-ink/20 focus:bg-white"
                  />
                </div>
                <div className="relative">
                  <Link2 className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    type="url"
                    value={url}
                    onChange={(event) => setUrl(event.target.value)}
                    placeholder="Optional: add a source URL for context"
                    className="w-full rounded-[1.35rem] border border-transparent bg-canvas/70 py-3.5 pl-11 pr-4 text-sm text-ink outline-none transition placeholder:text-muted/80 focus:border-ink/20 focus:bg-white"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-3 px-1 pb-1 pt-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="px-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                  Direction · stock footage · voice · captions
                </span>
                <button
                  type="submit"
                  disabled={loading || (!url && !idea)}
                  className="btn-primary w-full !rounded-[1.2rem] disabled:pointer-events-none disabled:opacity-40 sm:w-auto"
                >
                  {loading ? "Opening studio…" : "Create a film"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>

            <div className="animate-rise delay-4 mt-5 flex flex-wrap items-center gap-2">
              <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                Try
              </span>
              {EXAMPLE_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => setIdea(prompt)}
                  className="rounded-full border border-ink/15 bg-transparent px-3.5 py-1.5 text-xs text-ink/70 transition hover:border-ink hover:bg-paper hover:text-ink"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <div className="animate-rise delay-4 mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
              <span>Explore</span>
              <a href="/educational-videos" className="text-ink/70 underline decoration-ink/20 underline-offset-4 transition hover:text-flame">Explainers</a>
              <a href="/documentary-shorts" className="text-ink/70 underline decoration-ink/20 underline-offset-4 transition hover:text-flame">Documentaries</a>
              <a href="/psychology-videos" className="text-ink/70 underline decoration-ink/20 underline-offset-4 transition hover:text-flame">Psychology</a>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[430px] lg:mt-2">
            <div className="animate-float absolute -left-5 top-16 z-20 hidden rounded-2xl border border-ink/15 bg-lime px-4 py-3 shadow-lg sm:block">
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-ink/60">
                Now rendering
              </p>
              <p className="mt-1 font-display text-lg font-semibold tracking-[-0.04em] text-ink">
                Motivational / 9:16
              </p>
            </div>

            <div className="animate-rise-slow relative rounded-[2.7rem] border border-ink/20 bg-ink p-2.5 shadow-[0_40px_120px_-40px_rgba(23,22,17,0.75)]">
              <div className="flex items-center justify-between px-2 pb-2.5 pt-1">
                <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-canvas/50">
                  LUMORA / SAMPLE CUT
                </span>
                <div className="flex gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-flame" />
                  <span className="h-1.5 w-1.5 rounded-full bg-lime" />
                  <span className="h-1.5 w-1.5 rounded-full bg-canvas/30" />
                </div>
              </div>
              <ExampleVideo
                src="/demo/example.mp4"
                title="Face fear and take action"
                showMeta={false}
              />
            </div>

            <div className="absolute -bottom-5 -right-3 z-20 flex items-center gap-2 rounded-full border border-ink/15 bg-paper px-4 py-2.5 shadow-lg">
              <Clapperboard className="h-4 w-4 text-flame" />
              <span className="font-mono text-[9px] uppercase tracking-[0.16em]">
                Script to MP4
              </span>
            </div>

            <div className="absolute -right-2 top-1/2 hidden -translate-y-1/2 rotate-90 items-center gap-2 xl:flex">
              <Sparkles className="h-3.5 w-3.5 text-flame" />
              <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted">
                Made in one pass
              </span>
            </div>
          </div>
        </div>

        <div className="animate-rise delay-5 mt-16 grid grid-cols-2 border-t border-ink/15 pt-6 sm:grid-cols-4 lg:mt-24">
          {[
            ["Explainers", "Clear teaching"],
            ["Psychology", "Behaviour & growth"],
            ["Documentaries", "Real-world stories"],
            ["9:16", "Native vertical"],
          ].map(([value, label]) => (
            <div key={label} className="border-r border-ink/10 px-4 py-2 last:border-r-0 sm:px-6">
              <p className="font-display text-2xl font-semibold tracking-[-0.05em] sm:text-3xl">
                {value}
              </p>
              <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                {label}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
