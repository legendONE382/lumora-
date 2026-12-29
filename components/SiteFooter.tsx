import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const MAKE_LINKS = [
  { href: "/educational-videos", label: "Educational explainers" },
  { href: "/psychology-videos", label: "Psychology & behaviour" },
  { href: "/documentary-shorts", label: "Mini-documentaries" },
  { href: "/create?contentType=motivational", label: "Motivational films" },
];

const SITE_LINKS = [
  { href: "/#work", label: "Selected work" },
  { href: "/#process", label: "How it works" },
  { href: "/projects", label: "Projects" },
  { href: "/create", label: "Start a film" },
];

export default function SiteFooter() {
  return (
    <footer className="border-t border-ink/15 bg-paper">
      <div className="mx-auto max-w-[1500px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10">
        <div className="grid gap-10 md:grid-cols-[1.2fr_.8fr_.8fr]">
          <div>
            <Link href="/" className="inline-flex items-center gap-2 font-display text-2xl font-semibold tracking-[-0.05em]">
              lumora<span className="text-flame">.</span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-6 text-muted">
              Your AI director for short-form explainers. Turn real-world ideas
              into short, directed videos.
            </p>
            <Link href="/create" className="btn-primary mt-6">
              Start a film
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <div>
            <p className="eyebrow">What we make</p>
            <ul className="mt-4 space-y-3">
              {MAKE_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-ink/70 transition hover:text-flame">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="eyebrow">Studio</p>
            <ul className="mt-4 space-y-3">
              {SITE_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-ink/70 transition hover:text-flame">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 grid gap-5 border-t border-ink/10 pt-6 text-xs leading-5 text-muted md:grid-cols-[1fr_auto] md:items-start">
          <p className="max-w-4xl">
            Lumora selects stock footage and uses synthetic narration. It does not
            film original events, independently verify every factual claim, or
            publish directly to social platforms. Review each film before sharing.
          </p>
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] md:text-right">
            © {new Date().getFullYear()} Lumora
          </span>
        </div>
      </div>
    </footer>
  );
}
