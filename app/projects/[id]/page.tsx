"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Header from "@/components/Header";
import VideoPlayer from "@/components/VideoPlayer";
import type { Project } from "@/types";
import { VIDEO_CATEGORY_LABELS, resolveStoredCategory } from "@/lib/ai/creative-planner";
import { getProject, saveProject } from "@/lib/projects/storage";
import { buildCreateHref } from "@/lib/projects/revise";
import { PLATFORMS } from "@/components/create/options";
import {
  AlertCircle,
  ArrowLeft,
  FileText,
  Film,
  ListVideo,
  Loader2,
  RefreshCw,
  Sparkles,
} from "lucide-react";

type Tab = "overview" | "script" | "scenes";

const STATUS_STYLES: Record<Project["status"], string> = {
  planning: "bg-canvas text-muted",
  generating: "bg-lime text-ink",
  rendering: "bg-sky text-ink",
  completed: "bg-ink text-lime",
  error: "bg-flame text-white",
  expired: "bg-canvas text-muted",
};

const STATUS_LABELS: Record<Project["status"], string> = {
  planning: "Planning",
  generating: "Generating",
  rendering: "Rendering",
  completed: "Ready",
  error: "Needs attention",
  expired: "Expired",
};

const ACTIVE_STATUSES: Project["status"][] = ["planning", "generating", "rendering"];

function ProjectDetailContent() {
  const params = useParams();
  const router = useRouter();
  const [project, setProject] = useState<Project | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | undefined>(undefined);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("overview");
  const projectId =
    typeof params.id === "string" ? params.id : Array.isArray(params.id) ? params.id[0] : undefined;

  useEffect(() => {
    setMounted(true);
    if (!projectId) {
      setLoading(false);
      return;
    }
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`/api/projects/${projectId}`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok) throw new Error("Project not found");
        const nextProject = await res.json();
        saveProject(nextProject);
        if (cancelled) return;
        setProject(nextProject);
        if (nextProject?.videoPath || nextProject?.videoUrl) setVideoUrl(`/api/video/${projectId}`);
      } catch {
        const local = getProject(projectId);
        if (!cancelled) {
          setProject(local || null);
          if (local?.videoPath || local?.videoUrl) setVideoUrl(`/api/video/${projectId}`);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [projectId]);

  useEffect(() => {
    if (!project || !projectId || !ACTIVE_STATUSES.includes(project.status)) return;
    const timer = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/projects/${projectId}`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok) return;
        const nextProject = await res.json();
        saveProject(nextProject);
        setProject(nextProject);
        if (nextProject?.videoPath || nextProject?.videoUrl) setVideoUrl(`/api/video/${projectId}`);
      } catch {
        // Keep the last known project visible while the next poll retries.
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [project?.status, projectId]);

  if (!mounted) return null;

  if (loading) {
    return (
      <main className="min-h-screen">
        <Header />
        <div className="mx-auto max-w-[1500px] px-4 py-16 sm:px-6 lg:px-10">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading project
          </div>
          <div className="mt-8 grid gap-8 lg:grid-cols-[420px_1fr]">
            <div className="h-[620px] animate-pulse rounded-[2.4rem] bg-ink/10" />
            <div className="space-y-4">
              <div className="h-4 w-40 animate-pulse rounded-full bg-ink/10" />
              <div className="h-20 w-3/4 animate-pulse rounded-3xl bg-ink/10" />
              <div className="h-32 w-full animate-pulse rounded-3xl bg-ink/10" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (!project) {
    return (
      <main className="min-h-screen">
        <Header />
        <div className="mx-auto flex max-w-[700px] flex-col items-center px-4 py-24 text-center sm:py-36">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-flame/10 text-flame">
            <AlertCircle className="h-6 w-6" />
          </div>
          <p className="eyebrow mt-6">Not found</p>
          <h1 className="mt-3 font-display text-4xl font-semibold tracking-[-0.05em]">
            This project has left the studio.
          </h1>
          <p className="mt-3 max-w-sm text-sm leading-6 text-muted">
            It may belong to another session, or it may no longer be available on
            this server.
          </p>
          <button onClick={() => router.push("/projects")} className="btn-primary mt-8">
            Back to projects
          </button>
        </div>
      </main>
    );
  }

  const category = resolveStoredCategory(project.plan);
  const revise = () => router.push(buildCreateHref(project));

  return (
    <main className="min-h-screen overflow-x-hidden">
      <Header />
      <div className="mx-auto max-w-[1500px] px-4 pb-24 pt-8 sm:px-6 sm:pt-10 lg:px-10 lg:pt-12">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-ink/15 pb-5">
          <button
            onClick={() => router.push("/projects")}
            className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted transition hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" />
            All projects
          </button>
          <div className="flex items-center gap-2">
            <span className={`rounded-full px-3 py-1 font-mono text-[9px] uppercase tracking-[0.14em] ${STATUS_STYLES[project.status]}`}>
              {STATUS_LABELS[project.status]}
            </span>
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
              {new Date(project.createdAt).toLocaleDateString()}
            </span>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-12 xl:gap-16">
          <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
            {videoUrl ? (
              <VideoPlayer videoUrl={videoUrl} title={project.title} onRevise={revise} />
            ) : (
              <div className="rounded-[2.4rem] border border-ink/20 bg-ink p-2.5">
                <div className="flex aspect-[9/16] flex-col items-center justify-center rounded-[1.9rem] border border-canvas/10 bg-[radial-gradient(circle_at_50%_30%,rgba(216,255,79,0.12),transparent_60%)] px-6 text-center">
                  {project.status === "error" ? (
                    <>
                      <p className="font-display text-2xl font-semibold text-flame">Generation failed</p>
                      <p className="mt-3 max-w-xs text-sm leading-6 text-canvas/50">{project.error}</p>
                      <button onClick={revise} className="btn-lime mt-6">
                        Try again
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="flex h-16 w-16 items-center justify-center rounded-full border border-lime/30 bg-lime/10 text-lime">
                        <Film className="h-6 w-6 animate-pulse" />
                      </span>
                      <p className="mt-6 font-display text-2xl font-semibold text-canvas">
                        Still in the studio.
                      </p>
                      <p className="mt-2 text-sm text-canvas/45">The final cut will appear here.</p>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="min-w-0">
            <p className="eyebrow">{VIDEO_CATEGORY_LABELS[category]} / {project.plan.aspectRatio}</p>
            <h1 className="mt-3 max-w-4xl break-words font-display text-[clamp(2.8rem,5.5vw,5.5rem)] font-semibold leading-[0.88] tracking-[-0.065em]">
              {project.title}
            </h1>
            <p className="mt-5 max-w-2xl text-sm leading-6 text-muted">{project.plan.concept}</p>

            <div className="mt-7 flex flex-wrap gap-2">
              {[
                `${project.plan.duration}s`,
                `${project.plan.scenes.length} scenes`,
                project.plan.voiceEngine === "gemini" ? "Gemini voice" : "Piper voice",
                project.plan.musicMood,
                project.plan.platform
                  ? PLATFORMS.find((item) => item.value === project.plan.platform)?.label || project.plan.platform
                  : null,
              ].filter((item): item is string => Boolean(item)).map((item) => (
                <span key={item} className="rounded-full border border-ink/15 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                  {item}
                </span>
              ))}
            </div>

            <div className="mt-9 flex flex-wrap gap-1 border-b border-ink/15 pb-0">
              {[
                { id: "overview" as Tab, label: "Overview", icon: Sparkles },
                { id: "script" as Tab, label: "Script", icon: FileText },
                { id: "scenes" as Tab, label: `Scenes (${project.plan.scenes.length})`, icon: ListVideo },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`relative flex items-center gap-2 px-4 py-3 text-xs font-semibold transition ${
                    tab === item.id ? "text-ink" : "text-muted hover:text-ink"
                  }`}
                >
                  <item.icon className="h-3.5 w-3.5" />
                  {item.label}
                  {tab === item.id && <span className="absolute inset-x-3 -bottom-px h-0.5 bg-flame" />}
                </button>
              ))}
            </div>

            {tab === "overview" && (
              <div className="mt-6">
                {project.plan.planningSource === "fallback" && (
                  <p className="mb-4 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 text-xs leading-5 text-amber-700">
                    This plan used Lumora&apos;s local fallback because Gemini was unavailable. Review it before publishing.
                  </p>
                )}

                {(project.inputUrl || project.inputText) && (
                  <div className="mb-4 rounded-2xl border border-ink/10 bg-canvas p-4">
                    <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">Source material</p>
                    {project.inputUrl && (
                      <a
                        href={project.inputUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 block break-all text-sm text-ink underline decoration-ink/20 underline-offset-4 transition hover:text-flame"
                      >
                        {project.inputUrl}
                      </a>
                    )}
                    {project.inputText && (
                      <p className="mt-2 line-clamp-4 text-sm leading-6 text-ink/70">{project.inputText}</p>
                    )}
                    <p className="mt-3 border-t border-ink/10 pt-3 text-[11px] leading-5 text-muted">
                      Lumora selects stock footage and does not independently
                      verify every claim. Check the source and narration before
                      publishing.
                    </p>
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    ["Objective", project.plan.objective],
                    ["Audience", project.plan.audience],
                    ["Tone", project.plan.tone],
                    ["Visual style", project.plan.visualStyle],
                    ["Voice", project.plan.voicePerformance ? `${project.plan.voicePerformance.deliveryStyle}; ${project.plan.voicePerformance.pace} pace` : project.plan.voiceoverDirection],
                    ["Music", project.plan.musicMood],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-2xl border border-ink/10 bg-paper p-4">
                      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">{label}</p>
                      <p className="mt-2 break-words text-sm leading-6 text-ink/75">{value}</p>
                    </div>
                  ))}
                </div>

                {project.plan.cta?.text && (
                  <div className="mt-3 rounded-2xl border border-ink/10 bg-lime p-4">
                    <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink/55">Call to action</p>
                    <p className="mt-2 font-display text-2xl font-semibold tracking-[-0.04em]">{project.plan.cta.text}</p>
                    {project.plan.cta.url && <p className="mt-1 break-all text-xs text-ink/55">{project.plan.cta.url}</p>}
                  </div>
                )}

                <div className="mt-6 rounded-[1.5rem] border border-ink/15 bg-ink p-5 text-canvas sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-canvas/45">Want a different cut?</p>
                      <p className="mt-2 font-display text-2xl font-semibold tracking-[-0.04em]">Start from this brief.</p>
                    </div>
                    <button onClick={revise} className="btn-lime">
                      <RefreshCw className="h-4 w-4" />
                      Create new version
                    </button>
                  </div>
                </div>
              </div>
            )}

            {tab === "script" && (
              <div className="mt-6 rounded-[1.75rem] border border-ink/15 bg-paper p-5 sm:p-8">
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">Narration script</p>
                <p className="mt-5 whitespace-pre-wrap break-words font-display text-xl leading-8 tracking-[-0.02em] text-ink/85 sm:text-2xl sm:leading-9">
                  {project.plan.script}
                </p>
              </div>
            )}

            {tab === "scenes" && (
              <div className="mt-6">
                <div className="rounded-[1.5rem] border border-ink/10 bg-paper p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">Scene plan</p>
                      <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
                        The plan is structured for scene-level editing. Each scene
                        carries its own narration, visual direction and timing.
                      </p>
                    </div>
                    <span className="rounded-full border border-ink/15 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                      Read-only for now
                    </span>
                  </div>
                  <div className="mt-5 flex h-2 overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
                    {project.plan.scenes.map((scene, index) => (
                      <span
                        key={scene.id}
                        className={index % 2 === 0 ? "bg-flame" : "bg-ink/40"}
                        style={{ width: `${(scene.duration / Math.max(project.plan.duration, 1)) * 100}%` }}
                      />
                    ))}
                  </div>
                </div>

                <ol className="mt-3 space-y-3">
                  {project.plan.scenes.map((scene, index) => (
                    <li
                      key={scene.id}
                      data-scene-id={scene.id}
                      data-scene-duration={scene.duration}
                      data-scene-purpose={scene.purpose}
                      data-shot-type={scene.shotType}
                      className="rounded-[1.5rem] border border-ink/10 bg-paper p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-flame">
                          Scene {String(index + 1).padStart(2, "0")}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full border border-ink/15 px-2.5 py-1 font-mono text-[9px] text-muted">
                            {scene.purpose.replaceAll("-", " ")}
                          </span>
                          <span className="rounded-full border border-ink/15 px-2.5 py-1 font-mono text-[9px] text-muted">
                            {scene.shotType}
                          </span>
                          <span className="rounded-full border border-ink/15 px-2.5 py-1 font-mono text-[9px] text-muted">
                            {scene.duration}s
                          </span>
                        </div>
                      </div>
                      <p className="mt-3 break-words text-sm leading-6 text-ink/80">{scene.narration}</p>
                      <p className="mt-3 border-t border-ink/10 pt-3 text-xs italic leading-5 text-muted">
                        Visual: {scene.visualDescription}
                      </p>
                      {scene.onScreenText && (
                        <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                          On screen: &ldquo;{scene.onScreenText}&rdquo;
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export default function ProjectDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen">
          <Header />
          <div className="mx-auto max-w-[1500px] px-4 py-16 sm:px-6 lg:px-10">
            <div className="h-4 w-32 animate-pulse rounded-full bg-ink/10" />
            <div className="mt-8 grid gap-8 lg:grid-cols-[420px_1fr]">
              <div className="h-[620px] animate-pulse rounded-[2.4rem] bg-ink/10" />
              <div className="space-y-4">
                <div className="h-4 w-40 animate-pulse rounded-full bg-ink/10" />
                <div className="h-20 w-3/4 animate-pulse rounded-3xl bg-ink/10" />
                <div className="h-32 w-full animate-pulse rounded-3xl bg-ink/10" />
              </div>
            </div>
          </div>
        </main>
      }
    >
      <ProjectDetailContent />
    </Suspense>
  );
}
