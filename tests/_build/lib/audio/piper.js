"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateNarration = generateNarration;
const node_child_process_1 = require("node:child_process");
const node_path_1 = __importDefault(require("node:path"));
const node_fs_1 = __importDefault(require("node:fs"));
const PIPER_VOICE_DIR = process.env.PIPER_VOICE_DIR || node_path_1.default.join(process.cwd(), "voices");
const PIPER_MODEL = process.env.PIPER_MODEL || "en_US-amy-medium";
const PIPER_BINARY = process.env.PIPER_BINARY || (process.platform === "win32" ? "python" : "python3");
const PIPER_SCRIPT = process.env.PIPER_SCRIPT || "-m";
const PIPER_MODULE = process.env.PIPER_MODULE || "piper";
function readWavDuration(filePath) {
    const data = node_fs_1.default.readFileSync(filePath);
    if (data.length < 44)
        throw new Error("WAV file too small");
    const riff = data.toString("ascii", 0, 4);
    const wave = data.toString("ascii", 8, 12);
    if (riff !== "RIFF" || wave !== "WAVE") {
        throw new Error("Not a valid WAV file");
    }
    const byteRate = data.readUInt32LE(28);
    let offset = 12;
    while (offset + 8 <= data.length) {
        const chunkId = data.toString("ascii", offset, offset + 4);
        const chunkSize = data.readUInt32LE(offset + 4);
        if (chunkId === "data") {
            return byteRate > 0 ? chunkSize / byteRate : 0;
        }
        offset += 8 + chunkSize;
    }
    throw new Error("No data chunk in WAV file");
}
async function generateNarration(text, outputDir) {
    const modelPath = node_path_1.default.join(PIPER_VOICE_DIR, `${PIPER_MODEL}.onnx`);
    const configPath = node_path_1.default.join(PIPER_VOICE_DIR, `${PIPER_MODEL}.onnx.json`);
    if (!node_fs_1.default.existsSync(modelPath) || !node_fs_1.default.existsSync(configPath)) {
        throw new Error(`Piper voice model not found at ${PIPER_VOICE_DIR}/${PIPER_MODEL}`);
    }
    node_fs_1.default.mkdirSync(outputDir, { recursive: true });
    const outputPath = node_path_1.default.join(outputDir, `narration-${Date.now()}.wav`);
    const inputPath = node_path_1.default.join(outputDir, `piper-input-${Date.now()}.txt`);
    node_fs_1.default.writeFileSync(inputPath, text, "utf-8");
    const args = [PIPER_SCRIPT, PIPER_MODULE, "--model", modelPath, "--config", configPath, "--input_file", inputPath, "--output_file", outputPath];
    console.log("[piper] generating narration, length:", text.length);
    const startTime = Date.now();
    await new Promise((resolve, reject) => {
        const child = (0, node_child_process_1.execFile)(PIPER_BINARY, args, (error, stdout, stderr) => {
            try {
                node_fs_1.default.rmSync(inputPath, { force: true });
            }
            catch { }
            if (error) {
                console.error("[piper] synthesis failed:", error.message, stderr);
                return reject(new Error(`Piper synthesis failed: ${error.message}`));
            }
            resolve();
        });
    });
    const stats = node_fs_1.default.statSync(outputPath);
    if (!stats.size || stats.size < 1000) {
        node_fs_1.default.rmSync(outputPath, { force: true });
        throw new Error("Piper produced an empty or invalid audio file");
    }
    const duration = readWavDuration(outputPath);
    if (!duration || duration <= 0) {
        node_fs_1.default.rmSync(outputPath, { force: true });
        throw new Error("Piper produced an audio file with invalid duration");
    }
    console.log("[piper] audio created:", outputPath, "size:", stats.size, "duration:", duration);
    return { wavPath: outputPath, duration };
}
