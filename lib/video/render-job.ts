import { getServerProject, saveServerProject, DATA_DIR } from "@/lib/projects/server-store";
import { renderVideoWithFFmpeg, selectMusicPath } from "@/lib/video/ffmpeg";
import { runQualityGate, saveQualityReport } from "@/lib/video/quality";
import path from "node:path";
import fs from "node:fs";

const activeJobs = new Set<string>();

export function isRenderActive(projectId: string): boolean {
  return activeJobs.has(projectId);
}

export async function runRenderJob(projectId: string, userId?: string): Promise<void> {
  if (activeJobs.has(projectId)) {
    console.log("[render-job] already running for", projectId);
    return;
  }
  activeJobs.add(projectId);
  console.log("[render-job] started for", projectId);

  try {
    const project = getServerProject(projectId, userId);
    if (!project) throw new Error("Project not found");
    if (!project.plan?.scenes?.length) throw new Error("No scenes to render");

    updateStatus(projectId, "rendering", undefined, userId);

    const projectDir = path.join(DATA_DIR, projectId);
    fs.mkdirSync(projectDir, { recursive: true });

    const validScenes: any[] = [];
    for (let i = 0; i < project.plan.scenes.length; i++) {
      const scene = project.plan.scenes[i];
      const sceneDir = path.join(projectDir, `scene-${i + 1}`);
      const videoFile = path.join(sceneDir, "scene.mp4");
      const imageFile = getImageFileForScene(sceneDir);
      const hasVideo = fs.existsSync(videoFile);
      const hasImage = !!imageFile;

      if (hasVideo || hasImage || scene.shots?.length) {
        validScenes.push({ ...scene, _sceneIndex: i + 1 });
        console.log(`[render-job] scene ${i + 1}: valid (video=${hasVideo}, image=${hasImage}, shots=${scene.shots?.length || 0})`);
      } else {
        console.warn(`[render-job] scene ${i + 1}: missing media, will render motion graphic fallback`);
        validScenes.push({ ...scene, _sceneIndex: i + 1 });
      }

      if (scene.audioPath && fs.existsSync(scene.audioPath)) console.log(`[render-job] audio scene ${i + 1}: path=${scene.audioPath}`);
      else console.warn(`[render-job] audio scene ${i + 1}: not found`);
    }

    if (!validScenes.length) throw new Error("No scenes to render");

    const startTime = Date.now();
    const music = selectMusicPath(project.plan.musicMood || project.plan.tone || "energetic");
    console.log("[render-job] music:", music.path || "none", music.warning || "");

    const result = await renderVideoWithFFmpeg({
      projectDir,
      scenes: validScenes,
      musicPath: music.path || undefined,
      musicRoot: process.env.MUSIC_ROOT,
      preset: project.plan.preset,
    });

    if (music.warning) result.warnings.push(music.warning);

    const narrationPaths: Record<string, string> = {};
    for (const scene of validScenes) {
      if (scene.audioPath && fs.existsSync(scene.audioPath)) {
        narrationPaths[scene.id] = scene.audioPath;
      }
    }

    const report = await runQualityGate(projectId, validScenes, result.outputPath, result.duration, {
      requireAudio: true,
      width: 1080,
      height: 1920,
      musicRequested: !!music.path,
      narrationPaths,
    });

    const reportPath = saveQualityReport(projectDir, report);
    const latest = getServerProject(projectId, userId) || project;
    latest.qualityReportId = reportPath;

    if (!report.passed) {
      const failures = report.failures.join(", ");
      throw new Error(`Quality gate failed: ${failures}`);
    }

    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    latest.videoPath = result.outputPath;
    latest.videoUrl = `/api/video/${projectId}`;
    latest.status = "completed";
    latest.completedAt = now;
    latest.expiresAt = expiresAt;
    latest.error = undefined;
    saveServerProject(latest);

    console.log("[render-job] completed for", projectId, "videoUrl=", latest.videoUrl, "expiresAt=", expiresAt, "warnings=", report.warnings.length, "failures=", report.failures.length);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Rendering failed";
    console.error("[render-job] failed for", projectId, ":", message);
    updateStatus(projectId, "error", message, userId);
  } finally {
    activeJobs.delete(projectId);
    console.log("[render-job] released lock for", projectId);
  }
}

function getImageFileForScene(sceneDir: string): string | undefined {
  const candidates = [path.join(sceneDir, "scene.jpg"), path.join(sceneDir, "scene.jpeg"), path.join(sceneDir, "scene.png"), path.join(sceneDir, "scene.webp")];
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate;
  return undefined;
}

function updateStatus(id: string, status: any, error?: string, userId?: string): void {
  const project = getServerProject(id, userId);
  if (project) {
    project.status = status;
    if (error) project.error = error;
    project.updatedAt = new Date().toISOString();
    saveServerProject(project);
  }
}