"use client";

import { useEffect, useState, Suspense } from "react";
import { useParams, useRouter } from "next/navigation";
import Header from "@/components/Header";
import VideoPlayer from "@/components/VideoPlayer";
import { Project } from "@/types";
import { VIDEO_CATEGORY_LABELS, resolveStoredCategory } from "@/lib/ai/creative-planner";
import { getProject, getProjectVideoUrl, saveProject } from "@/lib/projects/storage";
import { ArrowLeft, RefreshCw } from "lucide-react";

function ProjectDetailContent() {
  const params = useParams();
  const router = useRouter();
  const [project, setProject] = useState<Project | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | undefined>(undefined);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const id = typeof params.id === "string" ? params.id : Array.isArray(params.id) ? params.id[0] : undefined;
    if (!id) return;

    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`/api/projects/${id}`);
        if (!res.ok) throw new Error("Project not found");
        const project = await res.json();
        saveProject(project);
        if (cancelled) return;
        setProject(project);
        if (project?.videoPath || project?.videoUrl) {
          setVideoUrl(`/api/video/${id}`);
        }
      } catch {
        // Fallback to localStorage if server unavailable
        const p = getProject(id);
        if (!cancelled) {
          setProject(p || null);
          if (p?.videoPath || p?.videoUrl) setVideoUrl(`/api/video/${id}`);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [params.id]);

  if (!mounted) return null;

  if (!project) {
    return (
      <main className="min-h-screen bg-black">
        <Header />
        <div className="mx-auto max-w-2xl px-4 py-20 text-center">
          <p className="text-xl text-gray-400">Project not found</p>
          <button
            onClick={() => router.push("/projects")}
            className="mt-6 rounded-xl bg-white/10 px-6 py-3 text-white hover:bg-white/20"
          >
            Back to Projects
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen overflow-x-hidden bg-black">
      <Header />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
        <button
          onClick={() => router.push("/projects")}
          className="mb-5 flex items-center gap-2 text-sm text-gray-400 hover:text-white sm:mb-6"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          Back to Projects
        </button>
        <div className="grid gap-8 sm:gap-10 lg:grid-cols-2 lg:gap-12">
          <div className="min-w-0">
            <h1 className="mb-2 break-words text-2xl font-bold leading-tight text-white sm:text-3xl">{project.title}</h1>
            <p className="mb-6 text-sm text-gray-400 sm:mb-8">
              Created {new Date(project.createdAt).toLocaleDateString()}
            </p>
            {videoUrl ? (
              <VideoPlayer
                videoUrl={videoUrl}
                title={project.title}
                onRevise={() =>
                  router.push(
                    `/create?url=${encodeURIComponent(project.inputUrl || "")}&idea=${encodeURIComponent(project.inputText || "")}`
                  )
                }
              />
            ) : (
              <div className="flex aspect-[9/16] items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/5 px-4 sm:rounded-3xl">
                <div className="max-w-xs text-center">
                  {project.status === "error" ? (
                    <>
                      <p className="font-medium text-red-400">Generation Failed</p>
                      <p className="mt-2 break-words text-sm text-gray-500">{project.error}</p>
                    </>
                  ) : (
                    <p className="text-gray-500">Video is being generated...</p>
                  )}
                </div>
              </div>
            )}
          </div>
          <div className="min-w-0 space-y-5 sm:space-y-6">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-6">
              <h3 className="mb-4 text-lg font-semibold text-white">Creative Plan</h3>
              <div className="space-y-3 text-sm">
                <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                  <span className="shrink-0 text-gray-500">Video type:</span>
                  <span className="break-words text-gray-300">{VIDEO_CATEGORY_LABELS[resolveStoredCategory(project.plan)]}</span>
                </div>
                <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                  <span className="shrink-0 text-gray-500">Objective:</span>
                  <span className="break-words text-gray-300">{project.plan.objective}</span>
                </div>
                <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                  <span className="shrink-0 text-gray-500">Audience:</span>
                  <span className="break-words text-gray-300">{project.plan.audience}</span>
                </div>
                <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                  <span className="shrink-0 text-gray-500">Tone:</span>
                  <span className="break-words text-gray-300">{project.plan.tone}</span>
                </div>
                <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                  <span className="shrink-0 text-gray-500">Duration:</span>
                  <span className="break-words text-gray-300">{project.plan.duration}s</span>
                </div>
                <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                  <span className="shrink-0 text-gray-500">Narration:</span>
                  <span className="break-words text-gray-300">{project.plan.voiceEngine === "gemini" ? "Gemini TTS (optional cloud)" : "Piper (local)"}</span>
                </div>
                {project.plan.voicePerformance && (
                  <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                    <span className="shrink-0 text-gray-500">Voice performance:</span>
                    <span className="break-words text-gray-300">
                      {project.plan.voicePerformance.deliveryStyle}; {project.plan.voicePerformance.pace} pace; {project.plan.voicePerformance.warmth} warmth
                    </span>
                  </div>
                )}
                {project.plan.cta?.text && (
                  <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                    <span className="shrink-0 text-gray-500">Call to action:</span>
                    <span className="break-words text-gray-300">{project.plan.cta.text}</span>
                  </div>
                )}
              </div>
              {project.plan.planningSource === "fallback" && (
                <p className="mt-4 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-300">
                  This plan used Lumora&apos;s local fallback because Gemini was unavailable. Review it before publishing.
                </p>
              )}
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-6">
              <h3 className="mb-3 text-base font-semibold text-white sm:mb-4 sm:text-lg">Script</h3>
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-300">
                {project.plan.script}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-6">
              <h3 className="mb-3 text-base font-semibold text-white sm:mb-4 sm:text-lg">
                Scenes ({project.plan.scenes.length})
              </h3>
              <div className="space-y-3 sm:space-y-4">
                {project.plan.scenes.map((scene) => (
                  <div
                    key={scene.id}
                    className="min-w-0 rounded-xl border border-white/10 bg-black/30 p-3 sm:p-4"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="break-all text-sm font-medium text-gray-300">
                        {scene.id}
                      </span>
                      <span className="text-xs text-gray-500">{scene.duration}s</span>
                    </div>
                    <p className="mb-2 break-words text-sm text-gray-300">{scene.narration}</p>
                    <p className="break-words text-xs italic text-gray-500">
                      Visual: {scene.visualDescription}
                    </p>
                    {scene.onScreenText && (
                      <p className="mt-2 break-words text-xs text-gray-500">
                        Text: &ldquo;{scene.onScreenText}&rdquo;
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-6">
              <h3 className="mb-2 text-base font-semibold text-white sm:text-lg">Revise</h3>
              <p className="mb-3 text-sm text-gray-400">
                What would you like to change?
              </p>
              <button
                onClick={() =>
                  router.push(
                    `/create?url=${encodeURIComponent(project.inputUrl || "")}&idea=${encodeURIComponent(project.inputText || "")}`
                  )
                }
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-black transition-all hover:bg-gray-100 sm:w-auto"
              >
                <RefreshCw className="h-4 w-4" />
                Create new version
              </button>
            </div>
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
        <main className="min-h-screen bg-black">
          <Header />
          <div className="mx-auto max-w-2xl px-4 py-20 text-center">
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full border border-gray-700 border-t-transparent animate-spin" />
            <p className="text-gray-400">Loading project...</p>
          </div>
        </main>
      }
    >
      <ProjectDetailContent />
    </Suspense>
  );
}
