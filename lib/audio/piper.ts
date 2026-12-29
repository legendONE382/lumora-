import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";
import fs from "node:fs";
import type {
  NarrationAsset,
  NarrationSceneTiming,
  Scene,
  VideoCategory,
  VoiceEngine,
  VoicePerformance,
} from "@/types";
import {
  buildVoicePerformance,
  normalizeVoicePerformance,
  resolveSpeechNarration,
} from "@/lib/ai/creative-planner";

import { GEMINI_TTS_MODEL } from "@/lib/ai/models";

const PIPER_VOICE_DIR = process.env.PIPER_VOICE_DIR || path.join(process.cwd(), "voices");
const DEFAULT_PIPER_MODEL = process.env.PIPER_MODEL || "en_US-libritts_r-medium";
const PIPER_BINARY = process.env.PIPER_BINARY || (process.platform === "win32" ? "python" : "python3");
const PIPER_WORKER_SCRIPT = process.env.PIPER_WORKER_SCRIPT || path.join(process.cwd(), "scripts", "piper_worker.py");

export interface PiperResult {
  wavPath: string;
  duration: number;
  engine?: VoiceEngine;
  narration?: NarrationAsset;
}

export interface NarrationOptions {
  engine?: VoiceEngine;
  category?: VideoCategory;
  voicePerformance?: VoicePerformance;
}

export interface ContinuousNarrationResult {
  narration: NarrationAsset;
  sceneFiles: Record<string, string>;
}

interface WavPcm {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  data: Buffer;
}

function readWavPcm(filePath: string): WavPcm {
  const data = fs.readFileSync(filePath);
  if (data.length < 44) throw new Error("WAV file too small");
  if (data.toString("ascii", 0, 4) !== "RIFF" || data.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("Not a valid WAV file");
  }

  let offset = 12;
  let sampleRate = 22050;
  let channels = 1;
  let bitsPerSample = 16;
  let pcm: Buffer | null = null;
  while (offset + 8 <= data.length) {
    const chunkId = data.toString("ascii", offset, offset + 4);
    const chunkSize = data.readUInt32LE(offset + 4);
    const body = data.subarray(offset + 8, Math.min(data.length, offset + 8 + chunkSize));
    if (chunkId === "fmt " && body.length >= 16) {
      channels = body.readUInt16LE(2) || 1;
      sampleRate = body.readUInt32LE(4) || 22050;
      bitsPerSample = body.readUInt16LE(14) || 16;
    } else if (chunkId === "data") {
      pcm = body;
      break;
    }
    offset += 8 + chunkSize;
    if (chunkSize % 2 === 1) offset++;
  }
  if (!pcm) throw new Error("WAV data chunk not found");
  return { sampleRate, channels, bitsPerSample, data: pcm };
}

function readWavDuration(filePath: string): number {
  const wav = readWavPcm(filePath);
  const bytesPerFrame = wav.channels * (wav.bitsPerSample / 8);
  return wav.data.length / bytesPerFrame / wav.sampleRate;
}

function writePcmWav(pcm: Buffer, sampleRate: number, channels = 1, bits = 16): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE((sampleRate * channels * bits) / 8, 28);
  header.writeUInt16LE((channels * bits) / 8, 32);
  header.writeUInt16LE(bits, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function toMono16(wav: WavPcm): Buffer {
  if (wav.bitsPerSample !== 16) throw new Error(`Unsupported TTS bit depth: ${wav.bitsPerSample}`);
  if (wav.channels === 1) return wav.data;
  if (wav.channels !== 2) throw new Error(`Unsupported TTS channel count: ${wav.channels}`);
  const frames = Math.floor(wav.data.length / 4);
  const mono = Buffer.alloc(frames * 2);
  for (let i = 0; i < frames; i++) {
    const left = wav.data.readInt16LE(i * 4);
    const right = wav.data.readInt16LE(i * 4 + 2);
    mono.writeInt16LE(Math.round((left + right) / 2), i * 2);
  }
  return mono;
}

function resolveVoice(performance: VoicePerformance): {
  voiceId: string;
  modelPath: string;
  configPath: string;
  warnings: string[];
} {
  const warnings: string[] = [];
  const requested = path.basename(performance.voiceId || DEFAULT_PIPER_MODEL).replace(/\.onnx(?:\.json)?$/i, "");
  const requestedModelPath = path.join(PIPER_VOICE_DIR, `${requested}.onnx`);
  const requestedConfigPath = path.join(PIPER_VOICE_DIR, `${requested}.onnx.json`);
  if (fs.existsSync(requestedModelPath) && fs.existsSync(requestedConfigPath)) {
    return { voiceId: requested, modelPath: requestedModelPath, configPath: requestedConfigPath, warnings };
  }

  const fallbackModelPath = path.join(PIPER_VOICE_DIR, `${DEFAULT_PIPER_MODEL}.onnx`);
  const fallbackConfigPath = path.join(PIPER_VOICE_DIR, `${DEFAULT_PIPER_MODEL}.onnx.json`);
  if (!fs.existsSync(fallbackModelPath) || !fs.existsSync(fallbackConfigPath)) {
    throw new Error(
      `Piper voice model not found. Requested ${requested}; fallback ${DEFAULT_PIPER_MODEL} is also missing in ${PIPER_VOICE_DIR}.`
    );
  }
  warnings.push(`Voice ${requested} is not installed; using ${DEFAULT_PIPER_MODEL}.`);
  return { voiceId: DEFAULT_PIPER_MODEL, modelPath: fallbackModelPath, configPath: fallbackConfigPath, warnings };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// LibriTTS-R speaks unusually quickly at its trained length scale. These
// per-model bases keep the same creative pace categories while landing near
// 175-190 words per minute instead of ~270 wpm.
const PIPER_MODEL_LENGTH_SCALES: Record<string, number> = {
  "en_US-libritts_r-medium": 1.4,
};

const PIPER_MIN_LENGTH_SCALE = 0.85;
const PIPER_MAX_LENGTH_SCALE = 2.1;
const PACE_LENGTH_MULTIPLIERS: Record<VoicePerformance["pace"], number> = {
  slow: 1.15,
  measured: 1.06,
  natural: 1.0,
  brisk: 0.93,
};

export function resolvePiperLengthScale(
  voiceId: string,
  pace: VoicePerformance["pace"],
  configLengthScale: number
): number {
  const override = Number(process.env.PIPER_LENGTH_SCALE);
  const base = Number.isFinite(override) && override > 0
    ? override
    : PIPER_MODEL_LENGTH_SCALES[voiceId] ?? (Number.isFinite(configLengthScale) && configLengthScale > 0 ? configLengthScale : 1);
  return clamp(base * (PACE_LENGTH_MULTIPLIERS[pace] || 1), PIPER_MIN_LENGTH_SCALE, PIPER_MAX_LENGTH_SCALE);
}

function piperParams(performance: VoicePerformance, voiceId: string, configPath: string): {
  lengthScale: number;
  noiseScale: number;
  noiseWScale: number;
  sentenceSilence: number;
  sceneSilence: number;
  volume: number;
  speakerId?: number;
} {
  let inference: Record<string, number> = {};
  try {
    inference = JSON.parse(fs.readFileSync(configPath, "utf-8"))?.inference || {};
  } catch {
    // The worker will use its own defaults if the config is malformed.
  }

  const energyAdjustment = { low: -0.03, medium: 0, high: 0.02 }[performance.energy];
  const emphasisAdjustment = { restrained: -0.01, balanced: 0, expressive: 0.02 }[performance.emphasis];
  const warmthAdjustment = { neutral: 0, warm: -0.01, intimate: -0.02 }[performance.warmth];
  const pause = { short: 0.08, natural: 0.12, deliberate: 0.18, dramatic: 0.26 }[performance.pauseStrategy];
  const baseLength = Number(inference.length_scale || 1);
  const baseNoise = Number(inference.noise_scale || 0.667);
  const baseNoiseW = Number(inference.noise_w || 0.8);
  const speakerId = process.env.PIPER_SPEAKER_ID ? Number(process.env.PIPER_SPEAKER_ID) : undefined;

  return {
    lengthScale: resolvePiperLengthScale(voiceId, performance.pace, baseLength),
    // Keep these close to the model's trained defaults. Higher noise is not a
    // proxy for naturalness; it can add instability.
    noiseScale: clamp(baseNoise + energyAdjustment + emphasisAdjustment, 0.3, 0.9),
    noiseWScale: clamp(baseNoiseW + warmthAdjustment, 0.3, 0.95),
    sentenceSilence: pause,
    sceneSilence: Math.max(0.1, pause * 1.4),
    volume: 1.0,
    speakerId: Number.isFinite(speakerId) ? speakerId : undefined,
  };
}

const PIPER_MAX_CONCURRENT = Math.max(1, Number(process.env.PIPER_MAX_CONCURRENT || 1));
const piperGlobal = globalThis as unknown as {
  __lumoraPiperActive?: number;
  __lumoraPiperWaiters?: Array<() => void>;
};
const piperWaiters = (piperGlobal.__lumoraPiperWaiters ??= []);

async function acquirePiperSlot(): Promise<() => void> {
  const active = piperGlobal.__lumoraPiperActive || 0;
  if (active < PIPER_MAX_CONCURRENT) {
    piperGlobal.__lumoraPiperActive = active + 1;
    return releasePiperSlot;
  }
  await new Promise<void>((resolve) => piperWaiters.push(resolve));
  piperGlobal.__lumoraPiperActive = (piperGlobal.__lumoraPiperActive || 0) + 1;
  return releasePiperSlot;
}

function releasePiperSlot(): void {
  piperGlobal.__lumoraPiperActive = Math.max(0, (piperGlobal.__lumoraPiperActive || 1) - 1);
  const next = piperWaiters.shift();
  if (next) next();
}

async function runPiperWorker(
  scenes: Array<{ id: string; text: string }>,
  outputDir: string,
  performance: VoicePerformance,
  voice: ReturnType<typeof resolveVoice>
): Promise<ContinuousNarrationResult> {
  const narrationPath = path.join(outputDir, "narration.wav");
  const timingPath = path.join(outputDir, "narration.json");
  const sceneDir = path.join(outputDir, "scene-audio");
  const requestPath = path.join(outputDir, `piper-request-${randomUUID()}.json`);
  fs.mkdirSync(sceneDir, { recursive: true });
  const release = await acquirePiperSlot();
  const request = {
    voice: { voiceId: voice.voiceId, performance },
    scenes,
    params: piperParams(performance, voice.voiceId, voice.configPath),
  };
  const timeoutMs = Number(process.env.PIPER_TIMEOUT_MS || 180000);

  try {
    fs.writeFileSync(requestPath, JSON.stringify(request, null, 2), "utf-8");
    const stdout = await new Promise<string>((resolve, reject) => {
      const child = spawn(
        PIPER_BINARY,
        [
          PIPER_WORKER_SCRIPT,
          "--model", voice.modelPath,
          "--config", voice.configPath,
          "--output", narrationPath,
          "--timing", timingPath,
          "--scene-dir", sceneDir,
        ],
        { stdio: ["pipe", "pipe", "pipe"] }
      );
      let out = "";
      let err = "";
      let settled = false;
      const timer = setTimeout(() => {
        child.kill("SIGKILL");
        if (!settled) {
          settled = true;
          reject(new Error(`Piper worker timed out after ${Math.round(timeoutMs / 1000)}s`));
        }
      }, timeoutMs);

      child.stdout.on("data", (data) => { out += data.toString(); });
      child.stderr.on("data", (data) => { err += data.toString(); });
      child.on("error", (error) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(new Error(`Piper worker spawn error: ${error.message}`));
        }
      });
      child.on("close", (code) => {
        clearTimeout(timer);
        if (settled) return;
        settled = true;
        if (code !== 0) {
          reject(new Error(`Piper worker exited ${code}: ${err.trim().split("\n").slice(-4).join(" ")}`));
          return;
        }
        resolve(out);
      });
      child.stdin.write(JSON.stringify(request));
      child.stdin.end();
    });

    const timing = JSON.parse(fs.readFileSync(timingPath, "utf-8"));
    const sceneFiles: Record<string, string> = {};
    const timings: NarrationSceneTiming[] = (timing.scenes || []).map((scene: any) => {
      sceneFiles[scene.sceneId] = scene.path;
      return {
        sceneId: scene.sceneId,
        start: scene.start,
        end: scene.end,
        sentences: scene.sentences || [],
      };
    });
    const duration = Number(timing.duration) || readWavDuration(narrationPath);
    if (!fs.existsSync(narrationPath) || duration <= 0) throw new Error("Piper worker did not produce a valid narration track");
    if (!stdout.trim()) console.warn("[piper] worker returned no stdout metadata");

    return {
      narration: {
        engine: "piper",
        voiceId: voice.voiceId,
        path: narrationPath,
        timingPath,
        duration,
        sampleRate: Number(timing.sampleRate) || 22050,
        scenes: timings,
        sceneFiles,
        warnings: voice.warnings,
      },
      sceneFiles,
    };
  } finally {
    fs.rmSync(requestPath, { force: true });
    release();
  }
}

function geminiDirection(performance: VoicePerformance): string {
  return [
    performance.performanceDirection,
    `Delivery: ${performance.deliveryStyle}. Emotional quality: ${performance.emotionalQuality}.`,
    `Pace: ${performance.pace}. Energy: ${performance.energy}. Warmth: ${performance.warmth}. Emphasis: ${performance.emphasis}.`,
    `Pause strategy: ${performance.pauseStrategy}.`,
    "Read the narration naturally, as one consistent narrator. Do not add words or change the meaning.",
  ].join("\n");
}

async function generateGeminiTts(text: string, outputPath: string, performance: VoicePerformance): Promise<void> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("Gemini TTS requires GEMINI_API_KEY and explicit engine selection");

  const model = GEMINI_TTS_MODEL;
  const voice = process.env.GEMINI_TTS_VOICE || "Kore";
  const timeoutMs = Number(process.env.GEMINI_TTS_TIMEOUT_MS || 60000);
  const prompt = `${geminiDirection(performance)}\n\nNarration:\n${text}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
            },
          },
        }),
      }
    );

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`Gemini TTS HTTP ${response.status}${detail ? `: ${detail.slice(0, 300)}` : ""}`);
    }

    const data: any = await response.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const inline = parts.find((part: any) => part?.inlineData?.data)?.inlineData;
    if (!inline) throw new Error("Gemini TTS returned no audio");

    const audio = Buffer.from(inline.data, "base64");
    const mime = String(inline.mimeType || "");
    if (mime.includes("wav")) {
      fs.writeFileSync(outputPath, audio);
    } else {
      const rateMatch = mime.match(/rate=(\d+)/);
      fs.writeFileSync(outputPath, writePcmWav(audio, rateMatch ? Number(rateMatch[1]) : 24000));
    }
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`Gemini TTS timed out after ${Math.round(timeoutMs / 1000)}s`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function generateGeminiNarration(
  scenes: Array<{ id: string; text: string }>,
  outputDir: string,
  performance: VoicePerformance
): Promise<ContinuousNarrationResult> {
  const sceneDir = path.join(outputDir, "scene-audio");
  fs.mkdirSync(sceneDir, { recursive: true });
  const sceneFiles: Record<string, string> = {};
  const timings: NarrationSceneTiming[] = [];
  let sampleRate = 24000;
  const parts: Buffer[] = [];
  let cursorSeconds = 0;

  for (let index = 0; index < scenes.length; index++) {
    const scene = scenes[index];
    const safeId = scene.id.replace(/[^A-Za-z0-9_-]/g, "_");
    const scenePath = path.join(sceneDir, `${safeId}.wav`);
    await generateGeminiTts(scene.text, scenePath, performance);
    const wav = readWavPcm(scenePath);
    sampleRate = wav.sampleRate;
    const mono = toMono16(wav);
    parts.push(mono);
    const duration = mono.length / 2 / sampleRate;
    const gap = index < scenes.length - 1 ? Buffer.alloc(Math.round(sampleRate * 0.18) * 2) : Buffer.alloc(0);
    parts.push(gap);
    timings.push({
      sceneId: scene.id,
      start: Number(cursorSeconds.toFixed(3)),
      end: Number((cursorSeconds + duration).toFixed(3)),
      sentences: [],
    });
    sceneFiles[scene.id] = scenePath;
    cursorSeconds += duration + gap.length / 2 / sampleRate;
  }

  const narrationPath = path.join(outputDir, "narration.wav");
  const timingPath = path.join(outputDir, "narration.json");
  const pcm = Buffer.concat(parts);
  fs.writeFileSync(narrationPath, writePcmWav(pcm, sampleRate));
  const timing = {
    engine: "gemini",
    voiceId: process.env.GEMINI_TTS_VOICE || "Kore",
    sampleRate,
    duration: Number((pcm.length / 2 / sampleRate).toFixed(3)),
    scenes: timings,
    warnings: ["Gemini TTS is an optional cloud service and may incur API charges; it was selected explicitly."],
  };
  fs.writeFileSync(timingPath, JSON.stringify(timing, null, 2), "utf-8");
  return {
    narration: {
      engine: "gemini",
      voiceId: timing.voiceId,
      path: narrationPath,
      timingPath,
      duration: timing.duration,
      sampleRate,
      scenes: timings,
      sceneFiles,
      warnings: timing.warnings,
    },
    sceneFiles,
  };
}

export async function generateContinuousNarration(
  scenes: Scene[],
  outputDir: string,
  options: NarrationOptions = {}
): Promise<ContinuousNarrationResult> {
  fs.mkdirSync(outputDir, { recursive: true });
  const engine = options.engine || "piper";
  const performance = normalizeVoicePerformance(
    options.voicePerformance,
    options.category || "explainer"
  );
  const spokenScenes = scenes
    .map((scene) => ({
      id: scene.id,
      text: resolveSpeechNarration(scene.narration, scene.speechNarration),
    }))
    .filter((scene) => scene.text.trim());

  if (!spokenScenes.length) throw new Error("No speakable narration was supplied");

  if (engine === "gemini") {
    return generateGeminiNarration(spokenScenes, outputDir, performance);
  }

  const voice = resolveVoice(performance);
  return runPiperWorker(spokenScenes, outputDir, performance, voice);
}

/**
 * Legacy single-scene entry point kept for callers that have not moved to the
 * continuous narration API. New code should use generateContinuousNarration.
 */
export async function generateNarration(text: string, outputDir: string, voiceDirection?: string): Promise<PiperResult> {
  const performance = buildVoicePerformance("explainer");
  if (voiceDirection?.trim()) performance.performanceDirection = voiceDirection.trim();
  const result = await generateContinuousNarration(
    [{ id: "scene_1", narration: text, speechNarration: text } as Scene],
    outputDir,
    { voicePerformance: performance }
  );
  const wavPath = result.sceneFiles.scene_1;
  return { wavPath, duration: readWavDuration(wavPath), engine: "piper", narration: result.narration };
}
