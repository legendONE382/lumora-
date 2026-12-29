"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";

const NAV_LINKS = [
  { href: "/educational-videos", label: "Explainers" },
  { href: "/documentary-shorts", label: "Documentaries" },
  { href: "/psychology-videos", label: "Psychology" },
  { href: "/#process", label: "Process" },
  { href: "/projects", label: "Projects" },
];

export default function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-ink/10 bg-canvas/85 backdrop-blur-xl">
      <div className="mx-auto flex h-[74px] max-w-[1500px] items-center justify-between px-4 sm:px-6 lg:px-10">
        <Link href="/" className="group flex items-center gap-3" onClick={() => setOpen(false)}>
          <span className="relative flex h-10 w-10 items-center justify-center rounded-[0.9rem] bg-ink text-canvas transition-transform duration-300 group-hover:-rotate-6">
            <span className="font-display text-xl font-semibold leading-none">L</span>
            <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-lime ring-2 ring-canvas" />
          </span>
          <span className="font-display text-[1.65rem] font-semibold tracking-[-0.06em]">
            lumora<span className="text-flame">.</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 rounded-full border border-ink/10 bg-paper/60 p-1 md:flex">
          {NAV_LINKS.map((link) => {
            const active =
              !link.href.startsWith("/#") &&
              (pathname === link.href || pathname.startsWith(`${link.href}/`));
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-full px-4 py-2 text-[13px] font-medium transition ${
                  active ? "bg-ink text-canvas" : "text-ink/70 hover:bg-white hover:text-ink"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link href="/create" className="btn-primary hidden !px-5 !py-2.5 sm:inline-flex">
            New film
            <ArrowUpRight className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-label="Toggle menu"
            aria-expanded={open}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-ink/15 bg-paper text-ink transition hover:bg-white md:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-ink/10 bg-canvas px-4 pb-5 pt-3 md:hidden">
          <nav className="flex flex-col">
            {NAV_LINKS.map((link, index) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between border-b border-ink/10 py-4"
              >
                <span className="font-display text-2xl tracking-[-0.04em]">{link.label}</span>
                <span className="font-mono text-[10px] text-muted">0{index + 1}</span>
              </Link>
            ))}
            <Link href="/create" onClick={() => setOpen(false)} className="btn-lime mt-5 w-full">
              Start a new film
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
