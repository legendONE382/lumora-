"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/Header";
import CreateBriefForm from "@/components/create/CreateBriefForm";
import CreateProgress from "@/components/create/CreateProgress";
import { AlertCircle, CheckCircle2, ChevronRight } from "lucide-react";

async function getProjectSafe(id: string): Promise<any> {
  const res = await fetch(`/api/projects/${id}`, { credentials: "include" });
  if (!res.ok) throw new Error("Project lost");
  return res.json();
}

function CreateContent() {
  const router = useRouter();
  const searchParams =
    typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const [progress, setProgress] = useState<{
    step: string;
    message: string;
    progress: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [projectTitle, setProjectTitle] = useState<string | null>(null);
  const startedRef = useRef(false);
  const projectIdRef = useRef<string | null>(null);

  const url = searchParams?.get("url") || "";
  const idea = searchParams?.get("idea") || "";
  const contentType = searchParams?.get("contentType") || "auto";
  const objective = searchParams?.get("objective") || "";
  const audience = searchParams?.get("audience") || "";
  const platform = searchParams?.get("platform") || "tiktok";
  const duration = parseInt(searchParams?.get("duration") || "30", 10) || 30;
  const tone = searchParams?.get("tone") || "clear, natural, appropriate to the subject";
  const cta = searchParams?.get("cta") || "";
  const ctaUrl = searchParams?.get("ctaUrl") || "";
  const startRequested = searchParams?.get("start") === "1";
  const voiceEngine = searchParams?.get("voiceEngine") === "gemini" ? "gemini" : "piper";
  const source = url || idea;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || (!url && !idea) || !startRequested || startedRef.current) return;
    startedRef.current = true;
    startPipeline();
  }, [mounted, url, idea, startRequested]);

  const updateStep = (stepId: string, message: string, progressValue: number) => {
    setProgress({ step: stepId, message, progress: progressValue });
  };

  const startPipeline = async () => {
    try {
      updateStep("extract", "Understanding your input...", 10);
      const extractRes = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ url, text: idea }),
      });
      if (!extractRes.ok) {
        const extractError = await extractRes.json().catch(() => ({}));
        throw new Error(extractError.error || `Failed to extract content (HTTP ${extractRes.status})`);
      }
      const { projectId } = await extractRes.json();
      projectIdRef.current = projectId;

      updateStep("plan", "Building the creative concept...", 25);
      const planRes = await fetch("/api/generate-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ url, text: idea, projectId, contentType, objective, audience, platform, duration, tone, cta, ctaUrl }),
      });
      if (!planRes.ok) {
        const planError = await planRes.json().catch(() => ({ error: `HTTP ${planRes.status}` }));
        throw new Error(planError.error || `Failed to generate plan (HTTP ${planRes.status})`);
      }
      const { plan } = await planRes.json();
      setProjectTitle(plan.title);

      const currentProject = await getProjectSafe(projectId);
      if (!currentProject) throw new Error("Project lost");
      currentProject.plan = plan;
      const updateRes = await fetch(`/api/projects/${projectId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(currentProject),
      });
      if (!updateRes.ok) throw new Error("Failed to save plan");

      updateStep("visuals", "Finding the right visuals...", 45);
      const visualsRes = await fetch("/api/generate-visual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ projectId, plan: currentProject.plan }),
      });
      if (!visualsRes.ok) {
        const visualError = await visualsRes.json().catch(() => ({}));
        throw new Error(visualError.error || `Failed to generate visuals (HTTP ${visualsRes.status})`);
      }
      const { scenes: visualScenes } = await visualsRes.json();
      const projectAfterVisuals = await getProjectSafe(projectId);
      if (!projectAfterVisuals) throw new Error("Project lost during visuals");
      projectAfterVisuals.plan.scenes = visualScenes;

      updateStep("audio", "Recording narration...", 65);
      const audioRes = await fetch("/api/generate-audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ projectId, plan: projectAfterVisuals.plan, engine: voiceEngine }),
      });
      if (!audioRes.ok) {
        const audioError = await audioRes.json().catch(() => ({}));
        throw new Error(audioError.error || `Failed to generate audio (HTTP ${audioRes.status})`);
      }
      const { failedScenes } = await audioRes.json();
      if (failedScenes && failedScenes.length) {
        console.warn("[create] narration failed for scenes", failedScenes);
      }

      updateStep("render", "Rendering your video...", 85);
      const renderRes = await fetch("/api/render-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ projectId }),
      });
      if (!renderRes.ok) {
        const errorData = await renderRes.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to render video");
      }

      let renderDone = false;
      let renderError: string | null = null;
      const renderDeadline = Date.now() + 10 * 60 * 1000;
      while (!renderDone) {
        if (Date.now() > renderDeadline) {
          renderError = "Rendering timed out after 10 minutes. Please try again.";
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 3000));
        const statusRes = await fetch(`/api/render-status/${projectId}`, { credentials: "include" });
        if (!statusRes.ok) {
          renderError = "Failed to check render status";
          break;
        }
        const statusData = await statusRes.json();
        if (statusData.status === "completed") {
          renderDone = true;
        } else if (statusData.status === "error") {
          renderError = statusData.error || "Rendering failed";
          break;
        }
      }
      if (renderError) throw new Error(renderError);

      updateStep("done", "Video ready!", 100);
      setTimeout(() => router.push(`/projects/${projectId}`), 1400);
    } catch (err) {
      console.error("[create] pipeline error:", err);
      setError(err instanceof Error ? err.message : "An unknown error occurred");
    }
  };

  if (!mounted) return null;
  if ((!url && !idea) || !startRequested) return <CreateBriefForm />;

  if (error) {
    return (
      <div className="min-h-screen">
        <Header />
        <div className="mx-auto flex max-w-[700px] flex-col items-center px-4 py-24 text-center sm:py-36">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-flame/10 text-flame">
            <AlertCircle className="h-7 w-7" />
          </div>
          <p className="eyebrow mt-7">Render stopped</p>
          <h1 className="mt-3 font-display text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">
            Something went wrong.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-muted">{error}</p>
          <div className="mt-8 flex gap-3">
            <button onClick={() => router.push("/")} className="btn-ghost">Go home</button>
            {projectIdRef.current && (
              <button onClick={() => router.push(`/projects/${projectIdRef.current}`)} className="btn-primary">
                View project
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (progress?.step === "done") {
    return (
      <div className="min-h-screen">
        <Header />
        <div className="mx-auto flex max-w-[700px] flex-col items-center px-4 py-24 text-center sm:py-36">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-lime">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <p className="eyebrow mt-7">Final cut / ready</p>
          <h1 className="mt-3 font-display text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">
            Your film is ready.
          </h1>
          <p className="mt-4 text-sm text-muted">Opening the project…</p>
        </div>
      </div>
    );
  }

  return (
    <CreateProgress
      progress={progress}
      projectTitle={projectTitle}
      source={source}
      contentType={contentType}
      duration={duration}
      voiceEngine={voiceEngine}
      platform={platform}
    />
  );
}

export default function CreatePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen">
          <Header />
          <div className="mx-auto max-w-[1500px] px-4 py-16 sm:px-6 lg:px-10">
            <div className="h-4 w-28 animate-pulse rounded-full bg-ink/10" />
            <div className="mt-6 h-20 w-2/3 animate-pulse rounded-3xl bg-ink/10" />
            <div className="mt-12 grid gap-4 lg:grid-cols-[1fr_360px]">
              <div className="h-[420px] animate-pulse rounded-[1.75rem] bg-ink/10" />
              <div className="h-[320px] animate-pulse rounded-[1.75rem] bg-ink/10" />
            </div>
          </div>
        </div>
      }
    >
      <CreateContent />
    </Suspense>
  );
}
