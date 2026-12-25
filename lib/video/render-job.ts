import { getServerProject, saveServerProject, DATA_DIR, isPathInside } from "@/lib/projects/server-store";
import { renderVideoWithFFmpeg, selectMusicPath, isPlayableMedia, isPlayableAudio } from "@/lib/video/ffmpeg";
import { runQualityGate, saveQualityReport } from "@/lib/video/quality";
import path from "node:path";
import fs from "node:fs";

const globalForJobs = globalThis as unknown as { __lumoraActiveJobs?: Set<string> };
const activeJobs = (globalForJobs.__lumoraActiveJobs ??= new Set<string>());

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
    if (project.plan.scenes.length > 30) throw new Error("Too many scenes to render");

    updateStatus(projectId, "rendering", undefined, userId);

    const projectDir = path.join(DATA_DIR, projectId);
    fs.mkdirSync(projectDir, { recursive: true });

    const validScenes: any[] = [];
    for (let i = 0; i < project.plan.scenes.length; i++) {
      const scene = project.plan.scenes[i];
      const sceneDir = path.join(projectDir, `scene-${i + 1}`);
      const videoFile = path.join(sceneDir, "scene.mp4");
      let imageFile = getImageFileForScene(sceneDir);
      let hasVideo = fs.existsSync(videoFile);
      let hasImage = !!imageFile;

      if (hasVideo && !(await isPlayableMedia(videoFile))) {
        console.warn(`[render-job] scene ${i + 1}: downloaded video is not decodable, using fallback`);
        fs.rmSync(videoFile, { force: true });
        hasVideo = false;
      }
      if (hasImage && imageFile && !(await isPlayableMedia(imageFile))) {
        console.warn(`[render-job] scene ${i + 1}: downloaded image is not decodable, using fallback`);
        fs.rmSync(imageFile, { force: true });
        imageFile = undefined;
        hasImage = false;
      }
      let audioPath =
        scene.audioPath && isPathInside(projectDir, scene.audioPath) && fs.existsSync(scene.audioPath)
          ? scene.audioPath
          : undefined;
      if (audioPath && !(await isPlayableAudio(audioPath))) {
        console.warn(`[render-job] scene ${i + 1}: narration audio is not decodable, rendering silent`);
        audioPath = undefined;
      }

      if (hasVideo || hasImage) {
        console.log(`[render-job] scene ${i + 1}: valid (video=${hasVideo}, image=${hasImage}, shots=${scene.shots?.length || 0})`);
      } else {
        console.warn(`[render-job] scene ${i + 1}: missing media, will render motion graphic fallback`);
      }
      if (audioPath) console.log(`[render-job] audio scene ${i + 1}: path=${audioPath}`);
      else console.warn(`[render-job] audio scene ${i + 1}: not found`);

      const parsedDuration = Number(scene.duration);
      const duration = Number.isFinite(parsedDuration) ? Math.min(30, Math.max(0.1, parsedDuration)) : 3;
      validScenes.push({
        ...scene,
        id: scene.id || `scene_${i + 1}`,
        duration,
        audioPath,
        _sceneIndex: i + 1,
      });
    }

    if (!validScenes.length) throw new Error("No scenes to render");
    const totalDuration = validScenes.reduce((sum, scene) => sum + scene.duration, 0);
    if (totalDuration > 300) throw new Error("Total video duration exceeds the 5 minute limit");

    const music = selectMusicPath(project.plan.musicMood || project.plan.tone || "energetic");
    console.log("[render-job] music:", music.path || "none", music.warning || "");

    const narration =
      project.plan.narration &&
      isPathInside(projectDir, project.plan.narration.path) &&
      fs.existsSync(project.plan.narration.path)
        ? project.plan.narration
        : undefined;

    const result = await renderVideoWithFFmpeg({
      projectDir,
      scenes: validScenes,
      musicPath: music.path || undefined,
      musicRoot: process.env.MUSIC_ROOT,
      preset: project.plan.preset,
      narration,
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