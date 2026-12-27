"use client";

import { useEffect, useRef, useState, Suspense } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/Header";
import { Loader2, CheckCircle2, AlertCircle, RefreshCw } from "lucide-react";

const VIDEO_TYPES = [
  { value: "auto", label: "Automatic detection (recommended)" },
  { value: "advertisement", label: "Advertisement / product promotion" },
  { value: "educational", label: "Educational / instructional" },
  { value: "motivational", label: "Motivational / inspirational" },
  { value: "psychological", label: "Psychological / self-improvement" },
  { value: "storytelling", label: "Storytelling / narrative" },
  { value: "documentary", label: "Documentary / factual" },
  { value: "explainer", label: "Explainer / concept breakdown" },
  { value: "announcement", label: "Announcement / social update" },
];

const VOICE_ENGINES = [
  { value: "piper", label: "Piper (free, local, default)" },
  { value: "gemini", label: "Gemini TTS (most natural, optional cloud, may incur API charges)" },
];

const PLATFORMS = [
  { value: "tiktok", label: "TikTok" },
  { value: "instagram", label: "Instagram Reels" },
  { value: "youtube", label: "YouTube Shorts" },
  { value: "generic", label: "Generic vertical" },
];

const STEPS = [
  { id: "extract", label: "Understanding your input", description: "Reading the source material" },
  { id: "plan", label: "Building the creative concept", description: "Structuring the video idea" },
  { id: "visuals", label: "Finding the right visuals", description: "Searching Pexels media" },
  { id: "audio", label: "Recording narration", description: "Synthesizing voice audio" },
  { id: "render", label: "Rendering your video", description: "Assembling scenes and audio" },
  { id: "done", label: "Video ready", description: "Preparing your project" },
];

function CreateForm() {
  const router = useRouter();
  const [form, setForm] = useState(() => {
    const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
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

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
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
    <div className="min-h-screen bg-black">
      <Header />
      <div className="mx-auto max-w-2xl px-4 py-12 sm:py-24">
        <h1 className="mb-6 text-3xl font-bold text-white">Create a video</h1>
        <p className="mb-8 text-gray-400">Paste a source URL or describe the video you want to make. Lumora chooses the right structure, visuals, narration and pacing for the subject.</p>
        {error && (
          <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">{error}</div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-300">Source URL or idea</label>
            <input
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-white/20"
              placeholder="https://example.com, an article, or a video idea"
              value={form.url || form.idea}
              onChange={(e) => {
                const value = e.target.value;
                setForm({ ...form, url: value.startsWith("http") ? value : "", idea: value.startsWith("http") ? "" : value });
              }}
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-300">Video type</label>
            <select
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-white/20"
              value={form.contentType}
              onChange={(e) => setForm({ ...form, contentType: e.target.value })}
            >
              {VIDEO_TYPES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-gray-500">
              Automatic detection is the default. Lumora will not assume your idea is an advertisement.
            </p>
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-300">Narration engine</label>
            <select
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-white/20"
              value={form.voiceEngine}
              onChange={(e) => setForm({ ...form, voiceEngine: e.target.value })}
            >
              {VOICE_ENGINES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-gray-500">
              Piper is the zero-cost local engine and is selected by default. If it sounds too synthetic, choose Gemini TTS explicitly; Lumora never switches engines silently.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-300">Goal (optional)</label>
              <input
                className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-white/20"
                placeholder="e.g. teach, inspire, inform"
                value={form.objective}
                onChange={(e) => setForm({ ...form, objective: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-300">Platform</label>
              <select
                className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-white/20"
                value={form.platform}
                onChange={(e) => setForm({ ...form, platform: e.target.value })}
              >
                {PLATFORMS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-300">Target audience</label>
              <input
                className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-white/20"
                placeholder="e.g. small business owners"
                value={form.audience}
                onChange={(e) => setForm({ ...form, audience: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-300">Duration (seconds)</label>
              <input
                className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-white/20"
                type="number"
                min="15"
                max="60"
                value={form.duration}
                onChange={(e) => setForm({ ...form, duration: Math.max(15, Math.min(60, parseInt(e.target.value) || 30)) })}
              />
            </div>
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-300">Tone (optional)</label>
            <input
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-white/20"
              placeholder="e.g. calm and thoughtful, energetic, authoritative"
              value={form.tone}
              onChange={(e) => setForm({ ...form, tone: e.target.value })}
            />
          </div>
          {(form.contentType === "advertisement" || form.contentType === "announcement") && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-300">Call to action (optional)</label>
                <input
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-white/20"
                  placeholder="e.g. Learn more"
                  value={form.cta}
                  onChange={(e) => setForm({ ...form, cta: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-300">CTA URL (optional)</label>
                <input
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-white/20"
                  placeholder="https://example.com"
                  value={form.ctaUrl}
                  onChange={(e) => setForm({ ...form, ctaUrl: e.target.value })}
                />
              </div>
            </div>
          )}
          <button
            className="w-full rounded-xl bg-white px-6 py-4 text-lg font-semibold text-black transition-colors hover:bg-gray-100 disabled:opacity-50 disabled:pointer-events-none"
            disabled={!form.url && !form.idea}
          >
            Create video
          </button>
        </form>
      </div>
    </div>
  );
}

async function fetchProject(id: string): Promise<any> {
  const res = await fetch(`/api/projects/${id}`);
  if (!res.ok) throw new Error("Project not found");
  return res.json();
}

async function getProjectSafe(id: string): Promise<any> {
  const res = await fetch(`/api/projects/${id}`, { credentials: "include" });
  if (!res.ok) throw new Error("Project lost");
  return res.json();
}

function CreateContent() {
  const router = useRouter();
  const searchParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const [progress, setProgress] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [projectTitle, setProjectTitle] = useState<string | null>(null);
  const startedRef = useRef(false);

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

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (!url && !idea) return;
    if (!startRequested) return;
    if (startedRef.current) return;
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

      // /api/generate-audio has already persisted the continuous narration
      // metadata and scene timings. Re-saving the public project here would
      // strip server-only narration paths.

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
        await new Promise((r) => setTimeout(r, 3000));
        const statusRes = await fetch(`/api/render-status/${projectId}`, {
          credentials: "include",
        });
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

      setTimeout(() => {
        router.push(`/projects/${projectId}`);
      }, 1500);
    } catch (err) {
      console.error("[create] pipeline error:", err);
      setError(err instanceof Error ? err.message : "An unknown error occurred");
    }
  };

  if (!mounted) return null;
  if ((!url && !idea) || !startRequested) return <CreateForm />;

  if (error) {
    return (
      <div className="min-h-screen bg-black">
        <Header />
        <div className="mx-auto max-w-2xl px-4 py-20 text-center">
          <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 text-red-400">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="mb-2 text-2xl font-bold text-white">Something went wrong</h2>
          <p className="mb-6 text-gray-400">{error}</p>
          <button
            onClick={() => router.push("/")}
            className="rounded-xl bg-white/10 px-6 py-3 text-white hover:bg-white/20"
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  if (progress?.step === "done") {
    return (
      <div className="min-h-screen bg-black">
        <Header />
        <div className="mx-auto max-w-2xl px-4 py-20 text-center">
          <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-green-500/10 text-green-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h2 className="mb-2 text-2xl font-bold text-white">Video Ready!</h2>
          <p className="mb-6 text-gray-400">Redirecting to your project...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black">
      <Header />
      <div className="mx-auto max-w-2xl px-4 py-12 sm:py-20">
        <div className="mb-8">
          {(url || idea) && (
            <span className="mr-3 truncate inline-block align-middle text-gray-400">{url || idea}</span>
          )}
          {projectTitle && (
            <h2 className="text-2xl font-bold text-white">{projectTitle}</h2>
          )}
          {!projectTitle && (
            <h2 className="text-2xl font-bold text-white">Creating Your Video</h2>
          )}
          <p className="mt-1 text-gray-400">
            This usually takes 1-3 minutes. Please keep this tab open.
          </p>
        </div>
        <div className="space-y-3">
          {STEPS.map((step, index) => {
            const isActive = progress?.step === step.id;
            const isCompleted =
              progress &&
              STEPS.findIndex((s) => s.id === progress.step) > STEPS.findIndex((s) => s.id === step.id);

            return (
              <div
                key={step.id}
                className={`flex items-center gap-4 rounded-2xl border p-4 transition-all ${
                  isActive
                    ? "border-white/20 bg-white/5"
                    : isCompleted
                    ? "border-white/10 bg-white/5"
                    : "border-white/5 bg-white/[0.02]"
                }`}
              >
                <div className="flex-shrink-0">
                  {isActive ? (
                    <Loader2 className="h-5 w-5 animate-spin text-gray-300" />
                  ) : isCompleted ? (
                    <CheckCircle2 className="h-5 w-5 text-green-400" />
                  ) : (
                    <div className="h-5 w-5 rounded-full border border-gray-700" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`font-medium truncate ${isActive ? "text-white" : isCompleted ? "text-gray-300" : "text-gray-500"}`}>
                    {step.label}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500 truncate">
                    {isActive ? progress?.message : step.description}
                  </p>
                </div>
                {isActive && (
                  <div className="flex-shrink-0 text-xs text-gray-500">
                    {Math.round(progress?.progress || 0)}%
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function CreatePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-black">
          <Header />
          <div className="mx-auto max-w-2xl px-4 py-20 text-center">
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full border border-gray-700 border-t-transparent animate-spin" />
            <p className="text-gray-400">Loading...</p>
          </div>
        </div>
      }
    >
      <CreateContent />
    </Suspense>
  );
}
