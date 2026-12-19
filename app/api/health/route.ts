import { NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import fs from "node:fs";
import { DATA_DIR } from "@/lib/config/paths";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const execFileAsync = promisify(execFile);

async function probeBinary(binary: string, args: string[], timeout = 8000): Promise<{ ok: boolean; detail: string; output: string }> {
  try {
    const { stdout } = await execFileAsync(binary, args, { timeout });
    return { ok: true, detail: stdout.split("\n")[0].trim(), output: stdout };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, detail: message.split("\n")[0], output: "" };
  }
}

export async function GET() {
  const ffmpegBinary = process.env.FFMPEG_BINARY || "ffmpeg";
  const piperBinary = process.env.PIPER_BINARY || (process.platform === "win32" ? "python" : "python3");
  const voiceDir = process.env.PIPER_VOICE_DIR || path.join(process.cwd(), "voices");
  const model = process.env.PIPER_MODEL || "en_US-amy-medium";
  const musicRoot = process.env.MUSIC_ROOT || path.join(process.cwd(), "music");
  const dataDir = DATA_DIR;

  const [ffmpeg, ffprobe, piper, ffmpegFilters] = await Promise.all([
    probeBinary(ffmpegBinary, ["-version"]),
    probeBinary("ffprobe", ["-version"]),
    probeBinary(piperBinary, ["-m", "piper", "--help"], 12000),
    probeBinary(ffmpegBinary, ["-hide_banner", "-filters"], 12000),
  ]);

  const voiceModel = fs.existsSync(path.join(voiceDir, `${model}.onnx`)) && fs.existsSync(path.join(voiceDir, `${model}.onnx.json`));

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
  const piperReady = piper.ok && voiceModel;
  const geminiTts = !!process.env.GEMINI_API_KEY;
  const narrationReady = piperReady || geminiTts;

  const checks = {
    ffmpeg: ffmpeg.ok,
    ffprobe: ffprobe.ok,
    piper: piper.ok,
    piperReady,
    geminiTts,
    narrationReady,
    assFilter,
    subtitlesFilter,
    voiceModel,
    dataDirWritable,
    musicLibrary: musicTracks > 0,
  };
  const ok = checks.ffmpeg && checks.ffprobe && checks.assFilter && checks.dataDirWritable && narrationReady;

  return NextResponse.json(
    {
      ok,
      checks,
      details: {
        ffmpeg: ffmpeg.detail,
        ffprobe: ffprobe.detail,
        piper: piper.detail,
        narration: piperReady ? "piper" : geminiTts ? "gemini-tts" : "none",
        voiceDir,
        model,
        musicRoot,
        musicTracks,
        dataDir,
      },
      env: {
        geminiKey: !!process.env.GEMINI_API_KEY,
        geminiTtsModel: process.env.GEMINI_TTS_MODEL || "gemini-2.5-flash-preview-tts",
        pexelsKey: !!(process.env.PEXELS_API_KEY || process.env.PEXELES_API_KEY),
      },
      runtime: { node: process.version, platform: process.platform, arch: process.arch },
    },
    { status: ok ? 200 : 503 }
  );
}
