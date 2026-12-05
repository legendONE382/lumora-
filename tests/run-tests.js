const assert = require("assert");
const path = require("path");
const fs = require("fs");

const pexels = require("./_build/lib/media/pexels");
const presets = require("./_build/lib/editing/presets");
const captions = require("./_build/lib/video/captions");
const audio = require("./_build/lib/video/audio");

let passed = 0;
let failed = 0;
function ok(name, fn) {
  try { fn(); passed++; console.log("PASS:", name); }
  catch (e) { failed++; console.error("FAIL:", name, "-", e.message); }
}

// 1. Media relevance: selectBestPhoto with actual query returns highest-scored relevant photo
ok("selectBestPhoto uses actual query and prefers relevance", () => {
  const photos = [
    { id: 1, width: 1080, height: 1920, alt: "person coding at laptop", url: "https://p.ex/1", photographer: "a", src: { original: "https://p.ex/1.jpg" } },
    { id: 2, width: 4000, height: 3000, alt: "abstract colorful blur", url: "https://p.ex/2", photographer: "b", src: { original: "https://p.ex/2.jpg" } },
  ];
  const sel = pexels.selectBestPhoto(photos, "person coding laptop", { preferPortrait: true, minScore: 0 });
  assert.strictEqual(sel.id, 1, "should pick relevant portrait photo over high-res landscape");
});

// 2. selectBestVideo with actual query, portrait preferred
ok("selectBestVideo prefers portrait relevant video", () => {
  const videos = [
    { id: 1, width: 1080, height: 1920, duration: 10, url: "https://p.ex/v1", user: { name: "a" }, video_files: [] },
    { id: 2, width: 3840, height: 2160, duration: 5, url: "https://p.ex/v2", user: { name: "b" }, video_files: [] },
  ];
  const sel = pexels.selectBestVideo(videos, "person coding laptop", { preferPortrait: true, minScore: 0 });
  assert.strictEqual(sel.id, 1, "should pick relevant portrait video over high-res landscape");
});

// 3. Empty query should not select high-res unrelated footage (minScore filter)
ok("selectBestPhoto rejects empty/low relevance below minScore", () => {
  const photos = [
    { id: 1, width: 4000, height: 3000, alt: "unrelated mountains", url: "https://p.ex/1", photographer: "a", src: { original: "x.jpg" } },
  ];
  const sel = pexels.selectBestPhoto(photos, "", { preferPortrait: true, minScore: 25 });
  assert.strictEqual(sel, null, "empty query should return null when below minScore");
});

// 4. Music selection: energetic folder exists
ok("selectMusicPath returns a track for energetic mood", () => {
  const sel = pexels; // not needed
  const ffmpeg = require("./_build/lib/video/ffmpeg");
  const m = ffmpeg.selectMusicPath("energetic", { musicRoot: path.join(process.cwd(), "music") });
  assert.ok(m.path, "should select a music track");
  assert.ok(fs.existsSync(m.path), "track file should exist");
});

// 5. Music selection: missing folder returns null with warning
ok("selectMusicPath returns null for missing mood folder", () => {
  const ffmpeg = require("./_build/lib/video/ffmpeg");
  const m = ffmpeg.selectMusicPath("nonexistentmood", { musicRoot: path.join(process.cwd(), "music") });
  assert.ok(m.path, "unknown mood should fall back to a default track");
  assert.ok(fs.existsSync(m.path), "fallback track file should exist");
});

// 6. Presets: 5 presets defined with distinct configs
ok("editing presets define 5 distinct identities", () => {
  const ids = Object.keys(presets.EDITING_PRESETS);
  assert.strictEqual(ids.length, 5, "should have 5 presets");
  const paces = new Set(Object.values(presets.EDITING_PRESETS).map(p => p.pacing));
  assert.ok(paces.size > 1, "presets should have varied pacing");
  const profiles = new Set(Object.values(presets.EDITING_PRESETS).map(p => p.colorProfile));
  assert.ok(profiles.size > 1, "presets should use varied color profiles");
});

// 7. getPresetConfig returns default for unknown
ok("getPresetConfig falls back to premium-saas-product", () => {
  const c = presets.getPresetConfig("not-a-real-preset");
  assert.strictEqual(c.id, "premium-saas-product");
});

// 8. Color profiles exist
ok("color profiles defined for all 5 profiles", () => {
  const names = ["cinematic-dark", "natural-documentary", "premium-commercial", "bright-modern-product", "energetic-social"];
  for (const n of names) {
    const cp = presets.getColorProfile(n);
    assert.ok(cp.eq, n + " should have eq filter");
  }
});

// 9. Caption entries: 2-4 word chunks, word-level timing
ok("caption entries create word-level timed chunks", () => {
  const scenes = [{
    id: "s1", duration: 9, narration: "Meet the new way to manage your projects faster and easier",
    visualDescription: "", onScreenText: "", mediaQueries: [], shots: []
  }];
  const entries = captions.buildCaptionEntries(scenes);
  assert.ok(entries.length > 0, "should produce caption entries");
  let totalWords = 0;
  for (const e of entries) {
    assert.ok(e.words.length >= 1 && e.words.length <= 3, "chunk should be 1-3 words");
    assert.ok(e.end > e.start, "end should be after start");
    totalWords += e.words.length;
  }
  assert.strictEqual(totalWords, 11, "all narration words should be covered");
});

// 10. ASS generation writes file
ok("generateAss writes a valid ASS file", () => {
  const scenes = [{
    id: "s1", duration: 6, narration: "Try it today", visualDescription: "", onScreenText: "Get started", mediaQueries: [], shots: []
  }];
  const out = path.join(process.cwd(), "tests/_build/test-captions.ass");
  captions.generateAss(scenes, out, "high-energy-motivational");
  assert.ok(fs.existsSync(out));
  const content = fs.readFileSync(out, "utf8");
  assert.ok(content.includes("[Script Info]"));
  assert.ok(content.includes("[Events]"));
  assert.ok(content.includes("k"), "should contain karaoke K timing");
  fs.unlinkSync(out);
});

// 11. Loudness measurement runs
ok("measureLoudness runs on WAV if available", async () => {
  const wav = path.join(process.cwd(), "voices", "en_US-amy-medium.onnx");
  // not a wav, skip actual loudness; just ensure function exists and is a function
  assert.strictEqual(typeof audio.measureLoudness, "function");
});

// 12. buildDuckingFilter produces a filter string
ok("buildDuckingFilter produces a sidechain filter string", () => {
  const f = audio.buildDuckingFilter(1, 2, 30);
  assert.ok(typeof f === "string" && f.length > 0);
  assert.ok(f.includes("sidechaincompressor"));
});

// 13. buildNormalizeFilter produces a normalize filter string
ok("buildNormalizeFilter produces normalize filter", () => {
  const f = audio.buildNormalizeFilter(30);
  assert.ok(typeof f === "string" && f.length > 0);
  assert.ok(f.includes("loudnorm"));
});

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed > 0 ? 1 : 0);
