import { NextResponse } from "next/server";
import { generateNarration } from "@/lib/audio/piper";
import { getServerProject, saveServerProject, DATA_DIR } from "@/lib/projects/server-store";
import path from "node:path";
import fs from "node:fs";
import { getUserIdFromRequest } from "@/lib/auth/session";

export async function POST(request: Request) {
  try {
    const userId = await getUserIdFromRequest(request);
    if (!userId) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await request.json();
    const { projectId, plan } = body;
    console.log("[generate-audio] received:", { projectId, sceneCount: plan?.scenes?.length });

    if (!projectId || !plan || !Array.isArray(plan.scenes) || plan.scenes.length === 0) {
      return NextResponse.json({ error: "projectId and a non-empty plan are required" }, { status: 400 });
    }
    if (plan.scenes.length > 30) {
      return NextResponse.json({ error: "plan cannot contain more than 30 scenes" }, { status: 400 });
    }

    const project = getServerProject(projectId, userId);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const projectDir = path.join(DATA_DIR, projectId);
    fs.mkdirSync(projectDir, { recursive: true });

    const audioResults: { sceneId: string; path?: string; duration?: number }[] = [];
    const failedScenes: string[] = [];
    const failures: string[] = [];

    for (const scene of plan.scenes) {
      const narration = typeof scene.narration === "string" ? scene.narration.trim() : "";
      if (!narration) {
        failedScenes.push(scene.id);
        failures.push(`${scene.id}: empty narration`);
        continue;
      }
      if (narration.length > 4000) {
        failedScenes.push(scene.id);
        failures.push(`${scene.id}: narration exceeds 4000 characters`);
        continue;
      }

      try {
        console.log(`[generate-audio] generating TTS for scene ${scene.id}`);
        const result = await generateNarration(
          narration,
          projectDir,
          typeof plan.voiceoverDirection === "string" ? plan.voiceoverDirection : undefined
        );
        audioResults.push({ sceneId: scene.id, path: result.wavPath, duration: result.duration });
        console.log(`[generate-audio] TTS done for scene ${scene.id}, file: ${result.wavPath}, duration: ${result.duration.toFixed(2)}s`);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[generate-audio] TTS failed for scene ${scene.id}:`, message);
        failedScenes.push(scene.id);
        failures.push(`${scene.id}: ${message}`);
      }
    }

    if (audioResults.length === 0) {
      const detail = failures.slice(0, 2).join(" | ");
      const message = `Narration generation failed for every scene. Install Piper or set GEMINI_API_KEY for the Gemini TTS fallback. See /api/health.${detail ? ` ${detail}` : ""}`;
      project.status = "error";
      project.error = message;
      saveServerProject(project);
      return NextResponse.json({ error: message, failedScenes, failures }, { status: 500 });
    }

    const updatedScenes = plan.scenes.map((scene: any) => {
      const audio = audioResults.find((a) => a.sceneId === scene.id);
      if (!audio || !audio.path) {
        return { ...scene, audioUrl: undefined, audioPath: undefined, audioDuration: undefined };
      }

      const plannedDuration = typeof scene.duration === "number" && scene.duration > 0 ? scene.duration : 5;
      // Never trim narration mid-sentence: extend the scene when the spoken
      // line runs longer than the storyboard estimate.
      const minDuration = Math.min(30, Math.ceil(((audio.duration || 0) + 0.4) * 10) / 10);

      return {
        ...scene,
        audioUrl: undefined,
        audioPath: audio.path,
        audioDuration: audio.duration,
        duration: Math.max(plannedDuration, minDuration),
      };
    });

    project.plan.scenes = updatedScenes;
    project.plan.duration = updatedScenes.reduce((sum: number, scene: any) => sum + (scene.duration || 0), 0);
    project.status = "generating";
    project.error = undefined;
    saveServerProject(project);

    console.log("[generate-audio] done", { generated: audioResults.length, failed: failedScenes.length });
    return NextResponse.json({ audioDataUrls: audioResults, failedScenes, failures });
  } catch (error) {
    console.error("[generate-audio] fatal error:", error);
    const message = error instanceof Error ? error.message : "Audio generation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
