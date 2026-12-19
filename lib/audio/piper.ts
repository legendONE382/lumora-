import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import fs from "node:fs";

const PIPER_VOICE_DIR = process.env.PIPER_VOICE_DIR || path.join(process.cwd(), "voices");
const PIPER_MODEL = process.env.PIPER_MODEL || "en_US-amy-medium";
const PIPER_BINARY = process.env.PIPER_BINARY || (process.platform === "win32" ? "python" : "python3");
const PIPER_SCRIPT = process.env.PIPER_SCRIPT || "-m";
const PIPER_MODULE = process.env.PIPER_MODULE || "piper";

export interface PiperResult {
  wavPath: string;
  duration: number;
}

function readWavDuration(filePath: string): number {
  const data = fs.readFileSync(filePath);
  if (data.length < 44) throw new Error("WAV file too small");
  const riff = data.toString("ascii", 0, 4);
  const wave = data.toString("ascii", 8, 12);
  if (riff !== "RIFF" || wave !== "WAVE") {
    throw new Error("Not a valid WAV file");
  }
  const byteRate = data.readUInt32LE(28) || 22050 * 2; // default fallback byteRate
  
  // Search for 'data' chunk anywhere in the buffer
  const dataIndex = data.indexOf(Buffer.from("data"));
  if (dataIndex !== -1 && dataIndex + 8 <= data.length) {
    const chunkSize = data.readUInt32LE(dataIndex + 4);
    if (chunkSize > 0 && chunkSize < data.length) {
      return chunkSize / byteRate;
    }
  }

  // Fallback to strict offset parsing
  let offset = 12;
  while (offset + 8 <= data.length) {
    const chunkId = data.toString("ascii", offset, offset + 4);
    const chunkSize = data.readUInt32LE(offset + 4);
    if (chunkId === "data") {
      return byteRate > 0 ? chunkSize / byteRate : 0;
    }
    offset += 8 + chunkSize;
  }

  // Final fallback based on file size
  return (data.length - 44) / byteRate;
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

async function generateGeminiTts(text: string, outputPath: string, voiceDirection?: string): Promise<void> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");

  const model = process.env.GEMINI_TTS_MODEL || "gemini-2.5-flash-preview-tts";
  const voice = process.env.GEMINI_TTS_VOICE || "Kore";
  const timeoutMs = Number(process.env.GEMINI_TTS_TIMEOUT_MS || 60000);
  const prompt = voiceDirection
    ? `${voiceDirection}\n\nRead this narration exactly as written:\n${text}`
    : `Read this narration exactly as written:\n${text}`;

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

function finalizeNarration(outputPath: string, engine: string): PiperResult {
  const stats = fs.statSync(outputPath);
  if (!stats.size || stats.size < 1000) {
    fs.rmSync(outputPath, { force: true });
    throw new Error(`${engine} produced an empty or invalid audio file`);
  }
  const duration = readWavDuration(outputPath);
  if (!duration || duration <= 0) {
    fs.rmSync(outputPath, { force: true });
    throw new Error(`${engine} produced an audio file with invalid duration`);
  }
  console.log(`[${engine}] audio created:`, outputPath, "size:", stats.size, "duration:", duration);
  return { wavPath: outputPath, duration };
}

async function runPiper(text: string, outputPath: string): Promise<void> {
  const modelPath = path.join(PIPER_VOICE_DIR, `${PIPER_MODEL}.onnx`);
  const configPath = path.join(PIPER_VOICE_DIR, `${PIPER_MODEL}.onnx.json`);
  if (!fs.existsSync(modelPath) || !fs.existsSync(configPath)) {
    throw new Error(`Piper voice model not found at ${PIPER_VOICE_DIR}/${PIPER_MODEL}`);
  }

  const inputPath = `${outputPath}.input.txt`;
  fs.writeFileSync(inputPath, text, "utf-8");
  const args = [PIPER_SCRIPT, PIPER_MODULE, "--model", modelPath, "--config", configPath, "--input_file", inputPath, "--output_file", outputPath];
  const timeoutMs = Number(process.env.PIPER_TIMEOUT_MS || 90000);

  await new Promise<void>((resolve, reject) => {
    execFile(PIPER_BINARY, args, { timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 }, (error, _stdout, stderr) => {
      try { fs.rmSync(inputPath, { force: true }); } catch {}
      if (error) {
        try { fs.rmSync(outputPath, { force: true }); } catch {}
        const detail = (stderr || "").trim().split("\n").slice(-3).join(" ");
        reject(new Error(`Piper synthesis failed: ${error.message}${detail ? ` (${detail})` : ""}`));
        return;
      }
      resolve();
    });
  });
}

export async function generateNarration(text: string, outputDir: string, voiceDirection?: string): Promise<PiperResult> {
  fs.mkdirSync(outputDir, { recursive: true });
  const outputPath = path.join(outputDir, `narration-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.wav`);

  let piperError: Error | null = null;
  try {
    console.log("[piper] generating narration, length:", text.length);
    await runPiper(text, outputPath);
    return finalizeNarration(outputPath, "piper");
  } catch (error) {
    piperError = error instanceof Error ? error : new Error(String(error));
    console.warn("[piper] narration failed:", piperError.message);
  }

  if (process.env.GEMINI_API_KEY) {
    try {
      console.log("[piper] falling back to Gemini TTS");
      await generateGeminiTts(text, outputPath, voiceDirection);
      return finalizeNarration(outputPath, "gemini-tts");
    } catch (error) {
      const geminiError = error instanceof Error ? error.message : String(error);
      throw new Error(`Narration failed. Piper: ${piperError.message}. Gemini TTS: ${geminiError}`);
    }
  }

  throw new Error(`Narration failed and no fallback is configured. Piper: ${piperError.message}`);
}
