import { NextResponse } from "next/server";
import { generateContinuousNarration } from "@/lib/audio/piper";
import { looksLikePlanningReasoning, normalizeVoicePerformance, resolveSpeechNarration } from "@/lib/ai/creative-planner";
import { getServerProject, saveServerProject, DATA_DIR } from "@/lib/projects/server-store";
import { getUserIdFromRequest } from "@/lib/auth/session";
import type { VoiceEngine, VoicePerformance } from "@/types";
import path from "node:path";
import fs from "node:fs";

export const maxDuration = 600;

export async function POST(request: Request) {
  try {
    const userId = await getUserIdFromRequest(request);
    if (!userId) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await request.json();
    const { projectId, plan } = body;
    // Only an explicit request can select the paid cloud engine. The model
    // must never choose Gemini TTS on its own.
    const engine: VoiceEngine = body.engine === "gemini" ? "gemini" : "piper";
    console.log("[generate-audio] received:", { projectId, sceneCount: plan?.scenes?.length, engine });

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

    if (engine === "gemini" && !process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: "Gemini TTS was selected explicitly but GEMINI_API_KEY is not configured. Lumora did not switch to a paid service silently." },
        { status: 400 }
      );
    }

    const projectDir = path.join(DATA_DIR, projectId);
    fs.mkdirSync(projectDir, { recursive: true });

    const voicePerformance: VoicePerformance | undefined =
      plan.voicePerformance && typeof plan.voicePerformance === "object" ? plan.voicePerformance : undefined;

    // Older stored plans can contain planner reasoning in speechNarration.
    // Sanitize before synthesis so TTS can only speak text that is part of
    // the visible scene script.
    const safeScenes = plan.scenes.map((scene: any) => {
      const narration = typeof scene.narration === "string" ? scene.narration : "";
      return {
        ...scene,
        narration,
        speechNarration: resolveSpeechNarration(
          narration,
          typeof scene.speechNarration === "string" ? scene.speechNarration : undefined
        ),
      };
    });
    const safeScript = typeof plan.script === "string" && plan.script.trim() && !looksLikePlanningReasoning(plan.script)
      ? plan.script
      : safeScenes.map((scene: any) => scene.narration).join(" ");

    let result;
    try {
      result = await generateContinuousNarration(safeScenes, projectDir, {
        engine,
        category: plan.contentType,
        voicePerformance,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      project.status = "error";
      project.error = `Narration generation failed: ${message}`;
      saveServerProject(project);
      return NextResponse.json(
        {
          error: project.error,
          engine,
          hint:
            engine === "piper"
              ? "Install Piper and the selected voice model, or explicitly select Gemini TTS. See /api/health."
              : "Check GEMINI_API_KEY, quota, and GEMINI_TTS_MODEL. Gemini TTS may incur API charges.",
        },
        { status: 500 }
      );
    }

    const timingById = new Map(result.narration.scenes.map((timing) => [timing.sceneId, timing]));
    const updatedScenes = safeScenes.map((scene: any) => {
      const timing = timingById.get(scene.id);
      const audioPath = result.sceneFiles[scene.id];
      if (!timing || !audioPath || !fs.existsSync(audioPath)) {
        return { ...scene, audioUrl: undefined, audioPath: undefined, audioDuration: undefined, audioStart: undefined, audioEnd: undefined };
      }

      const audioDuration = Math.max(0.1, timing.end - timing.start);
      return {
        ...scene,
        audioUrl: undefined,
        audioPath,
        audioDuration,
        audioStart: timing.start,
        audioEnd: timing.end,
        // The visual scene must use the exact continuous-track slice so video
        // and narration stay synchronised across every scene boundary.
        duration: Math.max(0.1, audioDuration),
      };
    });

    const failedScenes = safeScenes
      .filter((scene: any) => !result.sceneFiles[scene.id])
      .map((scene: any) => scene.id);

    project.plan = {
      ...project.plan,
      ...plan,
      script: safeScript,
      scenes: updatedScenes,
      voicePerformance: voicePerformance || project.plan.voicePerformance,
      voiceEngine: engine,
      narration: result.narration,
    };
    project.plan.duration = updatedScenes.reduce((sum: number, scene: any) => sum + (scene.duration || 0), 0);
    project.status = "generating";
    project.error = undefined;
    saveServerProject(project);

    const audioDataUrls = updatedScenes
      .filter((scene: any) => scene.audioPath)
      .map((scene: any) => ({ sceneId: scene.id, path: scene.audioPath, duration: scene.audioDuration }));

    console.log("[generate-audio] done", {
      engine,
      generated: audioDataUrls.length,
      failed: failedScenes.length,
      narrationDuration: result.narration.duration,
    });

    return NextResponse.json({
      audioDataUrls,
      failedScenes,
      failures: [],
      engine,
      narration: {
        engine: result.narration.engine,
        voiceId: result.narration.voiceId,
        duration: result.narration.duration,
        scenes: result.narration.scenes,
        warnings: result.narration.warnings || [],
      },
    });
  } catch (error) {
    console.error("[generate-audio] fatal error:", error);
    const message = error instanceof Error ? error.message : "Audio generation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
