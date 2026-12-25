import { NarrationAsset, Scene } from "@/types";
import { spawn } from "node:child_process";
import path from "node:path";
import fs from "node:fs";
import { generateAss, getAssPath } from "./captions";
import { getPresetConfig, getColorProfile } from "@/lib/editing/presets";
import { buildMusicOnlyFilter, buildNarrationFilter, buildSceneAudioFilter } from "./audio";

const FFMPEG_BINARY = process.env.FFMPEG_BINARY || "ffmpeg";
const FFPROBE_BINARY = process.env.FFPROBE_BINARY || "ffprobe";
const FFMPEG_TIMEOUT_MS = Number(process.env.FFMPEG_TIMEOUT_MS || 15 * 60 * 1000);
const FONTPATH = process.env.FONT_PATH ||
  (process.platform === "win32" ? "C:\\Windows\\Fonts\\arial.ttf" : "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf");
const MUSIC_ROOT = process.env.MUSIC_ROOT || path.join(process.cwd(), "music");
const DEFAULT_WIDTH = 1080;
const DEFAULT_HEIGHT = 1920;
const DEFAULT_FPS = 30;

export interface RenderOptions {
  projectDir: string;
  scenes: Scene[];
  width?: number;
  height?: number;
  fps?: number;
  subtitles?: boolean;
  musicPath?: string;
  musicRoot?: string;
  preset?: string;
  narration?: NarrationAsset;
}

export interface RenderResult {
  outputPath: string;
  duration: number;
  warnings: string[];
}

export interface MusicSelection {
  path: string | null;
  folder: string;
  warning?: string;
}

export function selectMusicPath(tone: string, options: { musicRoot?: string } = {}): MusicSelection {
  const musicRoot = options.musicRoot || MUSIC_ROOT;
  const normalized = (tone || "").toLowerCase();
  let moodFolder = "energetic";

  if (/\bluxury\b|\bpremium\b|\belegant\b/.test(normalized)) moodFolder = "luxury";
  else if (/\bcinematic\b|\bepic\b|\batmospheric\b/.test(normalized)) moodFolder = "cinematic";
  else if (/\bdramatic\b|\bemotional\b|\bintense\b/.test(normalized)) moodFolder = "dramatic";
  else if (/\benergetic\b|\bupbeat\b|\bexciting\b/.test(normalized)) moodFolder = "energetic";
  else if (/\binspiring\b|\buplifting\b|\bhopeful\b/.test(normalized)) moodFolder = "inspiring";
  else if (/\bprofessional\b|\bbusiness\b|\bcorporate\b/.test(normalized)) moodFolder = "corporate";

  const moodDir = path.join(musicRoot, moodFolder);
  if (!fs.existsSync(moodDir)) {
    return { path: null, folder: moodFolder, warning: `Music folder not found: ${moodFolder}` };
  }

  const files = fs
    .readdirSync(moodDir)
    .filter((f) => /\.(mp3|wav|aac|m4a|flac)$/i.test(f))
    .sort()
    .map((f) => path.join(moodDir, f));

  if (!files.length) {
    return { path: null, folder: moodFolder, warning: `No audio files in music folder: ${moodFolder}` };
  }

  return { path: files[Math.floor(Math.random() * files.length)], folder: moodFolder };
}

function fontFileArg(): string | null {
  try {
    if (fs.existsSync(FONTPATH)) return FONTPATH;
  } catch {
    return null;
  }
  if (process.platform === "win32") {
    const alt = "C:\\Windows\\Fonts\\arial.ttf";
    try { if (fs.existsSync(alt)) return alt; } catch { return null; }
  }
  return null;
}

function wrapWords(text: string, maxChars: number): string[] {
  const words = text.split(" ").filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function ffmpegPath(p: string): string {
  // Normalise separators and protect the characters the filtergraph parser treats specially.
  return p.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "'\\''");
}

function drawTextFilter(text: string, duration: number, width: number, height: number, textDir: string, yRatio = 0.35): string {
  const fontfile = fontFileArg()?.replace(/\\/g, "/");
  const clean = text.replace(/\s+/g, " ").trim().slice(0, 80);
  if (!clean) return "";

  let fontsize = Math.max(28, Math.floor(width / 15));
  let maxChars = Math.max(12, Math.floor((width * 0.86) / (fontsize * 0.68)));
  let lines = wrapWords(clean, maxChars);
  while (lines.length > 3 && fontsize > 24) {
    fontsize -= 6;
    maxChars = Math.max(12, Math.floor((width * 0.86) / (fontsize * 0.68)));
    lines = wrapWords(clean, maxChars);
  }
  if (lines.length > 3) {
    lines = [...lines.slice(0, 2), lines.slice(2).join(" ")];
  }

  const longest = Math.max(...lines.map((line) => line.length), 1);
  const estimatedWidth = longest * fontsize * 0.68;
  if (estimatedWidth > width * 0.9) {
    fontsize = Math.max(22, Math.floor(fontsize * ((width * 0.9) / estimatedWidth)));
  }

  const lineHeight = Math.round(fontsize * 1.25);
  const startY = Math.max(0, Math.round(height * yRatio - ((lines.length - 1) * lineHeight) / 2));
  const fontArg = fontfile ? `fontfile='${ffmpegPath(fontfile)}'` : "";
  const titleDir = path.join(textDir, "titles");
  fs.mkdirSync(titleDir, { recursive: true });

  return lines
    .map((line, index) => {
      // Inline drawtext escaping is fragile: an apostrophe closes the quoted value and the
      // commas in `enable` then split the filter graph. A text file avoids the ambiguity.
      const textFile = path.join(titleDir, `line-${index}.txt`);
      fs.writeFileSync(textFile, line, "utf-8");
      return `drawtext=${fontArg ? fontArg + ":" : ""}textfile='${ffmpegPath(textFile)}':expansion=none:fontsize=${fontsize}:fontcolor=white:box=1:boxcolor=0x000000@0.35:boxborderw=16:x=(w-text_w)/2:y=${startY + index * lineHeight}:enable=between(t\\,0\\,${duration})`;
    })
    .join(",");
}

function getVideoFileForScene(sceneDir: string): string | null {
  const candidates = [path.join(sceneDir, "scene.mp4"), path.join(sceneDir, "scene.mov"), path.join(sceneDir, "scene.mkv")];
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate;
  return null;
}

function getImageFileForScene(sceneDir: string): string | null {
  const candidates = [path.join(sceneDir, "scene.jpg"), path.join(sceneDir, "scene.jpeg"), path.join(sceneDir, "scene.png"), path.join(sceneDir, "scene.webp")];
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate;
  return null;
}

function mediaInputArgs(videoFile: string | null, imageFile: string | null): string[] {
  // Loop the source so short stock clips and single still images fill the
  // scene duration instead of ending after one frame.
  if (videoFile) return ["-stream_loop", "-1", "-i", videoFile];
  if (imageFile) return ["-loop", "1", "-i", imageFile];
  return [];
}

async function runFFmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    console.log("[ffmpeg] running:", FFMPEG_BINARY, args.join(" "));
    const child = spawn(FFMPEG_BINARY, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    let settled = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve();
    };
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      finish(new Error(`FFmpeg timed out after ${Math.round(FFMPEG_TIMEOUT_MS / 1000)}s`));
    }, FFMPEG_TIMEOUT_MS);

    child.stderr.on("data", (d) => { stderr += d.toString(); });
    child.on("error", (error) => finish(new Error(`FFmpeg spawn error: ${error.message}`)));
    child.on("close", (code) => {
      if (code !== 0) {
        console.error("[ffmpeg] stderr:", stderr.split("\n").slice(-20).join("\n"));
        finish(new Error(`FFmpeg exited with code ${code}: ${stderr.split("\n").slice(-5).join("\n")}`));
      } else finish();
    });
  });
}

export async function isPlayableMedia(filePath: string): Promise<boolean> {
  try {
    const probe = await runFfprobe(["-v", "error", "-show_streams", "-of", "json", filePath]);
    return Array.isArray(probe?.streams) && probe.streams.some((stream: any) => stream.codec_type === "video");
  } catch (error) {
    // A missing ffprobe is an environment problem, not proof that the file is bad.
    const message = error instanceof Error ? error.message : String(error);
    if (/spawn error|ENOENT/i.test(message)) return true;
    return false;
  }
}

export async function isPlayableAudio(filePath: string): Promise<boolean> {
  try {
    const probe = await runFfprobe(["-v", "error", "-show_streams", "-of", "json", filePath]);
    return Array.isArray(probe?.streams) && probe.streams.some((stream: any) => stream.codec_type === "audio");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/spawn error|ENOENT/i.test(message)) return true;
    return false;
  }
}

export async function runFfprobe(args: string[]): Promise<any> {
  return new Promise((resolve, reject) => {
    const child = spawn(FFPROBE_BINARY, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      if (!settled) {
        settled = true;
        reject(new Error("ffprobe timed out after 30s"));
      }
    }, 30000);
    child.stdout.on("data", (d) => stdout += d.toString());
    child.stderr.on("data", (d) => stderr += d.toString());
    child.on("error", (error) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      if (/ENOENT/i.test(error.message)) {
        // Some hosts ship FFmpeg without the separate ffprobe binary. The
        // quality gate still needs duration and stream information, so fall
        // back to parsing `ffmpeg -i` output instead of failing the render.
        probeWithFfmpeg(args[args.length - 1]).then(resolve, reject);
        return;
      }
      reject(new Error(`ffprobe spawn error: ${error.message}`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      if (code !== 0) {
        const detail = stderr.slice(-200);
        probeWithFfmpeg(args[args.length - 1]).then(resolve, (error) =>
          reject(new Error(`ffprobe exited ${code}: ${detail}; ffmpeg fallback failed: ${error instanceof Error ? error.message : String(error)}`))
        );
        return;
      }
      try { resolve(JSON.parse(stdout)); } catch { resolve(stdout); }
    });
  });
}

async function probeWithFfmpeg(filePath: string): Promise<any> {
  const stderr = await new Promise<string>((resolve, reject) => {
    const child = spawn(FFMPEG_BINARY, ["-hide_banner", "-i", filePath, "-f", "null", "-"], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    let settled = false;
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      if (!settled) {
        settled = true;
        reject(new Error("ffmpeg probe timed out after 30s"));
      }
    }, 30000);
    child.stdout.on("data", (data) => { output += data.toString(); });
    child.stderr.on("data", (data) => { output += data.toString(); });
    child.on("error", (error) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      reject(new Error(`ffmpeg probe spawn error: ${error.message}`));
    });
    // ffmpeg exits non-zero after printing metadata to stderr.
    child.on("close", () => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      resolve(output);
    });
  });

  const metadata = stderr.split(/Output #/)[0];
  const durationMatch = metadata.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  const duration = durationMatch
    ? Number(durationMatch[1]) * 3600 + Number(durationMatch[2]) * 60 + Number(durationMatch[3])
    : 0;
  const streams: any[] = [];
  for (const line of metadata.split("\n")) {
    if (!line.includes("Stream #")) continue;
    const video = line.match(/Video:\s*([a-zA-Z0-9_]+).*?(\d{2,5})x(\d{2,5})/);
    if (video) {
      streams.push({ codec_type: "video", codec_name: video[1], width: Number(video[2]), height: Number(video[3]) });
      continue;
    }
    const audio = line.match(/Audio:\s*([a-zA-Z0-9_]+)/);
    if (audio) streams.push({ codec_type: "audio", codec_name: audio[1] });
  }
  const extension = path.extname(filePath).replace(".", "").toLowerCase();
  const formatName = extension === "mp4" || extension === "m4v" ? "mov,mp4" : extension || "unknown";
  return { format: { duration: String(duration), format_name: formatName }, streams };
}

function colorFilter(profile: string | undefined): string {
  const cp = getColorProfile(profile);
  return cp.eq ? `,eq=${cp.eq}` : "";
}

function videoBaseFilters(
  width: number,
  height: number,
  fps: number,
  duration: number,
  textFilter?: string,
  profile?: string,
  imageMotion = false
): string {
  let base = `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1,fps=${fps}`;
  if (imageMotion) {
    // Slow push-in keeps still photos from looking like a slideshow.
    base += `,zoompan=z='min(1+0.0008*on,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${width}x${height}:fps=${fps}`;
  }
  const color = colorFilter(profile);
  const filtered = base + color;
  return textFilter ? `${filtered},${textFilter}` : filtered;
}

function accentForId(id: string, visualSource?: string): string {
  if (visualSource === "product") return "0x2563eb";
  const palette = ["0x2563eb", "0x7c3aed", "0x0ea5e9", "0xdb2777", "0x059669"];
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return palette[hash % palette.length];
}

function fallbackSource(width: number, height: number, fps: number, duration: number, accent: string, useGradient = true): string {
  const band1 = Math.round(width * 0.28);
  const band2 = Math.round(width * 0.16);
  const speed1 = Math.round(width * 0.083);
  const speed2 = Math.round(width * 0.058);
  const base = useGradient
    ? `gradients=s=${width}x${height}:r=${fps}:d=${duration}:c0=0x0b1220:c1=0x1e3a8a:c2=${accent}:n=3:x0=0:y0=0:x1=${width}:y1=${height}:speed=0.02:type=radial[base]`
    : `color=c=0x1e3a8a:s=${width}x${height}:d=${duration}:r=${fps}[base]`;
  return [
    base,
    `color=c=${accent}@0.45:s=${band1}x${height}:d=${duration}:r=${fps}[band1]`,
    `color=c=0xffffff@0.08:s=${band2}x${height}:d=${duration}:r=${fps}[band2]`,
    `[base][band1]overlay=x='-main_w*0.3+t*${speed1}':y=0[o1]`,
    `[o1][band2]overlay=x='main_w-t*${speed2}':y=0[o2]`,
    `[o2]vignette=PI/6,noise=alls=3:allf=t,drawbox=x=0:y=${Math.round(height * 0.16)}:w=${width}:h=3:color=0xffffff@0.2:t=fill,drawbox=x=0:y=${height - 14}:w=${width}:h=14:color=${accent}@0.7:t=fill[out]`,
  ].join(";");
}

async function renderShotClip(
  shot: any,
  sceneDir: string,
  outputPath: string,
  duration: number,
  width: number,
  height: number,
  fps: number,
  profile?: string
): Promise<void> {
  const videoFile = getVideoFileForScene(sceneDir);
  const imageFile = getImageFileForScene(sceneDir);
  const textFilter = shot.onScreenText ? drawTextFilter(shot.onScreenText, duration, width, height, sceneDir) : undefined;

  if (!videoFile && !imageFile) {
    const buildArgs = (useGradient: boolean) => {
      const source = fallbackSource(width, height, fps, duration, accentForId(String(shot.id || "shot"), shot.visualSource), useGradient);
      return ["-f", "lavfi", "-i", source,
        "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono",
        "-filter_complex", `[0:v]${videoBaseFilters(width, height, fps, duration, textFilter, profile)}[v]`,
        "-map", "[v]", "-map", "1:a",
        "-c:v", "libx264", "-preset", "fast", "-crf", "23", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(duration), "-y", outputPath];
    };
    try {
      await runFFmpeg(buildArgs(true));
    } catch (error) {
      console.warn("[ffmpeg] animated gradient unavailable, retrying with solid background:", error instanceof Error ? error.message : error);
      await runFFmpeg(buildArgs(false));
    }
    return;
  }

  const args = [...mediaInputArgs(videoFile, imageFile), "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono"];
  args.push("-filter_complex", `[0:v]${videoBaseFilters(width, height, fps, duration, textFilter, profile, !!imageFile)}[v]`);
  args.push("-map", "[v]", "-map", "1:a");
  args.push("-c:v", "libx264", "-preset", "fast", "-crf", "23", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(duration), "-y", outputPath);
  await runFFmpeg(args);
}

export async function renderSceneClip(
  scene: Scene,
  outputPath: string,
  duration: number,
  width: number,
  height: number,
  fps: number,
  narrationPath?: string,
  profile?: string,
  sceneDirOverride?: string
): Promise<void> {
  // The output path lives in <project>/clips, while downloaded media lives in
  // <project>/scene-N. Callers pass the real scene directory explicitly.
  const sceneDir = sceneDirOverride || path.dirname(outputPath);
  const shots = scene.shots && scene.shots.length > 0 ? scene.shots : [{
    id: `${scene.id}_shot_1`,
    sceneId: scene.id,
    duration,
    purpose: scene.purpose,
    shotType: scene.shotType,
    visualSource: scene.visualSource,
    visualDescription: scene.visualDescription,
    mediaQueries: scene.mediaQueries || [],
    searchQuery: { primary: scene.mediaQueries?.[0] || "cinematic", alternatives: [], orientation: "portrait", subject: "", mood: "", lighting: "", shotType: scene.shotType, minDuration: duration },
    onScreenText: scene.onScreenText,
  }];

  const clipDir = path.join(sceneDir, "clips");
  fs.mkdirSync(clipDir, { recursive: true });

  if (shots.length > 1) {
    const shotTotal = shots.reduce((sum, s) => sum + (s.duration || 0), 0) || shots.length;
    const shotScale = duration / shotTotal;
    const shotPaths: string[] = [];
    for (let i = 0; i < shots.length; i++) {
      const shotPath = path.join(clipDir, `shot-${i + 1}.mp4`);
      await renderShotClip(shots[i], sceneDir, shotPath, shots[i].duration * shotScale, width, height, fps, profile);
      shotPaths.push(shotPath);
    }
    const listPath = path.join(clipDir, "shots.txt");
    fs.writeFileSync(listPath, shotPaths.map((p) => `file '${p.replace(/'/g, "\\'")}'`).join("\n"), "utf-8");
    const sceneVideo = path.join(clipDir, "scene-video.mp4");
    await runFFmpeg(["-f", "concat", "-safe", "0", "-i", listPath, "-c", "copy", "-an", "-y", sceneVideo]);

    const audioPath = path.join(clipDir, "scene-audio.m4a");
    if (narrationPath && fs.existsSync(narrationPath)) {
      await runFFmpeg(["-i", narrationPath, "-af", buildSceneAudioFilter(duration), "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(duration), "-y", audioPath]);
    } else {
      await runFFmpeg(["-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", String(duration), "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-y", audioPath]);
    }

    // tpad + trim guarantees the scene video lasts exactly as long as its audio.
    await runFFmpeg(["-i", sceneVideo, "-i", audioPath,
      "-filter_complex", `[0:v]tpad=stop_mode=clone:stop_duration=${duration},trim=0:${duration},setpts=PTS-STARTPTS[v]`,
      "-map", "[v]", "-map", "1:a",
      "-c:v", "libx264", "-preset", "fast", "-crf", "23", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(duration), "-y", outputPath]);
    return;
  }

  const shot = shots[0];
  const videoFile = getVideoFileForScene(sceneDir);
  const imageFile = getImageFileForScene(sceneDir);
  const textFilter = scene.onScreenText ? drawTextFilter(scene.onScreenText, duration, width, height, sceneDir) : undefined;

  if (!videoFile && !imageFile) {
    const hasNarration = !!(narrationPath && fs.existsSync(narrationPath));
    const buildArgs = (useGradient: boolean) => {
      const source = fallbackSource(width, height, fps, duration, accentForId(String(scene.id || "scene"), shot.visualSource), useGradient);
      const args = ["-f", "lavfi", "-i", source];
      if (hasNarration) args.push("-i", narrationPath!);
      else args.push("-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono");
      args.push("-filter_complex", `[0:v]${videoBaseFilters(width, height, fps, duration, textFilter, profile)}[v]`, "-map", "[v]", "-map", "1:a");
      args.push("-c:v", "libx264", "-preset", "fast", "-crf", "23", "-pix_fmt", "yuv420p",
        "-af", hasNarration ? buildSceneAudioFilter(duration) : "aresample=48000",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(duration), "-y", outputPath);
      return args;
    };
    try {
      await runFFmpeg(buildArgs(true));
    } catch (error) {
      console.warn("[ffmpeg] animated gradient unavailable, retrying with solid background:", error instanceof Error ? error.message : error);
      await runFFmpeg(buildArgs(false));
    }
    return;
  }

  const args = [...mediaInputArgs(videoFile, imageFile)];
  const hasNarration = !!(narrationPath && fs.existsSync(narrationPath));
  if (hasNarration) args.push("-i", narrationPath!);
  else args.push("-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono");
  args.push("-filter_complex", `[0:v]${videoBaseFilters(width, height, fps, duration, textFilter, profile, !!imageFile)}[v]`, "-map", "[v]", "-map", "1:a");
  args.push("-c:v", "libx264", "-preset", "fast", "-crf", "23", "-pix_fmt", "yuv420p",
    "-af", hasNarration ? buildSceneAudioFilter(duration) : "aresample=48000",
    "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(duration), "-y", outputPath);
  await runFFmpeg(args);
}

export async function renderVideoWithFFmpeg(options: RenderOptions): Promise<RenderResult> {
  const { projectDir, scenes, width = DEFAULT_WIDTH, height = DEFAULT_HEIGHT, fps = DEFAULT_FPS, subtitles = true, preset } = options;
  let musicPath = options.musicPath;
  const outputPath = path.join(projectDir, "final.mp4");
  const warnings: string[] = [];
  const config = getPresetConfig(preset);

  if (!scenes.length) throw new Error("No scenes to render");

  if (musicPath && fs.existsSync(musicPath)) {
    try {
      const musicProbe = await runFfprobe(["-v", "error", "-show_streams", "-of", "json", musicPath]);
      if (!musicProbe?.streams?.some((stream: any) => stream.codec_type === "audio")) {
        throw new Error("no audio stream");
      }
    } catch (error) {
      warnings.push(`Music track could not be read; rendering without music: ${error instanceof Error ? error.message : String(error)}`);
      musicPath = undefined;
    }
  }

  const clipsDir = path.join(projectDir, "clips");
  fs.mkdirSync(clipsDir, { recursive: true });

  console.log("[ffmpeg] rendering", scenes.length, "scenes with preset", config.id);
  const clipPaths: string[] = [];
  const sceneDuration = scenes.reduce((sum, s) => sum + s.duration, 0);
  const totalDuration = Math.max(sceneDuration, options.narration?.duration || 0);
  const continuousNarration =
    options.narration?.path && fs.existsSync(options.narration.path)
      ? options.narration
      : undefined;

  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const sceneDir = path.join(projectDir, `scene-${i + 1}`);
    const clipPath = path.join(clipsDir, `clip-${i + 1}.mp4`);
    const narrationPath = !continuousNarration && scene.audioPath && fs.existsSync(scene.audioPath) ? scene.audioPath : undefined;

    if (!narrationPath && !continuousNarration) {
      warnings.push(`Scene ${scene.id} has no narration audio; scene will render with silent audio`);
    }

    await renderSceneClip(scene, clipPath, scene.duration, width, height, fps, narrationPath, preset, sceneDir);
    clipPaths.push(clipPath);
    console.log(`[ffmpeg] scene ${i + 1} rendered`);
  }

  const fadeClips: string[] = [];
  for (let i = 0; i < clipPaths.length; i++) {
    const clip = clipPaths[i];
    const scene = scenes[i];
    const faded = path.join(clipsDir, `fade-${i + 1}.mp4`);
    // Clips are concatenated rather than overlapped, so a long fade on both
    // sides would leave a visible hold on the transition color.
    const fadeDuration = Math.min(0.2, config.transitionDuration);
    const endFade = i === clipPaths.length - 1 ? scene.duration : scene.duration - fadeDuration;
    const vf = `fade=t=in:st=0:d=${fadeDuration}:color=0x1e3a8a,fade=t=out:st=${Math.max(0, endFade)}:d=${fadeDuration}:color=0x1e3a8a`;
    // Audio fades belong to the complete narration, not to individual scene
    // boundaries. Fading each scene causes audible gaps mid-sentence.
    await runFFmpeg(["-i", clip, "-vf", vf, "-c:v", "libx264", "-preset", "fast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(scene.duration), "-y", faded]);
    fadeClips.push(faded);
  }

  const args: string[] = ["-y"];
  fadeClips.forEach((c) => args.push("-i", c));

  const concatFilter = continuousNarration
    ? fadeClips.map((_, i) => `[${i}:v]`).join("") + `concat=n=${fadeClips.length}:v=1:a=0[outv]`
    : fadeClips.map((_, i) => `[${i}:v][${i}:a]`).join("") + `concat=n=${fadeClips.length}:v=1:a=1[outv][outa]`;

  let musicWarning: string | null = null;
  let musicInputIndex = -1;
  let musicFilter = "";
  if (musicPath && fs.existsSync(musicPath)) {
    args.push("-i", musicPath);
    musicInputIndex = fadeClips.length;
    musicFilter = buildMusicOnlyFilter(musicInputIndex, totalDuration);
  } else if (musicPath) {
    musicWarning = `Requested music track not found: ${musicPath}`;
    warnings.push(musicWarning);
  }

  let narrationInputIndex = -1;
  if (continuousNarration) {
    args.push("-i", continuousNarration.path);
    narrationInputIndex = fadeClips.length + (musicInputIndex >= 0 ? 1 : 0);
  }

  const assPath = getAssPath(projectDir);
  try {
    generateAss(scenes, assPath, preset, continuousNarration);
  } catch (error) {
    warnings.push(`Subtitle generation failed: ${error instanceof Error ? error.message : String(error)}`);
  }

  const narrationSource = continuousNarration ? `[${narrationInputIndex}:a]` : "[outa]";
  const narrationChain = `${narrationSource}${buildNarrationFilter(totalDuration)}[narr]`;
  const videoChain = subtitles && fs.existsSync(assPath)
    ? `[outv]ass=${path.relative(process.cwd(), assPath).replace(/\\/g, "/")}[outv_sub]`
    : "";
  const videoLabel = subtitles && fs.existsSync(assPath) ? "[outv_sub]" : "[outv]";

  let audioChain = "";
  let audioLabel = "[narr]";
  if (musicInputIndex >= 0) {
    // Split narration: one copy is mixed, the other drives the sidechain.
    audioChain =
      `${musicFilter};` +
      `[narr]asplit=2[narr_mix][narr_sc];` +
      `[bg][narr_sc]sidechaincompress=threshold=0.02:ratio=8:attack=20:release=300:makeup=1[ducked];` +
      `[ducked]volume=0.18[duckedbed];` +
      `[narr_mix][duckedbed]amix=inputs=2:duration=first:normalize=0[mixed]`;
    audioLabel = "[mixed]";
  }

  const filterParts = [concatFilter, narrationChain];
  if (videoChain) filterParts.push(videoChain);
  if (audioChain) filterParts.push(audioChain);
  args.push("-filter_complex", filterParts.join(";"), "-map", videoLabel, "-map", audioLabel);

  args.push(
    "-c:v", "libx264", "-preset", "fast", "-crf", "23", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
    "-movflags", "+faststart",
    "-t", String(totalDuration),
    outputPath
  );

  console.log("[ffmpeg] concatenating scenes");
  await runFFmpeg(args);

  const stats = fs.statSync(outputPath);
  if (!stats || stats.size <= 0) throw new Error("Rendered MP4 is empty or missing");

  return { outputPath, duration: totalDuration, warnings };
}

export async function validateRender(outputPath: string, expectedDuration: number, options: { requireAudio?: boolean; width?: number; height?: number } = {}): Promise<{ passed: boolean; checks: any[]; warnings: string[] }> {
  const checks: any[] = [];
  const warnings: string[] = [];
  let passed = true;

  const probe = await runFfprobe(["-v", "error", "-show_format", "-show_streams", "-of", "json", outputPath]).catch(() => null);
  if (!probe) {
    return { passed: false, checks: [{ name: "ffprobe", passed: false, detail: "ffprobe failed", severity: "failure" }], warnings: ["ffprobe failed"] };
  }

  const streams = probe.streams || [];
  const videoStream = streams.find((s: any) => s.codec_type === "video");
  const audioStream = streams.find((s: any) => s.codec_type === "audio");
  const format = probe.format || {};

  checks.push({ name: "video stream", passed: !!videoStream, detail: videoStream ? `${videoStream.codec_name} ${videoStream.width}x${videoStream.height}` : "missing", severity: "failure" });
  if (!videoStream) passed = false;
  else {
    if (options.width && videoStream.width !== options.width) { checks.push({ name: "width", passed: false, detail: `expected ${options.width} got ${videoStream.width}`, severity: "failure" }); passed = false; }
    if (options.height && videoStream.height !== options.height) { checks.push({ name: "height", passed: false, detail: `expected ${options.height} got ${videoStream.height}`, severity: "failure" }); passed = false; }
  }

  const duration = parseFloat(format.duration || "0");
  checks.push({ name: "duration", passed: duration > 0 && Math.abs(duration - expectedDuration) < expectedDuration * 0.5, detail: `${duration}s expected ~${expectedDuration}s`, severity: "failure" });
  if (!(duration > 0 && Math.abs(duration - expectedDuration) < expectedDuration * 0.5)) passed = false;

  if (options.requireAudio !== false) {
    checks.push({ name: "audio stream", passed: !!audioStream, detail: audioStream ? audioStream.codec_name : "missing", severity: "failure" });
    if (!audioStream) passed = false;
  }

  const size = fs.existsSync(outputPath) ? fs.statSync(outputPath).size : 0;
  checks.push({ name: "non-empty", passed: size > 0, detail: `${size} bytes`, severity: "failure" });
  if (size <= 0) passed = false;

  if (audioStream) {
    try {
      const stderr = await new Promise<string>((resolve, reject) => {
        const child = spawn(FFMPEG_BINARY, ["-i", outputPath, "-af", "silencedetect=n=-50dB:d=1", "-f", "null", "-"], { stdio: ["ignore", "pipe", "pipe"] });
        let out = "";
        child.stderr.on("data", (d) => out += d.toString());
        child.on("close", (code) => resolve(out));
        child.on("error", reject);
      });
      const silenceMatches = String(stderr).match(/silence_duration:([\d.]+)/g);
      if (silenceMatches && silenceMatches.length > 0) {
        const maxSilence = Math.max(...silenceMatches.map((m) => parseFloat(m.split(":")[1])));
        if (maxSilence > expectedDuration * 0.5) {
          checks.push({ name: "audio silence", passed: false, detail: `long silence ${maxSilence}s`, severity: "warning" });
          warnings.push("Audio contains extended silence");
        } else {
          checks.push({ name: "audio silence", passed: true, detail: `max silence ${maxSilence}s` });
        }
      } else {
        checks.push({ name: "audio silence", passed: true, detail: "no extended silence detected" });
      }
    } catch {
      warnings.push("Audio silence detection failed");
    }
  }

  return { passed, checks, warnings };
}
