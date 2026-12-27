"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import ProjectCard from "@/components/ProjectCard";
import type { Project } from "@/types";
import { getProjects } from "@/lib/projects/storage";
import { ArrowUpRight, Clapperboard, Clock3, Plus } from "lucide-react";

type Filter = "all" | "ready" | "active";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const local = getProjects();
        const res = await fetch("/api/projects");
        const data = res.ok ? await res.json() : { projects: [] };
        const serverProjects: Project[] = data.projects || [];

        const merged = new Map<string, Project>();
        for (const project of local) merged.set(project.id, project);
        for (const project of serverProjects) merged.set(project.id, project);

        if (!cancelled) {
          setProjects(
            Array.from(merged.values()).sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            )
          );
        }
      } catch (error) {
        console.error("[projects] failed to load:", error);
        if (!cancelled) setProjects(getProjects());
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const ready = projects.filter((project) => project.status === "completed" || project.videoUrl);
  const active = projects.filter((project) =>
    ["planning", "generating", "rendering"].includes(project.status)
  );
  const totalSeconds = projects.reduce((sum, project) => sum + (project.plan.duration || 0), 0);
  const filtered =
    filter === "ready" ? ready : filter === "active" ? active : projects;

  return (
    <main className="min-h-screen">
      <Header />

      <section className="mx-auto max-w-[1500px] px-4 pb-24 pt-12 sm:px-6 sm:pt-16 lg:px-10">
        <div className="flex flex-col justify-between gap-7 sm:flex-row sm:items-end">
          <div>
            <div className="mb-5 flex items-center gap-3">
              <span className="h-px w-8 bg-flame" />
              <span className="eyebrow">Your library</span>
            </div>
            <h1 className="font-display text-[clamp(3.4rem,7vw,7rem)] font-semibold leading-[0.84] tracking-[-0.07em]">
              Projects<span className="text-flame">.</span>
            </h1>
          </div>
          <Link href="/create" className="btn-primary self-start sm:self-auto">
            <Plus className="h-4 w-4" />
            New film
          </Link>
        </div>

        <div className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-[1.5rem] border border-ink/15 bg-ink/15 sm:grid-cols-4">
          {[
            { icon: Clapperboard, value: projects.length, label: "Total films" },
            { icon: ArrowUpRight, value: ready.length, label: "Ready to post" },
            { icon: Clock3, value: active.length, label: "In progress" },
            { icon: Clock3, value: `${totalSeconds}s`, label: "Runtime" },
          ].map((stat, index) => (
            <div key={stat.label} className="bg-paper px-5 py-5 sm:px-6">
              <div className="flex items-center justify-between">
                <stat.icon className="h-4 w-4 text-muted" />
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
                  0{index + 1}
                </span>
              </div>
              <p className="mt-5 font-display text-3xl font-semibold tracking-[-0.05em]">
                {stat.value}
              </p>
              <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
                {stat.label}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-b border-ink/15 pb-4">
          <div className="flex flex-wrap gap-2">
            {[
              ["all", "All"],
              ["ready", "Ready"],
              ["active", "In progress"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value as Filter)}
                className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                  filter === value
                    ? "bg-ink text-canvas"
                    : "border border-ink/15 bg-transparent text-ink/65 hover:border-ink hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
            {filtered.length} {filtered.length === 1 ? "project" : "projects"}
          </span>
        </div>

        {loading ? (
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div key={item} className="animate-pulse overflow-hidden rounded-[1.75rem] border border-ink/10 bg-paper">
                <div className="aspect-[4/3] bg-ink/10" />
                <div className="space-y-3 p-5">
                  <div className="h-5 w-2/3 rounded-full bg-ink/10" />
                  <div className="h-3 w-full rounded-full bg-ink/10" />
                  <div className="h-3 w-4/5 rounded-full bg-ink/10" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-12 overflow-hidden rounded-[2rem] border border-dashed border-ink/20 bg-paper/60">
            <div className="grid-lines flex min-h-[340px] flex-col items-center justify-center px-6 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-lime">
                <Clapperboard className="h-7 w-7" />
              </div>
              <h2 className="mt-6 font-display text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">
                {filter === "all" ? "No films yet." : `No ${filter} films.`}
              </h2>
              <p className="mt-3 max-w-sm text-sm leading-6 text-muted">
                Give Lumora a link or a sentence and your first vertical film
                will land here.
              </p>
              <Link href="/create" className="btn-primary mt-7">
                Start a film
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
