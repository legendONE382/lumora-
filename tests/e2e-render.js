const fs = require("fs");
const path = require("path");
const { generateNarration } = require("./_build/lib/audio/piper");
const { renderSceneClip } = require("./_build/lib/video/ffmpeg");
const { runFfprobe } = require("./_build/lib/video/ffmpeg");

const tmp = path.join(process.cwd(), "tests", "_e2e");
fs.mkdirSync(tmp, { recursive: true });

(async () => {
  // Clean stale files
  for (const f of fs.readdirSync(tmp)) {
    if (f.endsWith(".mp4") || f.endsWith(".wav")) fs.rmSync(path.join(tmp, f), { force: true });
  }

  // 1. Generate narration
  const nar = await generateNarration("Meet CareerAI. It helps you find the right job faster.", tmp);
  console.log("narration:", path.basename(nar.wavPath), "duration:", nar.duration.toFixed(2), "s");

  // 2. Render a single motion-graphic scene with narration
  const sceneDir = path.join(tmp, "scene-1");
  fs.mkdirSync(sceneDir, { recursive: true });
  const out = path.join(tmp, "rendered-scene.mp4");
  await renderSceneClip({
    id: "s1", sceneId: "s1", duration: 6, purpose: "hook", shotType: "motion-graphic",
    visualSource: "motion", visualDescription: "Bold animated title card",
    mediaQueries: [], searchQuery: { primary: "product launch", alternatives: [], orientation: "portrait", subject: "", mood: "", lighting: "", shotType: "motion-graphic", minDuration: 6 },
    onScreenText: "CareerAI",
  }, out, 6, 1080, 1920, 30, nar.wavPath);

  const stats = fs.statSync(out);
  console.log("rendered:", path.basename(out), "size:", stats.size, "bytes");

  // 3. Validate with ffprobe
  const probe = await runFfprobe(["-v", "error", "-show_format", "-show_streams", "-of", "json", out]);
  const streams = probe.streams || [];
  const video = streams.find(s => s.codec_type === "video");
  const audio = streams.find(s => s.codec_type === "audio");
  const format = probe.format || {};
  console.log("video:", video ? `${video.codec_name} ${video.width}x${video.height}` : "MISSING");
  console.log("audio:", audio ? audio.codec_name : "MISSING");
  console.log("duration:", format.duration, "size:", format.size);

  if (!video || !audio) throw new Error("missing stream");
  if (video.width !== 1080 || video.height !== 1920) throw new Error("wrong resolution");
  const dur = parseFloat(format.duration);
  if (dur <= 0 || Math.abs(dur - 6) > 3) throw new Error("bad duration " + dur);
  if (parseInt(format.size, 10) <= 0) throw new Error("empty file");

  console.log("E2E RENDER OK");
  process.exit(0);
})().catch(e => {
  console.error("E2E RENDER FAILED:", e.message);
  process.exit(1);
});
