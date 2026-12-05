import path from "node:path";
import fs from "node:fs";
import { Scene } from "@/types";
import { getPresetConfig } from "@/lib/editing/presets";

export interface CaptionEntry {
  start: number;
  end: number;
  text: string;
  words: Array<{ word: string; start: number; end: number }>;
}

function chunkWords(words: string[], maxPerChunk: number = 3): string[][] {
  const chunks: string[][] = [];
  let current: string[] = [];
  for (const w of words) {
    current.push(w);
    if (current.length >= maxPerChunk) {
      chunks.push(current);
      current = [];
    }
  }
  if (current.length) chunks.push(current);
  return chunks;
}

export function buildCaptionEntries(scenes: Scene[]): CaptionEntry[] {
  const entries: CaptionEntry[] = [];
  let currentTime = 0;

  for (const scene of scenes) {
    const narration = (scene.narration || "").trim();
    if (!narration) {
      currentTime += scene.duration;
      continue;
    }

    const words = narration.split(/\s+/).filter(Boolean);
    if (!words.length) {
      currentTime += scene.duration;
      continue;
    }

    const chunks = chunkWords(words, 3);
    const chunkDuration = scene.duration / chunks.length;
    for (let i = 0; i < chunks.length; i++) {
      const start = currentTime + i * chunkDuration;
      const end = start + chunkDuration;
      const chunkWordsArr = chunks[i];
      const wordDuration = chunkDuration / chunkWordsArr.length;
      const wordList = chunkWordsArr.map((w, j) => ({
        word: w,
        start: start + j * wordDuration,
        end: start + (j + 1) * wordDuration,
      }));
      entries.push({
        start,
        end,
        text: chunkWordsArr.join(" "),
        words: wordList,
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
  switch (config.id) {
    case "dark-cinematic-documentary":
      return { name: "Caption", font: "DejaVu Serif", size: config.fontSize, primary: "&HFFFFFF", outline: "&H000000", shadow: "&H400000", align: 2, marginV: 60 };
    case "luxury-commercial":
      return { name: "Caption", font: "DejaVu Serif", size: config.fontSize, primary: "&HFFFFFF", outline: "&H000000", shadow: "&H200000", align: 2, marginV: 70 };
    case "high-energy-motivational":
      return { name: "Caption", font: "DejaVu Sans Bold", size: config.fontSize, primary: "&H00FFFF", outline: "&H000000", shadow: "&H800000", align: 2, marginV: 50 };
    case "modern-explainer":
      return { name: "Caption", font: "DejaVu Sans", size: config.fontSize, primary: "&HFFFFFF", outline: "&H000000", shadow: "&H400000", align: 2, marginV: 60 };
    default:
      return { name: "Caption", font: "DejaVu Sans Bold", size: config.fontSize, primary: "&HFFFFFF", outline: "&H000000", shadow: "&H400000", align: 2, marginV: 60 };
  }
}

export function generateAss(scenes: Scene[], outputPath: string, preset: string | undefined): string {
  const entries = buildCaptionEntries(scenes);
  const style = presetStyle(preset);
  const { font, size, primary, outline, shadow, align, marginV } = style;

  const styleLine = "Style: " + style.name + "," + font + "," + size + "," + primary + ",&H000000FF," + outline + ",&H00000000,-1,0,0,0,100,100,0,0,1,2,0," + align + ",30,30," + marginV + ",1";

  const header = [
    "[Script Info]",
    "Title: Lumora Captions",
    "ScriptType: v4.00+",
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
    const karaoke = entry.words
      .map((w) => {
        const durCs = Math.max(1, Math.floor((w.end - w.start) * 100));
        return "{\\k" + durCs + "}" + escapeAss(w.word);
      })
      .join(" ");

    const start = assTime(entry.start);
    const end = assTime(entry.end);
    lines.push("Dialogue: 0," + start + "," + end + "," + style.name + ",,0,0,0,," + karaoke);
  }

  const content = header + "\n" + lines.join("\n") + "\n";
  fs.writeFileSync(outputPath, content, "utf-8");
  console.log("[captions] generated " + entries.length + " ASS entries: " + outputPath);
  return outputPath;
}

export function getAssPath(projectDir: string): string {
  return path.join(projectDir, "captions.ass");
}
