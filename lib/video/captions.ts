import path from "node:path";
import fs from "node:fs";
import { NarrationAsset, Scene } from "@/types";
import { getPresetConfig } from "@/lib/editing/presets";

export interface CaptionEntry {
  start: number;
  end: number;
  text: string;
  words: Array<{ word: string; start: number; end: number }>;
}

function chunkWords(words: string[], maxPerChunk: number = 4): string[][] {
  const chunks: string[][] = [];
  let current: string[] = [];
  for (const word of words) {
    current.push(word);
    if (current.length >= maxPerChunk || /[.!?]$/.test(word)) {
      chunks.push(current);
      current = [];
    }
  }
  if (current.length) chunks.push(current);
  return chunks;
}

function wordsForWindow(text: string, start: number, end: number): Array<{ word: string; start: number; end: number }> {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  // Sentence boundaries are exact from Piper. Word boundaries within a
  // sentence are proportional estimates, not invented scene timestamps.
  const weights = words.map((word) => Math.max(1, word.replace(/[^A-Za-z0-9']/g, "").length));
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0) || words.length;
  let cursor = start;
  return words.map((word, index) => {
    const duration = ((end - start) * weights[index]) / totalWeight;
    const entry = { word, start: cursor, end: index === words.length - 1 ? end : cursor + duration };
    cursor += duration;
    return entry;
  });
}

function entriesFromWindow(text: string, start: number, end: number, maxPerChunk: number): CaptionEntry[] {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks = chunkWords(words, maxPerChunk);
  if (!chunks.length) return [];
  const weights = chunks.map((chunk) => chunk.join(" ").length);
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0) || chunks.length;
  let cursor = start;
  return chunks.map((chunk, index) => {
    const duration = ((end - start) * weights[index]) / totalWeight;
    const chunkStart = cursor;
    const chunkEnd = index === chunks.length - 1 ? end : cursor + duration;
    cursor += duration;
    return {
      start: chunkStart,
      end: chunkEnd,
      text: chunk.join(" "),
      words: wordsForWindow(chunk.join(" "), chunkStart, chunkEnd),
    };
  });
}

export function buildCaptionEntries(scenes: Scene[], narration?: NarrationAsset): CaptionEntry[] {
  const entries: CaptionEntry[] = [];
  let currentTime = 0;
  const timingById = new Map((narration?.scenes || []).map((timing) => [timing.sceneId, timing]));

  for (const scene of scenes) {
    const spoken = (scene.speechNarration || scene.narration || "").trim();
    const timing = timingById.get(scene.id);
    if (!spoken || scene.captionStyle === "none") {
      currentTime += scene.duration;
      continue;
    }

    if (timing && timing.sentences.length > 0) {
      for (const sentence of timing.sentences) {
        entries.push(...entriesFromWindow(sentence.text, sentence.start, sentence.end, 4));
      }
      currentTime = timing.end;
      continue;
    }

    if (timing) {
      // Gemini TTS returns accurate scene boundaries but no sentence alignment.
      entries.push(...entriesFromWindow(spoken, timing.start, timing.end, 4));
      currentTime = timing.end;
      continue;
    }

    const words = spoken.split(/\s+/).filter(Boolean);
    const chunks = chunkWords(words, 4);
    const speechDuration = scene.audioDuration && scene.audioDuration > 0
      ? Math.min(scene.duration, scene.audioDuration + 0.15)
      : scene.duration;
    const chunkDuration = speechDuration / chunks.length;
    for (let i = 0; i < chunks.length; i++) {
      const start = currentTime + i * chunkDuration;
      const end = start + chunkDuration;
      entries.push({
        start,
        end,
        text: chunks[i].join(" "),
        words: wordsForWindow(chunks[i].join(" "), start, end),
      });
    }
    currentTime += scene.duration;
  }

  return entries;
}

function assTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const cs = Math.floor((seconds % 1) * 100);
  return h + ":" + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0") + "." + String(cs).padStart(2, "0");
}

function escapeAss(text: string): string {
  return text.replace(/[{}]/g, "").replace(/\\/g, "\\\\");
}

function presetStyle(preset: string | undefined): { name: string; font: string; size: number; primary: string; outline: string; shadow: string; align: number; marginV: number } {
  const config = getPresetConfig(preset);
  // Preset sizes are authored against a 1080x1920 canvas.
  const size = Math.round(config.fontSize * 1.8);
  switch (config.id) {
    case "dark-cinematic-documentary":
      return { name: "Caption", font: "DejaVu Serif", size, primary: "&HFFFFFF", outline: "&H000000", shadow: "&H400000", align: 2, marginV: 130 };
    case "luxury-commercial":
      return { name: "Caption", font: "DejaVu Serif", size, primary: "&HFFFFFF", outline: "&H000000", shadow: "&H200000", align: 2, marginV: 140 };
    case "high-energy-motivational":
      return { name: "Caption", font: "DejaVu Sans Bold", size, primary: "&H00FFFF", outline: "&H000000", shadow: "&H800000", align: 2, marginV: 120 };
    case "modern-explainer":
      return { name: "Caption", font: "DejaVu Sans", size, primary: "&HFFFFFF", outline: "&H000000", shadow: "&H400000", align: 2, marginV: 130 };
    default:
      return { name: "Caption", font: "DejaVu Sans Bold", size, primary: "&HFFFFFF", outline: "&H000000", shadow: "&H400000", align: 2, marginV: 130 };
  }
}

export function generateAss(scenes: Scene[], outputPath: string, preset: string | undefined, narration?: NarrationAsset): string {
  const entries = buildCaptionEntries(scenes, narration);
  const style = presetStyle(preset);
  const { font, size, primary, outline, shadow, align, marginV } = style;

  const styleLine = "Style: " + style.name + "," + font + "," + size + "," + primary + ",&H00FFFFFF," + outline + ",&H00000000,-1,0,0,0,100,100,0,0,1,3,0," + align + ",60,60," + marginV + ",1";

  const header = [
    "[Script Info]",
    "Title: Lumora Captions",
    "ScriptType: v4.00+",
    "PlayResX: 1080",
    "PlayResY: 1920",
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    styleLine,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ].join("\n");

  const lines: string[] = [];
  for (const entry of entries) {
    lines.push("Dialogue: 0," + assTime(entry.start) + "," + assTime(entry.end) + "," + style.name + ",,0,0,0,," + escapeAss(entry.text));
  }

  const content = header + "\n" + lines.join("\n") + "\n";
  fs.writeFileSync(outputPath, content, "utf-8");
  console.log("[captions] generated " + entries.length + " ASS entries: " + outputPath);
  return outputPath;
}

export function getAssPath(projectDir: string): string {
  return path.join(projectDir, "captions.ass");
}
