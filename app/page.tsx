import Header from "@/components/Header";
import Hero from "@/components/Hero";
import ExampleVideo from "@/components/ExampleVideo";
import {
  ArrowUpRight,
  Captions,
  Gauge,
  Image as ImageIcon,
  Sparkles,
  Volume2,
  Wand2,
} from "lucide-react";

const MARQUEE_ITEMS = [
  "SCRIPT",
  "VOICE",
  "VISUALS",
  "CAPTIONS",
  "MUSIC",
  "MP4",
];

const STEPS = [
  {
    title: "Drop the brief",
    description:
      "Paste a URL, describe a product, or explain the idea. Lumora reads the source and works out what the film needs to say.",
  },
  {
    title: "The studio plans",
    description:
      "It writes the script, chooses a format, builds the scene list, and directs the visuals and voice for the subject.",
  },
  {
    title: "Your film renders",
    description:
      "Narration, captions, music, and footage are assembled into a finished 1080 × 1920 MP4, ready to post.",
  },
];

const FEATURES = [
  {
    icon: Wand2,
    title: "Creative direction",
    description:
      "A structured film plan instead of a random montage. Script, scenes, pacing, and visual language are decided together.",
    className: "bg-ink text-canvas md:col-span-2",
    iconClass: "bg-lime text-ink",
    accentClass: "text-lime",
  },
  {
    icon: ImageIcon,
    title: "Real footage",
    description: "Pexels video and photography, with semantic fallbacks so no scene is left empty.",
    className: "bg-paper",
    iconClass: "bg-sky/30 text-ink",
  },
  {
    icon: Volume2,
    title: "Natural narration",
    description: "Local Piper speech, paced and mixed for the subject. No API bill, no vendor lock-in.",
    className: "bg-lime",
    iconClass: "bg-ink text-lime",
  },
  {
    icon: Captions,
    title: "Burned-in captions",
    description: "High-contrast captions rendered into every frame, so the film reads with sound off.",
    className: "bg-paper",
    iconClass: "bg-flame/15 text-flame",
  },
  {
    icon: Gauge,
    title: "Music that sits under",
    description: "Mood-matched beds are levelled and ducked beneath the voice, never over it.",
    className: "bg-paper",
    iconClass: "bg-ink/5 text-ink",
  },
  {
    icon: Sparkles,
    title: "Vertical by default",
    description: "A native 9:16 canvas for Reels, Shorts, and TikTok — no cropping after the fact.",
    className: "bg-paper",
    iconClass: "bg-lime text-ink",
  },
];

const USE_CASES = [
  "Product films",
  "Explained simply",
  "Stories that land",
  "Documentary notes",
  "Launch announcements",
  "Ideas worth sharing",
];

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <span className="h-px w-8 bg-flame" />
      <span className="eyebrow">{children}</span>
    </div>
  );
}

export default function Home() {
  return (
    <main className="min-h-screen overflow-x-hidden">
      <Header />
      <Hero />

      <div className="overflow-hidden border-y border-ink bg-lime py-3.5 text-ink">
        <div className="flex w-max animate-marquee whitespace-nowrap">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex items-center" aria-hidden={copy === 1}>
              {MARQUEE_ITEMS.map((item) => (
                <span key={`${copy}-${item}`} className="flex items-center">
                  <span className="px-5 font-display text-lg font-semibold tracking-[-0.03em] sm:px-8 sm:text-xl">
                    {item}
                  </span>
                  <span className="text-flame">✳</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <section id="work" className="relative overflow-hidden bg-ink text-canvas">
        <div className="pointer-events-none absolute inset-0 grid-lines opacity-[0.08]" />
        <div className="relative mx-auto max-w-[1500px] px-4 py-20 sm:px-6 sm:py-28 lg:px-10">
          <div className="grid items-center gap-12 lg:grid-cols-[1fr_.75fr] lg:gap-20">
            <div>
              <div className="mb-6 flex items-center gap-3">
                <span className="h-px w-8 bg-lime" />
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-canvas/50">
                  Selected output / 001
                </span>
              </div>
              <h2 className="max-w-2xl font-display text-[clamp(2.7rem,5.2vw,5.2rem)] font-semibold leading-[0.92] tracking-[-0.055em]">
                A finished film,
                <br />
                not a draft.
              </h2>
              <p className="mt-7 max-w-lg text-base leading-7 text-canvas/60">
                This is one real Lumora render: script, stock footage, local
                narration, burned-in captions, and a music bed — assembled
                without an editor.
              </p>

              <div className="mt-9 grid max-w-lg grid-cols-2 gap-px overflow-hidden rounded-2xl border border-canvas/15 bg-canvas/15">
                {[
                  ["1080 × 1920", "Delivery"],
                  ["9:16", "Format"],
                  ["Piper", "Voice"],
                  ["One pass", "Assembly"],
                ].map(([value, label]) => (
                  <div key={label} className="bg-ink px-5 py-4">
                    <p className="font-display text-xl font-semibold tracking-[-0.04em]">
                      {value}
                    </p>
                    <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.16em] text-canvas/40">
                      {label}
                    </p>
                  </div>
                ))}
              </div>

              <a href="/create" className="btn-lime mt-8">
                Make a film like this
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>

            <div className="mx-auto w-full max-w-[390px]">
              <div className="rounded-[2.6rem] border border-canvas/15 bg-canvas/5 p-2.5">
                <ExampleVideo
                  src="/demo/example.mp4"
                  title="Generated by Lumora"
                  showMeta={false}
                />
              </div>
              <div className="mt-5 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.16em] text-canvas/40">
                <span>Narration + captions + music</span>
                <span>Sample 001</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1500px] px-4 py-20 sm:px-6 sm:py-28 lg:px-10">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <SectionLabel>Capabilities</SectionLabel>
            <h2 className="max-w-2xl font-display text-[clamp(2.8rem,5vw,5rem)] font-semibold leading-[0.92] tracking-[-0.055em]">
              The whole studio,
              <br />
              in one prompt.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-6 text-muted md:pb-2">
            Lumora handles the parts that normally need a writer, researcher,
            editor, voice actor, and sound designer.
          </p>
        </div>

        <div className="mt-12 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <div
              key={feature.title}
              className={`group relative overflow-hidden rounded-[1.75rem] border border-ink/10 p-6 transition duration-500 hover:-translate-y-1 sm:p-7 ${feature.className}`}
            >
              <div className={`mb-8 flex h-11 w-11 items-center justify-center rounded-2xl ${feature.iconClass}`}>
                <feature.icon className="h-5 w-5" />
              </div>
              <h3 className="font-display text-2xl font-semibold tracking-[-0.04em]">
                {feature.title}
              </h3>
              <p className={`mt-3 max-w-sm text-sm leading-6 ${feature.className.includes("bg-ink") ? "text-canvas/55" : "text-muted"}`}>
                {feature.description}
              </p>
              <ArrowUpRight className={`absolute right-6 top-6 h-5 w-5 opacity-0 transition duration-300 group-hover:opacity-100 ${feature.accentClass ?? "text-ink"}`} />
            </div>
          ))}
        </div>
      </section>

      <section id="process" className="border-y border-ink/15 bg-paper">
        <div className="mx-auto max-w-[1500px] px-4 py-20 sm:px-6 sm:py-28 lg:px-10">
          <SectionLabel>Process</SectionLabel>
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <h2 className="max-w-2xl font-display text-[clamp(2.8rem,5vw,5rem)] font-semibold leading-[0.92] tracking-[-0.055em]">
              From thought
              <br />
              to final cut.
            </h2>
            <p className="max-w-sm text-sm leading-6 text-muted">
              No timeline, no asset wrangling, no rendering queue you have to
              babysit. Three steps, one output.
            </p>
          </div>

          <div className="mt-14 border-t border-ink/15">
            {STEPS.map((step, index) => (
              <div
                key={step.title}
                className="group grid gap-4 border-b border-ink/15 py-7 md:grid-cols-[80px_1fr_1fr_48px] md:items-start md:gap-8 md:py-9"
              >
                <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-flame">
                  0{index + 1}
                </span>
                <h3 className="font-display text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">
                  {step.title}
                </h3>
                <p className="max-w-md text-sm leading-6 text-muted">{step.description}</p>
                <ArrowUpRight className="h-5 w-5 text-muted transition duration-300 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-ink" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="overflow-hidden bg-ink py-12 text-canvas sm:py-16">
        <div className="flex w-max animate-marquee-reverse items-center whitespace-nowrap">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex items-center" aria-hidden={copy === 1}>
              {USE_CASES.map((useCase) => (
                <span key={`${copy}-${useCase}`} className="flex items-center">
                  <span className="px-6 font-display text-[clamp(2rem,4vw,4.2rem)] font-semibold tracking-[-0.055em] sm:px-10">
                    {useCase}
                  </span>
                  <span className="text-lime">✳</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 grid-lines opacity-30" />
        <div className="relative mx-auto max-w-[1500px] px-4 py-24 text-center sm:px-6 sm:py-36 lg:px-10">
          <p className="eyebrow">Your next film / 002</p>
          <h2 className="mx-auto mt-6 max-w-4xl font-display text-[clamp(3rem,7vw,7rem)] font-semibold leading-[0.86] tracking-[-0.07em]">
            Make something
            <br />
            worth <span className="text-flame">watching.</span>
          </h2>
          <p className="mx-auto mt-7 max-w-lg text-sm leading-6 text-muted">
            One brief. One vertical film. Ready for the feed in a couple of
            minutes.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a href="/create" className="btn-primary">
              Start a film
              <ArrowUpRight className="h-4 w-4" />
            </a>
            <a href="/projects" className="btn-ghost">
              Browse projects
            </a>
          </div>
        </div>
      </section>

      <footer className="border-t border-ink/15">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-4 px-4 py-8 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
          <span className="font-display text-lg font-semibold tracking-[-0.04em] text-ink">
            lumora<span className="text-flame">.</span>
          </span>
          <span className="font-mono text-[9px] uppercase tracking-[0.16em]">
            Built for creators · 2026
          </span>
        </div>
      </footer>
    </main>
  );
}
