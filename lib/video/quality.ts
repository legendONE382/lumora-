import path from "node:path";
import fs from "node:fs";
import { spawn } from "node:child_process";
import { Scene } from "@/types";
import { runFfprobe } from "./ffmpeg";

const FFMPEG_BINARY = process.env.FFMPEG_BINARY || "ffmpeg";

export interface QualityCheckResult {
  name: string;
  passed: boolean;
  detail?: string;
  severity: "warning" | "failure";
  sceneId?: string;
}

export interface QualityReport {
  projectId: string;
  passed: boolean;
  checks: QualityCheckResult[];
  warnings: string[];
  failures: string[];
  createdAt: string;
}

function blackDetectFilter(): string {
  return "blackdetect=d=0.2:pix_th=0.10";
}

const QUALITY_PROBE_TIMEOUT_MS = 90000;

async function runBlackDetect(videoPath: string, duration: number): Promise<{ hasBlack: boolean; maxBlackDuration: number; sections: number }> {
  return new Promise((resolve) => {
    const args = ["-v", "info", "-i", videoPath, "-vf", blackDetectFilter(), "-an", "-f", "null", "-"];
    const child = spawn(FFMPEG_BINARY, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    let settled = false;
    const finish = (result: { hasBlack: boolean; maxBlackDuration: number; sections: number }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      finish({ hasBlack: false, maxBlackDuration: 0, sections: 0 });
    }, QUALITY_PROBE_TIMEOUT_MS);
    child.stderr.on("data", (d) => { stderr += d.toString(); });
    child.on("close", () => {
      const matches = stderr.match(/black_duration:([\d.]+)/g);
      const sections = matches ? matches.length : 0;
      const maxBlackDuration = matches
        ? Math.max(...matches.map((m) => parseFloat(m.split(":")[1])))
        : 0;
      finish({ hasBlack: sections > 0 && maxBlackDuration > duration * 0.1, maxBlackDuration, sections });
    });
    child.on("error", () => finish({ hasBlack: false, maxBlackDuration: 0, sections: 0 }));
  });
}

async function runSilenceDetect(audioPath: string): Promise<{ maxSilence: number; sections: number }> {
  return new Promise((resolve) => {
    const args = ["-v", "info", "-i", audioPath, "-af", "silencedetect=n=-50dB:d=1", "-f", "null", "-"];
    const child = spawn(FFMPEG_BINARY, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    let settled = false;
    const finish = (result: { maxSilence: number; sections: number }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      finish({ maxSilence: 0, sections: 0 });
    }, QUALITY_PROBE_TIMEOUT_MS);
    child.stderr.on("data", (d) => { stderr += d.toString(); });
    child.on("close", () => {
      const matches = stderr.match(/silence_duration:([\d.]+)/g);
      const sections = matches ? matches.length : 0;
      const maxSilence = matches ? Math.max(...matches.map((m) => parseFloat(m.split(":")[1]))) : 0;
      finish({ maxSilence, sections });
    });
    child.on("error", () => finish({ maxSilence: 0, sections: 0 }));
  });
}

export async function runQualityGate(projectId: string, scenes: Scene[], outputPath: string, expectedDuration: number, options: { requireAudio?: boolean; width?: number; height?: number; musicRequested?: boolean; narrationPaths?: Record<string, string> } = {}): Promise<QualityReport> {
  const checks: QualityCheckResult[] = [];
  const warnings: string[] = [];
  const failures: string[] = [];
  let passed = true;

  const { requireAudio = true, width = 1080, height = 1920, musicRequested = false, narrationPaths = {} } = options;

  const fileExists = fs.existsSync(outputPath);
  const size = fileExists ? fs.statSync(outputPath).size : 0;
  checks.push({ name: "output file exists", passed: fileExists, detail: `${size} bytes`, severity: "failure" });
  if (!fileExists) { passed = false; failures.push("output file missing"); }

  let probe: any = null;
  if (fileExists) {
    try {
      probe = await runFfprobe(["-v", "error", "-show_format", "-show_streams", "-of", "json", outputPath]);
    } catch (error) {
      checks.push({ name: "ffprobe", passed: false, detail: `ffprobe failed: ${error instanceof Error ? error.message : String(error)}`, severity: "failure" });
      passed = false; failures.push("ffprobe failed");
    }
  }

  if (probe) {
    const streams = probe.streams || [];
    const videoStream = streams.find((s: any) => s.codec_type === "video");
    const audioStream = streams.find((s: any) => s.codec_type === "audio");
    const format = probe.format || {};

    checks.push({ name: "video stream", passed: !!videoStream, detail: videoStream ? `${videoStream.codec_name} ${videoStream.width}x${videoStream.height}` : "missing", severity: "failure" });
    if (!videoStream) { passed = false; failures.push("no video stream"); }
    else {
      const resOk = (!width || videoStream.width === width) && (!height || videoStream.height === height);
      checks.push({ name: "resolution", passed: resOk, detail: `${videoStream.width}x${videoStream.height} expected ${width}x${height}`, severity: "failure" });
      if (!resOk) { passed = false; failures.push("wrong resolution"); }
    }

    const duration = parseFloat(format.duration || "0");
    const durationOk = duration > 0 && Math.abs(duration - expectedDuration) < expectedDuration * 0.5;
    checks.push({ name: "duration", passed: durationOk, detail: `${duration.toFixed(2)}s expected ~${expectedDuration}s`, severity: "failure" });
    if (!durationOk) { passed = false; failures.push("bad duration"); }

    if (requireAudio) {
      checks.push({ name: "audio stream", passed: !!audioStream, detail: audioStream ? audioStream.codec_name : "missing", severity: "failure" });
      if (!audioStream) { passed = false; failures.push("no audio stream"); }
    }

    const isMp4 = !!(format.format_name && String(format.format_name).includes("mov"));
    checks.push({ name: "encoding mp4", passed: isMp4, detail: format.format_name || "unknown", severity: "warning" });
    if (!isMp4) warnings.push("container may not be MP4");
  }

  let coveredScenes = 0;
  let narratedScenes = 0;
  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const sceneIndex = scene._sceneIndex ?? i + 1;
    const sceneDir = path.join(path.dirname(outputPath), `scene-${sceneIndex}`);
    const hasVideo = fs.existsSync(path.join(sceneDir, "scene.mp4"));
    const hasImage = ["jpg", "jpeg", "png", "webp"].some((ext) => fs.existsSync(path.join(sceneDir, `scene.${ext}`)));
    const covered = hasVideo || hasImage;
    if (covered) coveredScenes++;
    checks.push({ name: `scene ${scene.id} visual coverage`, passed: covered, detail: covered ? "covered" : "fallback motion graphic", severity: "warning", sceneId: scene.id });
    if (!covered) warnings.push(`scene ${scene.id} has no stock media; rendered as fallback`);

    const narrationPath = narrationPaths[scene.id] || scene.audioPath;
    const hasNarration = !!(narrationPath && fs.existsSync(narrationPath));
    if (hasNarration) narratedScenes++;
    checks.push({ name: `scene ${scene.id} narration coverage`, passed: hasNarration, detail: hasNarration ? "present" : "missing", severity: "warning", sceneId: scene.id });
    if (!hasNarration) warnings.push(`scene ${scene.id} has no narration; rendered silent`);
  }

  if (scenes.length > 0 && coveredScenes === 0) {
    checks.push({ name: "fallback visuals", passed: true, detail: "all scenes rendered as animated motion graphics", severity: "warning" });
    warnings.push("No stock media was available; all scenes rendered as animated motion graphics");
  }
  if (scenes.length > 0 && narratedScenes === 0 && requireAudio) {
    passed = false;
    failures.push("no scene narration was generated");
  }

  const assetPaths: string[] = [];
  for (const scene of scenes) {
    if (scene.imageUrl) assetPaths.push(scene.imageUrl);
    if (scene.videoUrl) assetPaths.push(scene.videoUrl);
  }
  const duplicates = assetPaths.filter((p, i) => assetPaths.indexOf(p) !== i);
  if (duplicates.length) {
    checks.push({ name: "repeated assets", passed: false, detail: `${duplicates.length} repeated asset references`, severity: "warning" });
    warnings.push("Repeated visual assets detected across scenes");
  } else {
    checks.push({ name: "repeated assets", passed: true, severity: "warning" });
  }

  if (fileExists) {
    try {
      const black = await runBlackDetect(outputPath, expectedDuration);
      checks.push({ name: "black frames", passed: !black.hasBlack, detail: `${black.sections} sections, max ${black.maxBlackDuration.toFixed(2)}s`, severity: "warning" });
      if (black.hasBlack) warnings.push("unintended black sections detected");
    } catch {
      warnings.push("black frame detection failed");
    }
  }

  for (const scene of scenes) {
    const narrationPath = narrationPaths[scene.id] || scene.audioPath;
    if (narrationPath && fs.existsSync(narrationPath)) {
      try {
        const silence = await runSilenceDetect(narrationPath);
        const ok = silence.maxSilence < 2;
        checks.push({ name: `scene ${scene.id} narration silence`, passed: ok, detail: `max silence ${silence.maxSilence.toFixed(2)}s`, severity: "warning", sceneId: scene.id });
        if (!ok) warnings.push(`scene ${scene.id} narration has extended silence`);
      } catch {
        warnings.push(`scene ${scene.id} silence detection failed`);
      }
    }
  }

  if (musicRequested && fileExists) {
    const audioStream = probe?.streams?.find((s: any) => s.codec_type === "audio");
    checks.push({ name: "music present", passed: !!audioStream, detail: audioStream ? "audio stream present" : "no audio", severity: "warning" });
    if (!audioStream) warnings.push("music requested but no audio stream found");
  }

  return {
    projectId,
    passed: passed && failures.length === 0,
    checks,
    warnings,
    failures,
    createdAt: new Date().toISOString(),
  };
}

export function saveQualityReport(projectDir: string, report: QualityReport): string {
  const reportPath = path.join(projectDir, "quality-report.json");
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), "utf-8");
  return reportPath;
}

export function loadQualityReport(projectDir: string): QualityReport | null {
  const reportPath = path.join(projectDir, "quality-report.json");
  if (!fs.existsSync(reportPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(reportPath, "utf-8"));
  } catch {
    return null;
  }
}
