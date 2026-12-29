import { NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import fs from "node:fs";
import { DATA_DIR } from "@/lib/config/paths";
import { GEMINI_MODEL, GEMINI_TTS_MODEL } from "@/lib/ai/models";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const execFileAsync = promisify(execFile);

async function probeBinary(binary: string, args: string[], timeout = 8000): Promise<{ ok: boolean; detail: string; output: string }> {
  try {
    const { stdout } = await execFileAsync(binary, args, { timeout });
    return { ok: true, detail: stdout.split("\n")[0].trim(), output: stdout };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const stderr = error && typeof error === "object" && "stderr" in error ? String((error as { stderr?: unknown }).stderr || "") : "";
    const detail = (stderr.trim().split("\n")[0] || message.split("\n")[0] || "Command failed").trim();
    return { ok: false, detail, output: "" };
  }
}

export async function GET() {
  const ffmpegBinary = process.env.FFMPEG_BINARY || "ffmpeg";
  const ffprobeBinary = process.env.FFPROBE_BINARY || "ffprobe";
  const piperBinary = process.env.PIPER_BINARY || (process.platform === "win32" ? "python" : "python3");
  const voiceDir = process.env.PIPER_VOICE_DIR || path.join(process.cwd(), "voices");
  const model = process.env.PIPER_MODEL || "en_US-libritts_r-medium";
  const workerScript = process.env.PIPER_WORKER_SCRIPT || path.join(process.cwd(), "scripts", "piper_worker.py");
  const musicRoot = process.env.MUSIC_ROOT || path.join(process.cwd(), "music");
  const dataDir = DATA_DIR;

  const [ffmpeg, ffprobe, piper, piperWorkerProbe, ffmpegFilters] = await Promise.all([
    probeBinary(ffmpegBinary, ["-version"]),
    probeBinary(ffprobeBinary, ["-version"]),
    probeBinary(piperBinary, ["-m", "piper", "--help"], 12000),
    probeBinary(piperBinary, [workerScript, "--help"], 12000),
    probeBinary(ffmpegBinary, ["-hide_banner", "-filters"], 12000),
  ]);

  const voiceModel = fs.existsSync(path.join(voiceDir, `${model}.onnx`)) && fs.existsSync(path.join(voiceDir, `${model}.onnx.json`));
  const piperWorkerExists = fs.existsSync(workerScript);
  const piperWorker = piperWorkerExists && piperWorkerProbe.ok;
  const piperWorkerDetail = !piperWorkerExists
    ? `Missing worker script: ${workerScript}`
    : piperWorkerProbe.detail;
  let availableVoices: string[] = [];
  try {
    availableVoices = fs.readdirSync(voiceDir).filter((file) => file.endsWith(".onnx")).map((file) => file.replace(/\.onnx$/, ""));
  } catch {
    availableVoices = [];
  }

  let dataDirWritable = false;
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.accessSync(dataDir, fs.constants.W_OK);
    dataDirWritable = true;
  } catch {
    dataDirWritable = false;
  }

  let musicTracks = 0;
  try {
    for (const entry of fs.readdirSync(musicRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      musicTracks += fs.readdirSync(path.join(musicRoot, entry.name)).filter((f) => /\.(mp3|wav|aac|m4a|flac)$/i.test(f)).length;
    }
  } catch {
    musicTracks = 0;
  }

  const assFilter = ffmpegFilters.ok && /\bass\b/.test(ffmpegFilters.output);
  const subtitlesFilter = ffmpegFilters.ok && /\bsubtitles\b/.test(ffmpegFilters.output);
  const piperReady = piper.ok && voiceModel && piperWorker;
  // FFmpeg can act as a probe fallback when the host does not ship ffprobe.
  const ffprobeReady = ffprobe.ok || ffmpeg.ok;
  const geminiTts = !!process.env.GEMINI_API_KEY;
  const narrationReady = piperReady || geminiTts;

  const checks = {
    ffmpeg: ffmpeg.ok,
    ffprobe: ffprobe.ok,
    ffprobeReady,
    piper: piper.ok,
    piperReady,
    geminiTts,
    narrationReady,
    assFilter,
    subtitlesFilter,
    voiceModel,
    piperWorker,
    dataDirWritable,
    musicLibrary: musicTracks > 0,
  };
  const ok = checks.ffmpeg && ffprobeReady && checks.assFilter && checks.dataDirWritable && narrationReady;

  return NextResponse.json(
    {
      ok,
      checks,
      details: {
        ffmpeg: ffmpeg.detail,
        ffprobe: ffprobe.detail,
        ffprobeBinary,
        ffprobeFallback: !ffprobe.ok && ffmpeg.ok ? "ffmpeg -i" : undefined,
        piper: piper.detail,
        narration: piperReady ? "piper" : geminiTts ? "gemini-tts" : "none",
        voiceDir,
        model,
        piperWorker,
        piperWorkerDetail,
        availableVoices,
        piperTtsVersion: process.env.PIPER_TTS_VERSION || "1.9.2 (Docker default)",
        musicRoot,
        musicTracks,
        dataDir,
      },
      env: {
        geminiKey: !!process.env.GEMINI_API_KEY,
        geminiModel: GEMINI_MODEL,
        geminiTtsModel: GEMINI_TTS_MODEL,
        geminiTtsExplicitOnly: true,
        pexelsKey: !!(process.env.PEXELS_API_KEY || process.env.PEXELES_API_KEY),
      },
      runtime: { node: process.version, platform: process.platform, arch: process.arch },
    },
    { status: ok ? 200 : 503 }
  );
}
