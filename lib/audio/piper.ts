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

export async function generateNarration(text: string, outputDir: string): Promise<PiperResult> {
  const modelPath = path.join(PIPER_VOICE_DIR, `${PIPER_MODEL}.onnx`);
  const configPath = path.join(PIPER_VOICE_DIR, `${PIPER_MODEL}.onnx.json`);

  if (!fs.existsSync(modelPath) || !fs.existsSync(configPath)) {
    throw new Error(`Piper voice model not found at ${PIPER_VOICE_DIR}/${PIPER_MODEL}`);
  }

  fs.mkdirSync(outputDir, { recursive: true });
  const outputPath = path.join(outputDir, `narration-${Date.now()}.wav`);
  const inputPath = path.join(outputDir, `piper-input-${Date.now()}.txt`);
  fs.writeFileSync(inputPath, text, "utf-8");

  const args = [PIPER_SCRIPT, PIPER_MODULE, "--model", modelPath, "--config", configPath, "--input_file", inputPath, "--output_file", outputPath];

  console.log("[piper] generating narration, length:", text.length);
  const startTime = Date.now();

  await new Promise<void>((resolve, reject) => {
    const child = execFile(PIPER_BINARY, args, (error, stdout, stderr) => {
      try { fs.rmSync(inputPath, { force: true }); } catch {}
      if (error) {
        console.error("[piper] synthesis failed:", error.message, stderr);
        return reject(new Error(`Piper synthesis failed: ${error.message}`));
      }
      resolve();
    });
  });

  const stats = fs.statSync(outputPath);

  if (!stats.size || stats.size < 1000) {
    fs.rmSync(outputPath, { force: true });
    throw new Error("Piper produced an empty or invalid audio file");
  }

  const duration = readWavDuration(outputPath);
  if (!duration || duration <= 0) {
    fs.rmSync(outputPath, { force: true });
    throw new Error("Piper produced an audio file with invalid duration");
  }

  console.log("[piper] audio created:", outputPath, "size:", stats.size, "duration:", duration);
  return { wavPath: outputPath, duration };
}
