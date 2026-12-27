"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/Header";
import { PLATFORMS, VIDEO_TYPES, VOICE_ENGINES } from "@/components/create/options";
import { AlertCircle, ArrowUpRight, CheckCircle2, Sparkles } from "lucide-react";

export default function CreateBriefForm() {
  const router = useRouter();
  const [form, setForm] = useState(() => {
    const params =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams();
    return {
      url: params.get("url") || "",
      idea: params.get("idea") || "",
      contentType: params.get("contentType") || "auto",
      objective: params.get("objective") || "",
      audience: params.get("audience") || "",
      platform: params.get("platform") || "tiktok",
      duration: parseInt(params.get("duration") || "30", 10) || 30,
      tone: params.get("tone") || "clear, natural, appropriate to the subject",
      cta: params.get("cta") || "",
      ctaUrl: params.get("ctaUrl") || "",
      voiceEngine: params.get("voiceEngine") === "gemini" ? "gemini" : "piper",
    };
  });
  const [error, setError] = useState("");
  const source = form.url || form.idea;
  const selectedType = VIDEO_TYPES.find((option) => option.value === form.contentType) ?? VIDEO_TYPES[0];
  const selectedEngine = VOICE_ENGINES.find((option) => option.value === form.voiceEngine) ?? VOICE_ENGINES[0];
  const selectedPlatform = PLATFORMS.find((option) => option.value === form.platform) ?? PLATFORMS[0];

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!source.trim()) {
      setError("Add a source URL or describe the film first.");
      return;
    }
    const params = new URLSearchParams();
    params.set("start", "1");
    params.set("url", form.url);
    params.set("idea", form.idea);
    params.set("contentType", form.contentType);
    if (form.objective.trim()) params.set("objective", form.objective.trim());
    params.set("audience", form.audience);
    params.set("platform", form.platform);
    params.set("duration", String(form.duration));
    params.set("tone", form.tone);
    if (form.cta.trim()) params.set("cta", form.cta.trim());
    if (form.ctaUrl.trim()) params.set("ctaUrl", form.ctaUrl.trim());
    params.set("voiceEngine", form.voiceEngine);
    router.push(`/create?${params.toString()}`);
  };

  return (
    <div className="min-h-screen">
      <Header />
      <div className="mx-auto max-w-[1500px] px-4 pb-24 pt-12 sm:px-6 sm:pt-16 lg:px-10">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <div className="mb-5 flex items-center gap-3">
              <span className="h-px w-8 bg-flame" />
              <span className="eyebrow">New film / brief</span>
            </div>
            <h1 className="font-display text-[clamp(3.2rem,6.4vw,6.5rem)] font-semibold leading-[0.85] tracking-[-0.07em]">
              Tell us what
              <br />
              to <span className="text-flame">make.</span>
            </h1>
          </div>
          <p className="max-w-sm text-sm leading-6 text-muted sm:pb-2">
            Give Lumora a source and a little direction. Everything else — the
            script, footage, voice, captions, and music — is handled in one pass.
          </p>
        </div>

        {error && (
          <div className="mt-8 flex items-center gap-3 rounded-2xl border border-flame/30 bg-flame/10 px-4 py-3 text-sm text-flame">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-10 grid items-start gap-5 lg:grid-cols-[1fr_360px]">
          <div className="space-y-5">
            <section className="paper-card p-5 sm:p-7">
              <div className="mb-6 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">01 / Source</span>
                <span className="rounded-full bg-lime px-3 py-1 font-mono text-[9px] uppercase tracking-[0.14em]">Required</span>
              </div>
              <label htmlFor="source" className="field-label">Link or idea</label>
              <div className="relative">
                <Sparkles className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  id="source"
                  className="field !py-4 !pl-11"
                  placeholder="Paste a URL or describe the film"
                  value={source}
                  onChange={(event) => {
                    const value = event.target.value;
                    setForm({
                      ...form,
                      url: value.startsWith("http") ? value : "",
                      idea: value.startsWith("http") ? "" : value,
                    });
                  }}
                />
              </div>
              <p className="mt-3 text-xs leading-5 text-muted">
                A URL gives Lumora facts and context. A sentence works too — it
                will build the story around your idea.
              </p>
            </section>

            <section className="paper-card p-5 sm:p-7">
              <div className="mb-6 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">02 / Direction</span>
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">Optional</span>
              </div>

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

              {(form.contentType === "advertisement" || form.contentType === "announcement") && (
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
                      className="field"
                      placeholder="https://example.com"
                      value={form.ctaUrl}
                      onChange={(event) => setForm({ ...form, ctaUrl: event.target.value })}
                    />
                  </div>
                </div>
              )}
            </section>

            <section className="paper-card p-5 sm:p-7">
              <div className="mb-6 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">03 / Voice</span>
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">Narration</span>
              </div>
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
            </section>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24">
            <div className="rounded-[1.75rem] border border-ink/20 bg-ink p-5 text-canvas sm:p-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-canvas/45">Project settings</p>
              <div className="mt-6">
                <p className="field-label !text-canvas/45">Publish to</p>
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
              </div>

              <div className="mt-6 space-y-3 border-t border-canvas/10 pt-5">
                {[
                  ["Format", selectedType.label],
                  ["Duration", `${form.duration} seconds`],
                  ["Voice", selectedEngine.label],
                  ["Output", "9:16 · 1080p"],
                  ["Destination", selectedPlatform.label],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-3">
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-canvas/40">{label}</span>
                    <span className="text-right text-xs text-canvas/80">{value}</span>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={!source.trim()}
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
                Lumora plans, sources, voices, and renders the film. This usually
                takes 1–3 minutes.
              </p>
            </div>
          </aside>

          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/15 bg-canvas/95 p-3 backdrop-blur-xl sm:hidden">
            <button
              type="submit"
              disabled={!source.trim()}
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
