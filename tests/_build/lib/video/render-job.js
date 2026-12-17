"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.isRenderActive = isRenderActive;
exports.runRenderJob = runRenderJob;
const server_store_1 = require("@/lib/projects/server-store");
const ffmpeg_1 = require("@/lib/video/ffmpeg");
const quality_1 = require("@/lib/video/quality");
const node_path_1 = __importDefault(require("node:path"));
const node_fs_1 = __importDefault(require("node:fs"));
const activeJobs = new Set();
function isRenderActive(projectId) {
    return activeJobs.has(projectId);
}
async function runRenderJob(projectId, userId) {
    if (activeJobs.has(projectId)) {
        console.log("[render-job] already running for", projectId);
        return;
    }
    activeJobs.add(projectId);
    console.log("[render-job] started for", projectId);
    try {
        const project = (0, server_store_1.getServerProject)(projectId, userId);
        if (!project)
            throw new Error("Project not found");
        if (!project.plan?.scenes?.length)
            throw new Error("No scenes to render");
        updateStatus(projectId, "rendering", undefined, userId);
        const projectDir = node_path_1.default.join(server_store_1.DATA_DIR, projectId);
        node_fs_1.default.mkdirSync(projectDir, { recursive: true });
        const validScenes = [];
        for (let i = 0; i < project.plan.scenes.length; i++) {
            const scene = project.plan.scenes[i];
            const sceneDir = node_path_1.default.join(projectDir, `scene-${i + 1}`);
            const videoFile = node_path_1.default.join(sceneDir, "scene.mp4");
            const imageFile = getImageFileForScene(sceneDir);
            const hasVideo = node_fs_1.default.existsSync(videoFile);
            const hasImage = !!imageFile;
            if (hasVideo || hasImage || scene.shots?.length) {
                validScenes.push({ ...scene, _sceneIndex: i + 1 });
                console.log(`[render-job] scene ${i + 1}: valid (video=${hasVideo}, image=${hasImage}, shots=${scene.shots?.length || 0})`);
            }
            else {
                console.warn(`[render-job] scene ${i + 1}: missing media, will render motion graphic fallback`);
                validScenes.push({ ...scene, _sceneIndex: i + 1 });
            }
            if (scene.audioPath && node_fs_1.default.existsSync(scene.audioPath))
                console.log(`[render-job] audio scene ${i + 1}: path=${scene.audioPath}`);
            else
                console.warn(`[render-job] audio scene ${i + 1}: not found`);
        }
        if (!validScenes.length)
            throw new Error("No scenes to render");
        const startTime = Date.now();
        const music = (0, ffmpeg_1.selectMusicPath)(project.plan.musicMood || project.plan.tone || "energetic");
        console.log("[render-job] music:", music.path || "none", music.warning || "");
        const result = await (0, ffmpeg_1.renderVideoWithFFmpeg)({
            projectDir,
            scenes: validScenes,
            musicPath: music.path || undefined,
            musicRoot: process.env.MUSIC_ROOT,
            preset: project.plan.preset,
        });
        if (music.warning)
            result.warnings.push(music.warning);
        const narrationPaths = {};
        for (const scene of validScenes) {
            if (scene.audioPath && node_fs_1.default.existsSync(scene.audioPath)) {
                narrationPaths[scene.id] = scene.audioPath;
            }
        }
        const report = await (0, quality_1.runQualityGate)(projectId, validScenes, result.outputPath, result.duration, {
            requireAudio: true,
            width: 1080,
            height: 1920,
            musicRequested: !!music.path,
            narrationPaths,
        });
        const reportPath = (0, quality_1.saveQualityReport)(projectDir, report);
        const latest = (0, server_store_1.getServerProject)(projectId, userId) || project;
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
        (0, server_store_1.saveServerProject)(latest);
        console.log("[render-job] completed for", projectId, "videoUrl=", latest.videoUrl, "expiresAt=", expiresAt, "warnings=", report.warnings.length, "failures=", report.failures.length);
    }
    catch (error) {
        const message = error instanceof Error ? error.message : "Rendering failed";
        console.error("[render-job] failed for", projectId, ":", message);
        updateStatus(projectId, "error", message, userId);
    }
    finally {
        activeJobs.delete(projectId);
        console.log("[render-job] released lock for", projectId);
    }
}
function getImageFileForScene(sceneDir) {
    const candidates = [node_path_1.default.join(sceneDir, "scene.jpg"), node_path_1.default.join(sceneDir, "scene.jpeg"), node_path_1.default.join(sceneDir, "scene.png"), node_path_1.default.join(sceneDir, "scene.webp")];
    for (const candidate of candidates)
        if (node_fs_1.default.existsSync(candidate))
            return candidate;
    return undefined;
}
function updateStatus(id, status, error, userId) {
    const project = (0, server_store_1.getServerProject)(id, userId);
    if (project) {
        project.status = status;
        if (error)
            project.error = error;
        project.updatedAt = new Date().toISOString();
        (0, server_store_1.saveServerProject)(project);
    }
}
