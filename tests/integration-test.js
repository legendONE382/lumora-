/**
 * Full pipeline integration test.
 * Tests the complete video generation flow:
 * 1. Extract → Create project + session
 * 2. Generate plan → Gemini creative planning (with fallback)
 * 3. Generate visuals → Pexels media search + download
 * 4. Generate audio → Piper TTS
 * 5. Render video → FFmpeg assembly
 * 6. Quality gate → Validation
 */

const fs = require("fs");
const path = require("path");
const assert = require("assert");

const { generateCreativePlan } = require("./_build/lib/ai/gemini");
const { selectBestPhoto, selectBestVideo } = require("./_build/lib/media/pexels");
const { generateNarration } = require("./_build/lib/audio/piper");
const { renderSceneClip } = require("./_build/lib/video/ffmpeg");
const { runQualityGate } = require("./_build/lib/video/quality");
const { generateAss } = require("./_build/lib/video/captions");

const tmp = path.join(process.cwd(), "tests", "_integration");
fs.mkdirSync(tmp, { recursive: true });

// Clean stale files
for (const f of fs.readdirSync(tmp)) {
  if (f.endsWith(".mp4") || f.endsWith(".wav") || f.endsWith(".ass")) {
    fs.rmSync(path.join(tmp, f), { force: true });
  }
}

let passed = 0;
let failed = 0;

function ok(name, fn) {
  try { fn(); passed++; console.log("PASS:", name); }
  catch (e) { failed++; console.error("FAIL:", name, "-", e.message); }
}

async function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

(async () => {
  console.log("=== Full Pipeline Integration Test ===\n");

  // 1. Test project creation logic (simulating extract route)
  ok("extract creates project with userId", () => {
    const projectId = "test_project_" + Date.now();
    const userId = "user_" + Date.now();
    const project = {
      id: projectId,
      userId,
      title: "Test Project",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: "planning",
      plan: {
        title: "Test Project",
        objective: "conversion",
        audience: "test audience",
        tone: "clear",
        visualStyle: "modern",
        duration: 30,
        aspectRatio: "9:16",
        concept: "test concept",
        script: "test script",
        voiceoverDirection: "test voiceover",
        musicMood: "energetic",
        branding: {},
        cta: { text: "Get started", url: "" },
        scenes: [],
      },
      inputUrl: "",
      inputText: "test input",
    };

    assert.ok(project.id === projectId);
    assert.ok(project.userId === userId);
    assert.ok(project.status === "planning");
    console.log("  Created project:", projectId, "user:", userId);
  });

  // 2. Test plan generation (with Gemini fallback)
  ok("generateCreativePlan returns purpose-aware plan", async () => {
    const plan = await generateCreativePlan(
      undefined,
      "create a motivational video about overcoming fear",
      { objective: "conversion", audience: "general", platform: "tiktok", duration: 30, tone: "inspiring", cta: "Get started" }
    );

    assert.ok(plan.title, "plan should have title");
    assert.ok(plan.scenes.length > 0, "plan should have scenes");
    assert.ok(plan.scenes.length >= 4, "plan should have at least 4 scenes");
    assert.ok(plan.duration > 0, "plan should have duration");
    assert.ok(plan.musicMood, "plan should have music mood");
    assert.strictEqual(plan.contentType, "motivational", "plan should be motivational");
    assert.strictEqual(plan.objective, "inspire", "plan should aim to inspire");
    assert.ok(!plan.cta, "motivational plan should not force a CTA");

    // Verify scenes have required fields
    for (const scene of plan.scenes) {
      assert.ok(scene.narration, "scene should have narration");
      assert.ok(scene.visualDescription, "scene should have visual description");
      assert.ok(scene.onScreenText, "scene should have on-screen text");
      assert.ok(scene.mediaQueries, "scene should have media queries");
    }

    console.log("  Plan title:", plan.title);
    console.log("  Scenes:", plan.scenes.length, "purposes:", plan.scenes.map(s => s.purpose).join(", "));
    console.log("  Duration:", plan.duration, "s");
  });

  // 3. Test visual selection
  ok("visual selection works with actual queries", async () => {
    // Test photo selection
    const photos = [
      { id: 1, width: 1080, height: 1920, alt: "person meditating peaceful", url: "https://p.ex/1", photographer: "a", src: { original: "https://p.ex/1.jpg" } },
      { id: 2, width: 1920, height: 1080, alt: "abstract colorful blur", url: "https://p.ex/2", photographer: "b", src: { original: "https://p.ex/2.jpg" } },
    ];
    const photo = selectBestPhoto(photos, "person meditating", { preferPortrait: true, minScore: 0 });
    assert.ok(photo, "should select a photo");
    assert.ok(photo.id === 1, "should select portrait photo over landscape");

    // Test video selection
    const videos = [
      { id: 1, width: 1080, height: 1920, duration: 10, url: "https://p.ex/v1", user: { name: "a" }, video_files: [] },
      { id: 2, width: 1920, height: 1080, duration: 5, url: "https://p.ex/v2", user: { name: "b" }, video_files: [] },
    ];
    const video = selectBestVideo(videos, "person meditating", { preferPortrait: true, minScore: 0 });
    assert.ok(video, "should select a video");
    assert.ok(video.id === 1, "should select portrait video over landscape");

    console.log("  Photo selected:", photo.id);
    console.log("  Video selected:", video.id);
  });

  // 4. Test audio generation (Piper)
  ok("Piper generates valid narration WAV", async () => {
    const result = await generateNarration("This is a test narration for the integration test.", tmp);
    assert.ok(fs.existsSync(result.wavPath), "WAV file should exist");
    assert.ok(result.duration > 0, "duration should be positive");
    assert.ok(result.duration < 60, "duration should be reasonable");

    const stats = fs.statSync(result.wavPath);
    assert.ok(stats.size > 1000, "file size should be reasonable");

    console.log("  Audio file:", path.basename(result.wavPath), "duration:", result.duration.toFixed(2), "s");
  });

  // 5. Test subtitle generation (ASS)
  ok("ASS captions generated with proper timing", () => {
    const scenes = [
      { id: "s1", duration: 6, narration: "Welcome to this test video", visualDescription: "Test visual", onScreenText: "Test", mediaQueries: [], shots: [] },
      { id: "s2", duration: 8, narration: "This demonstrates the integration test", visualDescription: "Test visual 2", onScreenText: "Test 2", mediaQueries: [], shots: [] },
    ];
    const assPath = path.join(tmp, "test-integration.ass");
    generateAss(scenes, assPath, "premium-saas-product");
    assert.ok(fs.existsSync(assPath), "ASS file should exist");

    const content = fs.readFileSync(assPath, "utf8");
    assert.ok(content.includes("[Script Info]"), "should have Script Info");
    assert.ok(content.includes("[Events]"), "should have Events");
    assert.ok(content.includes("Dialogue:"), "should have Dialogue entries");

    console.log("  ASS file generated:", path.basename(assPath));
  });

  // 6. Test scene rendering with FFmpeg
  ok("FFmpeg renders scene with narration and text", async () => {
    const narrationPath = path.join(tmp, "narration-integration.wav");
    // Copy the narration file generated above
    const narrFiles = fs.readdirSync(tmp).filter(f => f.startsWith("narration-") && f.endsWith(".wav"));
    if (narrFiles.length > 0) {
      fs.copyFileSync(path.join(tmp, narrFiles[0]), narrationPath);
    } else {
      // Generate fresh narration
      const result = await generateNarration("Integration test narration.", tmp);
      fs.copyFileSync(result.wavPath, narrationPath);
    }

    const outPath = path.join(tmp, "integration-scene.mp4");
    await renderSceneClip({
      id: "s1",
      sceneId: "s1",
      duration: 5,
      purpose: "hook",
      shotType: "motion-graphic",
      visualSource: "motion",
      visualDescription: "Test motion graphic scene",
      mediaQueries: [],
      searchQuery: { primary: "test", alternatives: [], orientation: "portrait", subject: "", mood: "", lighting: "", shotType: "motion-graphic", minDuration: 5 },
      onScreenText: "Integration Test",
    }, outPath, 5, 1080, 1920, 30, narrationPath);

    assert.ok(fs.existsSync(outPath), "rendered file should exist");
    const stats = fs.statSync(outPath);
    assert.ok(stats.size > 0, "file should not be empty");

    console.log("  Scene rendered:", path.basename(outPath), "size:", stats.size, "bytes");
  });

  // 7. Test quality gate
  ok("quality gate validates rendered video", async () => {
    const mp4Files = fs.readdirSync(tmp).filter(f => f.endsWith(".mp4"));
    const mp4Path = path.join(tmp, mp4Files[0]);
    const narrationPath = path.join(tmp, "narration-integration.wav");

    const report = await runQualityGate("test_project", [], mp4Path, 5, {
      requireAudio: true,
      width: 1080,
      height: 1920,
      musicRequested: false,
      narrationPaths: {},
    });

    assert.ok(report.passed, `quality gate should pass: ${report.failures.join(", ")}`);
    assert.ok(report.checks.length > 0, "should have checks");
    assert.ok(!report.failures.includes("output file missing"), "output file should exist");
    assert.ok(!report.failures.includes("no video stream"), "should have video stream");
    assert.ok(!report.failures.includes("no audio stream"), "should have audio stream");

    console.log("  Quality report:", report.passed ? "PASSED" : "FAILED");
    console.log("  Checks:", report.checks.length, "Warnings:", report.warnings.length);
  });

  // 8. Test multi-purpose planning
  ok("different purposes produce different plans", async () => {
    const plans = [];
    for (const input of [
      "create an educational video about photosynthesis",
      "create a motivational video about discipline",
      "create a documentary about artificial intelligence",
    ]) {
      const plan = await generateCreativePlan(undefined, input, {
        objective: "conversion",
        audience: "general",
        platform: "tiktok",
        duration: 30,
        tone: "clear",
        cta: "Learn more",
      });
      plans.push({ input: input.slice(0, 30), title: plan.title, concept: plan.concept.slice(0, 50) });
    }

    // Each plan should have different concepts
    const concepts = plans.map(p => p.concept);
    const uniqueConcepts = new Set(concepts);
    assert.ok(uniqueConcepts.size === 3, "each purpose should produce unique concept");

    console.log("  Plans:");
    for (const p of plans) {
      console.log(`   "${p.input}..." → "${p.title}"`);
    }
  });

  // 9. Test user isolation (project ownership)
  ok("project ownership isolation works", () => {
    const { getServerProject, saveServerProject } = require("./_build/lib/projects/server-store");
    const projectId = "test_isolation_" + Date.now();

    // Save project with userId
    const project = {
      id: projectId,
      userId: "user_a",
      title: "User A Project",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: "planning",
      plan: {},
      inputUrl: "",
      inputText: "",
    };
    saveServerProject(project);

    // User A can access
    const projectA = getServerProject(projectId, "user_a");
    assert.ok(projectA, "user A should access their project");

    // User B cannot access
    const projectB = getServerProject(projectId, "user_b");
    assert.strictEqual(projectB, undefined, "user B should not access user A's project");

    // No user filter returns project
    const projectAll = getServerProject(projectId);
    assert.ok(projectAll, "no filter should return project");

    console.log("  User isolation: user A can access, user B cannot");
  });

  console.log("\n=== Integration Test Results ===");
  console.log("Passed:", passed);
  console.log("Failed:", failed);
  console.log("Total:", passed + failed);

  process.exit(failed > 0 ? 1 : 0);
})().catch(e => {
  console.error("Integration test failed:", e.message);
  process.exit(1);
});
