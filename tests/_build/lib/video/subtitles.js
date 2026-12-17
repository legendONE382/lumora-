"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildSubtitleEntries = buildSubtitleEntries;
exports.generateSrt = generateSrt;
exports.getSubtitlePath = getSubtitlePath;
const node_path_1 = __importDefault(require("node:path"));
const node_fs_1 = __importDefault(require("node:fs"));
function escapeSrtText(text) {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}
function formatSrtTime(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 1000);
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}
function splitIntoLines(text, maxWordsPerLine = 6, maxLines = 2) {
    const words = text.split(/\s+/).filter(Boolean);
    if (!words.length)
        return [""];
    if (words.length <= maxWordsPerLine) {
        return [text];
    }
    const lines = [];
    let currentLine = [];
    for (const word of words) {
        currentLine.push(word);
        if (currentLine.length >= maxWordsPerLine) {
            lines.push(currentLine.join(" "));
            currentLine = [];
        }
    }
    if (currentLine.length) {
        lines.push(currentLine.join(" "));
    }
    if (lines.length > maxLines) {
        return [lines.slice(0, maxLines).join(" "), lines.slice(maxLines).join(" ")];
    }
    return lines;
}
function chunkNarration(text, maxWordsPerChunk = 8) {
    const words = text.split(/\s+/).filter(Boolean);
    if (!words.length)
        return [];
    const chunks = [];
    let current = [];
    for (const word of words) {
        current.push(word);
        if (current.length >= maxWordsPerChunk) {
            chunks.push(current.join(" "));
            current = [];
        }
    }
    if (current.length) {
        chunks.push(current.join(" "));
    }
    return chunks;
}
function buildSubtitleEntries(scenes) {
    const entries = [];
    let currentTime = 0;
    for (const scene of scenes) {
        const narration = (scene.narration || "").trim();
        if (!narration) {
            currentTime += scene.duration;
            continue;
        }
        const chunks = chunkNarration(narration, 8);
        if (!chunks.length) {
            currentTime += scene.duration;
            continue;
        }
        const chunkDuration = scene.duration / chunks.length;
        for (let i = 0; i < chunks.length; i++) {
            const lines = splitIntoLines(chunks[i], 6, 2);
            const subtitleText = lines.join("\n");
            const start = currentTime + i * chunkDuration;
            const end = start + chunkDuration;
            entries.push({
                index: entries.length + 1,
                start,
                end,
                text: subtitleText,
            });
        }
        currentTime += scene.duration;
    }
    return entries;
}
function generateSrt(scenes, outputPath) {
    const entries = buildSubtitleEntries(scenes);
    const srtContent = entries
        .map((entry) => {
        return `${entry.index}\n${formatSrtTime(entry.start)} --> ${formatSrtTime(entry.end)}\n${escapeSrtText(entry.text)}\n`;
    })
        .join("\n");
    node_fs_1.default.writeFileSync(outputPath, srtContent, "utf-8");
    console.log(`[subtitles] generated ${entries.length} entries: ${outputPath}`);
    return outputPath;
}
function getSubtitlePath(projectDir) {
    return node_path_1.default.join(projectDir, "subtitles.srt");
}
