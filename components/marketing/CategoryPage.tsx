import Link from "next/link";
import Header from "@/components/Header";
import SiteFooter from "@/components/SiteFooter";
import type { CategoryPageData } from "@/lib/marketing/categories";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Clapperboard,
  Layers,
  MessageCircleQuestion,
  Play,
  Quote,
} from "lucide-react";

const META = [
  { label: "15–60 sec", detail: "Runtime" },
  { label: "9:16", detail: "Vertical" },
  { label: "Narrated", detail: "Voice + captions" },
  { label: "Stock", detail: "Sourced footage" },
];

export default function CategoryPage({ page }: { page: CategoryPageData }) {
  const createHref = `/create?contentType=${encodeURIComponent(page.contentType)}`;

  return (
    <main className="min-h-screen overflow-x-hidden">
      <Header />

      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 grid-lines opacity-35" />
        <div className="pointer-events-none absolute -right-32 top-20 h-[30rem] w-[30rem] rounded-full bg-lime/20 blur-[120px]" />
        <div className="relative mx-auto max-w-[1500px] px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10 lg:pb-24 lg:pt-20">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
            <Link href="/" className="transition hover:text-ink">Home</Link>
            <span aria-hidden="true">/</span>
            <span className="text-ink">{page.navLabel}</span>
          </nav>

          <div className="mt-10 grid items-start gap-12 lg:grid-cols-[1.1fr_.8fr] lg:gap-20">
            <div>
              <p className="eyebrow">{page.eyebrow}</p>
              <h1 className="mt-5 font-display text-[clamp(3.3rem,7.2vw,7.4rem)] font-semibold leading-[0.84] tracking-[-0.07em]">
                {page.headline[0]}
                <br />
                <span className="text-flame">{page.headline[1]}</span>
              </h1>
              <p className="mt-7 max-w-2xl text-base leading-7 text-ink/70 sm:text-lg sm:leading-8">
                {page.intro}
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href={createHref} className="btn-primary">
                  Start this film
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
                <Link href="/#process" className="btn-ghost">
                  See how it works
                </Link>
              </div>
              <p className="mt-5 max-w-xl text-xs leading-5 text-muted">{page.disclosure}</p>
            </div>

            <div className="relative mx-auto w-full max-w-[430px]">
              <div className="rounded-[2rem] border border-ink/15 bg-ink p-2.5 shadow-[0_36px_100px_-45px_rgba(23,22,17,0.7)]">
                <div className="rounded-[1.5rem] border border-canvas/10 bg-[radial-gradient(circle_at_25%_10%,rgba(216,255,79,0.14),transparent_55%)] p-5 text-canvas">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-canvas/45">Story structure</span>
                    <Clapperboard className="h-4 w-4 text-lime" aria-hidden="true" />
                  </div>
                  <div className="mt-8 space-y-2">
                    {[
                      { label: "Hook", time: "0–3s", text: "A question worth stopping for" },
                      { label: "Direct", time: "3–18s", text: "One idea, one visual argument" },
                      { label: "Land", time: "18–30s", text: "A takeaway the viewer keeps" },
                    ].map((item, index) => (
                      <div key={item.label} className="flex gap-3 rounded-xl border border-canvas/10 bg-canvas/[0.04] p-3">
                        <span className="font-mono text-[9px] text-lime">0{index + 1}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold">{item.label}</span>
                            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-canvas/35">{item.time}</span>
                          </div>
                          <p className="mt-1 text-[11px] leading-4 text-canvas/50">{item.text}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-6 flex items-center gap-2 border-t border-canvas/10 pt-4">
                    <Play className="h-3.5 w-3.5 text-lime" aria-hidden="true" />
                    <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-canvas/40">
                      Illustrative structure, not a rendered film
                    </span>
                  </div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {META.map((item) => (
                  <div key={item.detail} className="rounded-xl border border-ink/10 bg-paper px-3 py-2">
                    <p className="font-display text-sm font-semibold tracking-[-0.03em]">{item.label}</p>
                    <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-muted">{item.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-ink/10 bg-paper">
        <div className="mx-auto max-w-[1500px] px-4 py-16 sm:px-6 sm:py-24 lg:px-10">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <p className="eyebrow">Example briefs</p>
              <h2 className="mt-4 max-w-2xl font-display text-[clamp(2.4rem,4.5vw,4.6rem)] font-semibold leading-[0.92] tracking-[-0.055em]">
                Start with a real question.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-muted md:pb-1">
              These are briefs, not rendered samples. Each one is structured to
              teach, show or move — not simply fill time.
            </p>
          </div>

          <div className="mt-10 grid gap-3 md:grid-cols-3">
            {page.examples.map((example, index) => (
              <article key={example.title} className="rounded-[1.75rem] border border-ink/10 bg-canvas p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-flame">0{index + 1}</span>
                  <Quote className="h-4 w-4 text-muted/50" aria-hidden="true" />
                </div>
                <h3 className="mt-5 font-display text-2xl font-semibold tracking-[-0.04em]">{example.title}</h3>
                <p className="mt-3 text-sm leading-6 text-ink/70">{example.brief}</p>
                <p className="mt-5 border-t border-ink/10 pt-4 text-xs leading-5 text-muted">{example.outcome}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1500px] px-4 py-16 sm:px-6 sm:py-24 lg:px-10">
        <div className="grid gap-10 lg:grid-cols-[.75fr_1.25fr] lg:gap-20">
          <div>
            <p className="eyebrow">How Lumora directs it</p>
            <h2 className="mt-4 font-display text-[clamp(2.4rem,4.5vw,4.6rem)] font-semibold leading-[0.92] tracking-[-0.055em]">
              A point of view,
              <br />
              not a prompt dump.
            </h2>
            <p className="mt-5 max-w-sm text-sm leading-6 text-muted">
              Every film starts with a brief and a direction. The plan decides
              what each scene must do before any footage is selected.
            </p>
            <Link href={createHref} className="btn-primary mt-7">
              Direct your film
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="space-y-3">
            {page.sections.map((section, index) => (
              <article key={section.title} className="rounded-[1.5rem] border border-ink/10 bg-paper p-5 sm:p-6">
                <div className="flex items-start gap-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-[10px] text-lime">
                    0{index + 1}
                  </span>
                  <div>
                    <h3 className="font-display text-2xl font-semibold tracking-[-0.04em]">{section.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-muted">{section.body}</p>
                    <ul className="mt-4 flex flex-wrap gap-2">
                      {section.points.map((point) => (
                        <li key={point} className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 px-2.5 py-1 text-[11px] text-ink/65">
                          <Check className="h-3 w-3 text-flame" aria-hidden="true" />
                          {point}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-ink/10 bg-ink text-canvas">
        <div className="mx-auto max-w-[1500px] px-4 py-16 sm:px-6 sm:py-24 lg:px-10">
          <div className="grid gap-10 lg:grid-cols-[1fr_.8fr] lg:items-center">
            <div>
              <div className="flex items-center gap-2 text-lime">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <p className="font-mono text-[10px] uppercase tracking-[0.18em]">Who it is for</p>
              </div>
              <h2 className="mt-4 max-w-3xl font-display text-[clamp(2.4rem,4.7vw,4.8rem)] font-semibold leading-[0.92] tracking-[-0.055em]">
                For people with
                <br />
                something to explain.
              </h2>
              <p className="mt-5 max-w-2xl text-sm leading-7 text-canvas/60">{page.audience}</p>
            </div>
            <div className="rounded-[1.75rem] border border-canvas/15 bg-canvas/[0.04] p-5 sm:p-6">
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-canvas/40">What you bring</p>
              <ul className="mt-5 space-y-3">
                {[
                  "A topic, article, script or source URL",
                  "A point of view and an audience",
                  "A runtime between 15 and 60 seconds",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm leading-6 text-canvas/70">
                    <Layers className="mt-0.5 h-4 w-4 shrink-0 text-lime" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1500px] px-4 py-16 sm:px-6 sm:py-24 lg:px-10">
        <div className="grid gap-10 lg:grid-cols-[.65fr_1.35fr] lg:gap-20">
          <div>
            <div className="flex items-center gap-2">
              <MessageCircleQuestion className="h-4 w-4 text-flame" aria-hidden="true" />
              <p className="eyebrow">Questions</p>
            </div>
            <h2 className="mt-4 font-display text-[clamp(2.4rem,4.5vw,4.6rem)] font-semibold leading-[0.92] tracking-[-0.055em]">
              Clear answers.
            </h2>
          </div>
          <div className="divide-y divide-ink/10 border-y border-ink/10">
            {page.faqs.map((faq) => (
              <details key={faq.question} className="group py-5">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 font-display text-xl font-semibold tracking-[-0.03em]">
                  {faq.question}
                  <span className="mt-1 text-flame transition group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1500px] px-4 pb-16 sm:px-6 sm:pb-24 lg:px-10">
        <div className="rounded-[2rem] border border-ink/15 bg-lime p-6 sm:p-9">
          <div className="grid gap-7 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink/55">Next step</p>
              <h2 className="mt-3 max-w-3xl font-display text-[clamp(2.2rem,4.4vw,4.4rem)] font-semibold leading-[0.9] tracking-[-0.06em]">
                Turn the idea into a first cut.
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-6 text-ink/65">
                Bring a topic, a source or a script. Lumora will direct the
                structure and assemble the film.
              </p>
            </div>
            <Link href={createHref} className="btn-primary shrink-0">
              Make this film
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {page.related.map((item) => (
            <Link key={item.href} href={item.href} className="group rounded-2xl border border-ink/10 bg-paper p-5 transition hover:border-ink/30">
              <div className="flex items-center justify-between gap-4">
                <span className="font-display text-lg font-semibold tracking-[-0.03em]">{item.label}</span>
                <ArrowUpRight className="h-4 w-4 text-muted transition group-hover:text-flame" aria-hidden="true" />
              </div>
              <p className="mt-1 text-xs leading-5 text-muted">{item.description}</p>
            </Link>
          ))}
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
