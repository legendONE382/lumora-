"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/Header";
import { PLATFORMS, VIDEO_TYPES, VOICE_ENGINES } from "@/components/create/options";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Info,
  Link2,
  SlidersHorizontal,
  Sparkles,
  Type,
} from "lucide-react";

function emptyForm() {
  return {
    url: "",
    idea: "",
    contentType: "auto",
    objective: "",
    audience: "",
    platform: "tiktok",
    duration: 30,
    tone: "clear, natural, appropriate to the subject",
    cta: "",
    ctaUrl: "",
    voiceEngine: "piper",
  };
}

function formFromParams(params: URLSearchParams) {
  const contentType = params.get("contentType") || "auto";
  const platform = params.get("platform") || "tiktok";
  const duration = parseInt(params.get("duration") || "30", 10) || 30;

  return {
    url: params.get("url") || "",
    idea: params.get("idea") || "",
    contentType: VIDEO_TYPES.some((option) => option.value === contentType) ? contentType : "auto",
    objective: params.get("objective") || "",
    audience: params.get("audience") || "",
    platform: PLATFORMS.some((option) => option.value === platform) ? platform : "tiktok",
    duration: Math.max(15, Math.min(60, duration)),
    tone: params.get("tone") || "clear, natural, appropriate to the subject",
    cta: params.get("cta") || "",
    ctaUrl: params.get("ctaUrl") || "",
    voiceEngine: params.get("voiceEngine") === "gemini" ? "gemini" : "piper",
  };
}

export default function CreateBriefForm() {
  const router = useRouter();
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);

  useEffect(() => {
    const initial = formFromParams(new URLSearchParams(window.location.search));
    setForm(initial);
    setAdvancedOpen(
      Boolean(
        initial.url ||
          initial.contentType !== "auto" ||
          initial.objective ||
          initial.audience ||
          initial.duration !== 30 ||
          initial.cta ||
          initial.ctaUrl ||
          initial.voiceEngine !== "piper"
      )
    );
  }, []);

  const source = form.idea.trim() || form.url.trim();
  const selectedType = VIDEO_TYPES.find((option) => option.value === form.contentType) ?? VIDEO_TYPES[0];
  const selectedEngine = VOICE_ENGINES.find((option) => option.value === form.voiceEngine) ?? VOICE_ENGINES[0];
  const selectedPlatform = PLATFORMS.find((option) => option.value === form.platform) ?? PLATFORMS[0];
  const needsCta = form.contentType === "advertisement" || form.contentType === "announcement";

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (!source) {
      setError("Add a brief or a source URL first.");
      return;
    }
    if (form.url.trim() && !/^https?:\/\//i.test(form.url.trim())) {
      setError("The source URL should start with http:// or https://.");
      return;
    }

    const params = new URLSearchParams();
    params.set("start", "1");
    if (form.idea.trim()) params.set("idea", form.idea.trim());
    if (form.url.trim()) params.set("url", form.url.trim());
    params.set("contentType", form.contentType);
    if (form.objective.trim()) params.set("objective", form.objective.trim());
    if (form.audience.trim()) params.set("audience", form.audience.trim());
    params.set("platform", form.platform);
    params.set("duration", String(form.duration));
    if (form.tone.trim()) params.set("tone", form.tone.trim());
    if (form.cta.trim()) params.set("cta", form.cta.trim());
    if (form.ctaUrl.trim()) params.set("ctaUrl", form.ctaUrl.trim());
    params.set("voiceEngine", form.voiceEngine);
    router.push(`/create?${params.toString()}`);
  };

  return (
    <div className="min-h-screen">
      <Header />
      <div className="mx-auto max-w-[1500px] px-4 pb-32 pt-10 sm:px-6 sm:pt-16 lg:px-10 lg:pb-24">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <div className="mb-5 flex items-center gap-3">
              <span className="h-px w-8 bg-flame" />
              <span className="eyebrow">New film / brief</span>
            </div>
            <h1 className="font-display text-[clamp(3.2rem,6.4vw,6.5rem)] font-semibold leading-[0.85] tracking-[-0.07em]">
              What should
              <br />
              the film <span className="text-flame">explain?</span>
            </h1>
          </div>
          <p className="max-w-sm text-sm leading-6 text-muted sm:pb-2">
            Start with a real question, topic or story. Lumora directs the script,
            footage, narration, captions and music into a short vertical film.
          </p>
        </div>

        {error && (
          <div role="alert" className="mt-8 flex items-center gap-3 rounded-2xl border border-flame/30 bg-flame/10 px-4 py-3 text-sm text-flame">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-10 grid items-start gap-5 lg:grid-cols-[1fr_360px]">
          <div className="space-y-5">
            <section className="paper-card p-5 sm:p-7">
              <div className="mb-6 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">01 / The brief</span>
                <span className="rounded-full bg-lime px-3 py-1 font-mono text-[9px] uppercase tracking-[0.14em]">Required</span>
              </div>

              <label htmlFor="brief" className="field-label">What should the film explain?</label>
              <div className="relative">
                <Type className="absolute left-4 top-4 h-4 w-4 text-muted" />
                <textarea
                  id="brief"
                  rows={7}
                  className="field min-h-[180px] resize-y !py-4 !pl-11 leading-6"
                  placeholder="Explain the idea in your own words. A question works. So does a short script, a lesson objective, or the story you want to tell…"
                  value={form.idea}
                  onChange={(event) => setForm({ ...form, idea: event.target.value })}
                />
              </div>
              <p className="mt-3 text-xs leading-5 text-muted">
                One clear idea is easier to direct than a list of points. Lumora
                will turn this into a hook, an explanation and a takeaway.
              </p>

              <div className="mt-7 border-t border-ink/10 pt-6">
                <label htmlFor="source-url" className="field-label">
                  Source URL <span className="normal-case tracking-normal text-muted/80">(optional)</span>
                </label>
                <div className="relative">
                  <Link2 className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    id="source-url"
                    type="url"
                    className="field !py-4 !pl-11"
                    placeholder="https://example.com/article-or-source"
                    value={form.url}
                    onChange={(event) => setForm({ ...form, url: event.target.value })}
                  />
                </div>
                <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  A source gives Lumora facts and context. You can use the brief
                  alone if you already have the idea.
                </p>
              </div>
            </section>

            <details
              className="paper-card group p-5 sm:p-7"
              open={advancedOpen}
              onToggle={(event) => setAdvancedOpen(event.currentTarget.open)}
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink text-lime">
                    <SlidersHorizontal className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">02 / Creative direction</p>
                    <p className="mt-1 text-sm font-semibold">
                      {selectedType.label} · {form.duration}s · {selectedEngine.label}
                    </p>
                  </div>
                </div>
                <ChevronDown className="h-5 w-5 text-muted transition group-open:rotate-180" />
              </summary>

              <div className="mt-7 border-t border-ink/10 pt-6">
                <label className="field-label">Video type</label>
                <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
                  {VIDEO_TYPES.map((option) => {
                    const active = form.contentType === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setForm({ ...form, contentType: option.value })}
                        className={`rounded-2xl border px-3.5 py-3 text-left transition ${
                          active
                            ? "border-ink bg-ink text-canvas"
                            : "border-ink/15 bg-transparent text-ink hover:border-ink/40 hover:bg-canvas"
                        }`}
                      >
                        <span className="flex items-center justify-between gap-2 text-sm font-semibold">
                          {option.label}
                          {active && <CheckCircle2 className="h-3.5 w-3.5 text-lime" />}
                        </span>
                        <span className={`mt-0.5 block text-[11px] ${active ? "text-canvas/50" : "text-muted"}`}>
                          {option.description}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="objective" className="field-label">Goal</label>
                    <input
                      id="objective"
                      className="field"
                      placeholder="e.g. teach, inspire, inform"
                      value={form.objective}
                      onChange={(event) => setForm({ ...form, objective: event.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor="audience" className="field-label">Audience</label>
                    <input
                      id="audience"
                      className="field"
                      placeholder="e.g. small business owners"
                      value={form.audience}
                      onChange={(event) => setForm({ ...form, audience: event.target.value })}
                    />
                  </div>
                </div>

                <div className="mt-4">
                  <label htmlFor="tone" className="field-label">Tone</label>
                  <input
                    id="tone"
                    className="field"
                    placeholder="e.g. calm and thoughtful, energetic, authoritative"
                    value={form.tone}
                    onChange={(event) => setForm({ ...form, tone: event.target.value })}
                  />
                </div>

                <div className="mt-6 rounded-2xl border border-ink/15 bg-canvas/60 p-4 sm:p-5">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <label htmlFor="duration" className="field-label">Duration</label>
                      <p className="font-display text-3xl font-semibold tracking-[-0.05em]">
                        {form.duration}<span className="ml-1 text-base font-normal text-muted">sec</span>
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {[15, 30, 45, 60].map((seconds) => (
                        <button
                          key={seconds}
                          type="button"
                          onClick={() => setForm({ ...form, duration: seconds })}
                          className={`whitespace-nowrap rounded-full px-3 py-1.5 font-mono text-[10px] transition ${
                            form.duration === seconds
                              ? "bg-ink text-canvas"
                              : "border border-ink/15 bg-paper text-muted hover:border-ink hover:text-ink"
                          }`}
                        >
                          {seconds}s
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    id="duration"
                    type="range"
                    min={15}
                    max={60}
                    step={5}
                    value={form.duration}
                    onChange={(event) =>
                      setForm({ ...form, duration: Math.max(15, Math.min(60, Number(event.target.value))) })
                    }
                    className="mt-5 h-1 w-full cursor-pointer appearance-none rounded-full bg-ink/15 accent-ink"
                  />
                  <div className="mt-2 flex justify-between font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                    <span>15s</span>
                    <span>60s</span>
                  </div>
                </div>

                {needsCta && (
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="cta" className="field-label">Call to action</label>
                      <input
                        id="cta"
                        className="field"
                        placeholder="e.g. Learn more"
                        value={form.cta}
                        onChange={(event) => setForm({ ...form, cta: event.target.value })}
                      />
                    </div>
                    <div>
                      <label htmlFor="ctaUrl" className="field-label">CTA URL</label>
                      <input
                        id="ctaUrl"
                        type="url"
                        className="field"
                        placeholder="https://example.com"
                        value={form.ctaUrl}
                        onChange={(event) => setForm({ ...form, ctaUrl: event.target.value })}
                      />
                    </div>
                  </div>
                )}

                <div className="mt-6">
                  <label className="field-label">Voice</label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {VOICE_ENGINES.map((option) => {
                      const active = form.voiceEngine === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setForm({ ...form, voiceEngine: option.value })}
                          className={`rounded-2xl border p-4 text-left transition ${
                            active
                              ? "border-ink bg-ink text-canvas"
                              : "border-ink/15 bg-transparent text-ink hover:border-ink/40 hover:bg-canvas"
                          }`}
                        >
                          <span className="flex items-center justify-between">
                            <span className="font-display text-xl font-semibold tracking-[-0.04em]">{option.label}</span>
                            {active && <span className="h-2 w-2 rounded-full bg-lime" />}
                          </span>
                          <span className={`mt-1.5 block text-xs leading-5 ${active ? "text-canvas/50" : "text-muted"}`}>
                            {option.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </details>

            <div className="rounded-2xl border border-ink/15 bg-paper p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-flame" />
                <p className="text-xs leading-5 text-muted">
                  <span className="font-semibold text-ink">A note on accuracy.</span>{" "}
                  Lumora selects stock footage and writes from the material you
                  provide. It does not film real events or independently verify
                  every claim, so review the script before publishing.
                </p>
              </div>
            </div>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24">
            <div className="rounded-[1.75rem] border border-ink/20 bg-ink p-5 text-canvas sm:p-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-canvas/45">Project settings</p>
              <div className="mt-6">
                <p className="field-label !text-canvas/45">Optimise for</p>
                <div className="grid grid-cols-2 gap-2">
                  {PLATFORMS.map((platform) => (
                    <button
                      key={platform.value}
                      type="button"
                      onClick={() => setForm({ ...form, platform: platform.value })}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                        form.platform === platform.value
                          ? "border-lime bg-lime text-ink"
                          : "border-canvas/15 text-canvas/65 hover:border-canvas/40 hover:text-canvas"
                      }`}
                    >
                      {platform.label}
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-[11px] leading-5 text-canvas/40">
                  Lumora prepares the cut for this platform. It does not publish
                  for you.
                </p>
              </div>

              <div className="mt-6 space-y-3 border-t border-canvas/10 pt-5">
                {[
                  ["Format", selectedType.label],
                  ["Duration", `${form.duration} seconds`],
                  ["Voice", selectedEngine.label],
                  ["Output", "9:16 · 1080p"],
                  ["Optimised for", selectedPlatform.label],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-3">
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-canvas/40">{label}</span>
                    <span className="text-right text-xs text-canvas/80">{value}</span>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={!source}
                className="btn-lime mt-7 w-full !rounded-xl disabled:pointer-events-none disabled:opacity-40"
              >
                Generate film
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl border border-ink/15 bg-paper p-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-flame" />
                <span className="font-mono text-[9px] uppercase tracking-[0.14em]">What happens next</span>
              </div>
              <p className="mt-2 text-xs leading-5 text-muted">
                Lumora plans, sources, voices and renders the film. This usually
                takes 1–3 minutes. Keep the tab open while it works.
              </p>
            </div>
          </aside>

          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/15 bg-canvas/95 p-3 backdrop-blur-xl sm:hidden">
            <button
              type="submit"
              disabled={!source}
              className="btn-lime w-full disabled:pointer-events-none disabled:opacity-40"
            >
              Generate film
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
