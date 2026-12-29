import Link from "next/link";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import ExampleVideo from "@/components/ExampleVideo";
import SiteFooter from "@/components/SiteFooter";
import JsonLd from "@/components/seo/JsonLd";
import { DEFAULT_DESCRIPTION, webPageJsonLd } from "@/lib/seo";
import {
  ArrowUpRight,
  BookOpen,
  Brain,
  Captions,
  Clapperboard,
  Gauge,
  Image as ImageIcon,
  Sparkles,
  TrendingUp,
  Volume2,
  Wand2,
} from "lucide-react";

const MARQUEE_ITEMS = [
  "EXPLAINERS",
  "PSYCHOLOGY",
  "DOCUMENTARIES",
  "PERSONAL GROWTH",
  "SCRIPT",
  "VOICE",
  "CAPTIONS",
];

const CORE_CATEGORIES = [
  {
    href: "/educational-videos",
    icon: BookOpen,
    label: "Educational explainers",
    title: "Make the idea land.",
    description:
      "Turn a topic, article or lesson into a clear, narrated explainer with one idea per scene.",
    example: "Why leaves change colour",
    cta: "Explore explainers",
    className: "bg-lime",
  },
  {
    href: "/documentary-shorts",
    icon: Clapperboard,
    label: "Mini-documentaries",
    title: "Give a real story context.",
    description:
      "Shape a reported story, place or community into a short documentary-style film with a visible arc.",
    example: "A market before sunrise",
    cta: "Explore documentaries",
    className: "bg-paper",
  },
  {
    href: "/psychology-videos",
    icon: Brain,
    label: "Psychology & behaviour",
    title: "Make behaviour make sense.",
    description:
      "Explain how people think, feel and change through a short video essay with a useful takeaway.",
    example: "Why we procrastinate",
    cta: "Explore psychology",
    className: "bg-sky/40",
  },
  {
    href: "/create?contentType=motivational",
    icon: TrendingUp,
    label: "Motivational & growth",
    title: "Turn a lesson into momentum.",
    description:
      "Build a personal-growth film around a turning point, a reflection and a practical next step.",
    example: "How small habits compound",
    cta: "Start a growth film",
    className: "bg-paper",
  },
];

const FEATURES = [
  {
    icon: Wand2,
    title: "AI direction",
    description:
      "A structured film plan, not a random montage. Script, scenes, pacing and visual language are decided together.",
    className: "bg-ink text-canvas md:col-span-2",
    iconClass: "bg-lime text-ink",
    accentClass: "text-lime",
  },
  {
    icon: ImageIcon,
    title: "Stock footage, clearly sourced",
    description:
      "Pexels video and photography, with semantic fallbacks so no scene is left empty. Lumora does not film original events.",
    className: "bg-paper",
    iconClass: "bg-sky/30 text-ink",
  },
  {
    icon: Volume2,
    title: "Narrated for listening",
    description:
      "Local Piper speech, paced for the subject. No API bill, no vendor lock-in. Review the voice before publishing.",
    className: "bg-lime",
    iconClass: "bg-ink text-lime",
  },
  {
    icon: Captions,
    title: "Captions in the frame",
    description:
      "High-contrast captions are rendered into every scene, so the film still reads with the sound off.",
    className: "bg-paper",
    iconClass: "bg-flame/15 text-flame",
  },
  {
    icon: Gauge,
    title: "Music that sits under",
    description:
      "Mood-matched beds are levelled and ducked beneath the voice, never over it.",
    className: "bg-paper",
    iconClass: "bg-ink/5 text-ink",
  },
  {
    icon: Sparkles,
    title: "Vertical by default",
    description:
      "A native 9:16 canvas for short-form feeds. One finished 1080 × 1920 MP4, ready for review.",
    className: "bg-paper",
    iconClass: "bg-lime text-ink",
  },
];

const AUDIENCES = [
  {
    title: "Teachers & course creators",
    description: "Explain a concept with a clear spine and captions that work in a classroom or a feed.",
  },
  {
    title: "Nonfiction & documentary creators",
    description: "Turn reporting or a real-world story into a short first cut for review and publishing.",
  },
  {
    title: "Psychology & growth creators",
    description: "Make behaviour and personal growth ideas feel concrete without overclaiming.",
  },
  {
    title: "Small teams with a point of view",
    description: "Share a launch, a product idea or a piece of expertise without building a production pipeline.",
  },
];

const STEPS = [
  {
    title: "Bring the idea",
    description:
      "Start with a question, a topic, an article, a script or a source URL. Lumora reads the material and works out what the film needs to say.",
  },
  {
    title: "Lumora directs",
    description:
      "It writes the script, chooses a format, builds the scene list and directs the visuals and voice for the subject.",
  },
  {
    title: "Production runs",
    description:
      "Relevant stock footage is selected, narration is recorded locally, and captions and a ducked music bed are assembled.",
  },
  {
    title: "Review the cut",
    description:
      "You get a finished vertical MP4. Check the facts, the framing and the voice before you publish.",
  },
];

const USE_CASES = [
  "Explained simply",
  "Behaviour, understood",
  "Stories with context",
  "Growth that sticks",
  "Ideas worth sharing",
  "First cuts, finished",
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
      <JsonLd
        data={webPageJsonLd({
          path: "/",
          name: "Lumora — Your AI director for short-form explainers",
          description: DEFAULT_DESCRIPTION,
        })}
      />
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
                  Selected output / motivational sample
                </span>
              </div>
              <h2 className="max-w-2xl font-display text-[clamp(2.7rem,5.2vw,5.2rem)] font-semibold leading-[0.92] tracking-[-0.055em]">
                A short, directed film.
                <br />
                Not a draft.
              </h2>
              <p className="mt-7 max-w-lg text-base leading-7 text-canvas/60">
                One real Lumora render: a planned script, selected stock footage,
                local narration, burned-in captions and a music bed — assembled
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

              <Link href="/create" className="btn-lime mt-8">
                Make a film like this
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mx-auto w-full max-w-[390px]">
              <div className="rounded-[2.6rem] border border-canvas/15 bg-canvas/5 p-2.5">
                <ExampleVideo
                  src="/demo/example.mp4"
                  title="Face fear and take action"
                  showMeta={false}
                />
              </div>
              <div className="mt-5 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.16em] text-canvas/40">
                <span>Narration + captions + music</span>
                <span>Sample / motivational</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1500px] px-4 py-20 sm:px-6 sm:py-28 lg:px-10">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <SectionLabel>What we make</SectionLabel>
            <h2 className="max-w-3xl font-display text-[clamp(2.8rem,5vw,5rem)] font-semibold leading-[0.92] tracking-[-0.055em]">
              Real subjects.
              <br />
              Directed with intent.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-6 text-muted md:pb-2">
            Lumora is built around explainers and real-world stories, not generic
            product montages. Advertisements are still supported when that is the
            right format.
          </p>
        </div>

        <div className="mt-12 grid gap-3 md:grid-cols-2">
          {CORE_CATEGORIES.map((category, index) => (
            <Link
              key={category.href}
              href={category.href}
              className={`group relative overflow-hidden rounded-[1.75rem] border border-ink/10 p-6 transition duration-500 hover:-translate-y-1 hover:border-ink/25 sm:p-8 ${category.className}`}
            >
              <div className="flex items-start justify-between gap-5">
                <div>
                  <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-ink/55">
                    0{index + 1} / {category.label}
                  </span>
                  <h3 className="mt-5 max-w-sm font-display text-3xl font-semibold leading-[0.95] tracking-[-0.05em] sm:text-4xl">
                    {category.title}
                  </h3>
                </div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-ink text-lime">
                  <category.icon className="h-5 w-5" />
                </span>
              </div>
              <p className="mt-4 max-w-md text-sm leading-6 text-ink/65">{category.description}</p>
              <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-4">
                <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink/50">
                  Example: {category.example}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  {category.cta}
                  <ArrowUpRight className="h-3.5 w-3.5 transition duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1500px] px-4 py-20 sm:px-6 sm:py-28 lg:px-10">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <SectionLabel>Capabilities</SectionLabel>
            <h2 className="max-w-2xl font-display text-[clamp(2.8rem,5vw,5rem)] font-semibold leading-[0.92] tracking-[-0.055em]">
              A director,
              <br />
              not a clip generator.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-6 text-muted md:pb-2">
            Lumora handles the parts that normally need a writer, researcher,
            editor, voice actor and sound designer — while keeping the process
            reviewable.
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
              <p
                className={`mt-3 max-w-sm text-sm leading-6 ${
                  feature.className.includes("bg-ink")
                    ? "text-canvas/55"
                    : feature.className.includes("bg-lime")
                      ? "text-ink/65"
                      : "text-muted"
                }`}
              >
                {feature.description}
              </p>
              <ArrowUpRight className={`absolute right-6 top-6 h-5 w-5 opacity-0 transition duration-300 group-hover:opacity-100 ${feature.accentClass ?? "text-ink"}`} />
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-ink/15 bg-paper">
        <div className="mx-auto max-w-[1500px] px-4 py-20 sm:px-6 sm:py-28 lg:px-10">
          <SectionLabel>Who it is for</SectionLabel>
          <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
            <div>
              <h2 className="max-w-2xl font-display text-[clamp(2.8rem,5vw,5rem)] font-semibold leading-[0.92] tracking-[-0.055em]">
                For people with
                <br />
                something to explain.
              </h2>
              <p className="mt-6 max-w-md text-sm leading-6 text-muted">
                Lumora is for educators, nonfiction storytellers, psychology
                communicators and small teams who need a considered first cut —
                not another automated clip reel.
              </p>
              <Link href="/create" className="btn-primary mt-7">
                Start with a brief
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {AUDIENCES.map((audience) => (
                <div key={audience.title} className="rounded-2xl border border-ink/10 bg-canvas p-4">
                  <h3 className="font-display text-lg font-semibold tracking-[-0.03em]">{audience.title}</h3>
                  <p className="mt-2 text-xs leading-5 text-muted">{audience.description}</p>
                </div>
              ))}
            </div>
          </div>
          <p className="mt-10 border-t border-ink/10 pt-5 text-xs leading-5 text-muted">
            Need a product film, launch or announcement? Those formats are still
            supported in the studio. Lumora simply does not treat them as the
            default.
          </p>
        </div>
      </section>

      <section id="process" className="mx-auto max-w-[1500px] px-4 py-20 sm:px-6 sm:py-28 lg:px-10">
        <SectionLabel>Process</SectionLabel>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <h2 className="max-w-2xl font-display text-[clamp(2.8rem,5vw,5rem)] font-semibold leading-[0.92] tracking-[-0.055em]">
            From thought
            <br />
            to final cut.
          </h2>
          <p className="max-w-sm text-sm leading-6 text-muted">
            The direction comes before the assembly. Four steps, one output, and
            a review before anything goes public.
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
            One brief. One short, directed film. A considered first cut for the
            feed.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/create" className="btn-primary">
              Start a film
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            <Link href="/projects" className="btn-ghost">
              Browse projects
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
