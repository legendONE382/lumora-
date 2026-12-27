import { describe, expect, it } from "vitest";
import {
  buildFallbackPlan,
  buildVoicePerformance,
  normalizeVoicePerformance,
  classifyVideoRequest,
  looksLikePlanningReasoning,
  prepareSpokenNarration,
  resolveSpeechNarration,
  validateAndRepairPlan,
} from "../lib/ai/creative-planner";
import { buildCaptionEntries } from "../lib/video/captions";
import { resolvePiperLengthScale } from "../lib/audio/piper";
import { MUSIC_BED_VOLUME, buildMusicOnlyFilter, buildNarrationFilter, buildSceneAudioFilter } from "../lib/video/audio";
import type { NarrationAsset, Scene } from "../types";

function scene(overrides: Partial<Scene> = {}): Scene {
  return {
    id: "scene_1",
    duration: 6,
    purpose: "opening",
    shotType: "video",
    visualSource: "stock",
    narration: "The first sentence. The second sentence.",
    speechNarration: "The first sentence. The second sentence.",
    visualDescription: "A relevant shot",
    onScreenText: "First",
    mediaQueries: ["relevant shot"],
    ...overrides,
  };
}

describe("voice performance planning", () => {
  it("uses different performance directions for different genres", () => {
    const motivational = buildVoicePerformance("motivational");
    const documentary = buildVoicePerformance("documentary");
    const educational = buildVoicePerformance("educational");

    expect(motivational.performanceDirection).not.toBe(documentary.performanceDirection);
    expect(educational.performanceDirection).not.toBe(motivational.performanceDirection);
    expect(motivational.pace).toBe("measured");
    expect(documentary.energy).toBe("low");
    expect(educational.deliveryStyle).toMatch(/conversational/i);
  });

  it("attaches a structured voice performance and spoken narration to fallback plans", () => {
    const plan = buildFallbackPlan({ text: "A short motivational video about facing fear", contentType: "motivational" });
    expect(plan.voicePerformance?.voiceId).toBeTruthy();
    expect(plan.voicePerformance?.performanceDirection).toMatch(/warm|grounded|sincere/i);
    expect(plan.scenes.every((item) => typeof item.speechNarration === "string" && item.speechNarration.length > 0)).toBe(true);
  });

  it("uses the deployed voice model instead of a planner-supplied model name", () => {
    const configured = process.env.PIPER_MODEL || "en_US-libritts_r-medium";
    expect(normalizeVoicePerformance({ voiceId: "en_US-amy-medium" }, "motivational").voiceId).toBe(configured);
  });
});

describe("speech-ready narration", () => {
  it("uses contractions and removes literal stage directions", () => {
    const spoken = prepareSpokenNarration("Do not [pause] read this. It is a test.");
    expect(spoken).toBe("Don't read this. It's a test.");
  });

  it("does not create an ungrammatical terminal contraction", () => {
    const spoken = prepareSpokenNarration("Take a step even when you are.");
    expect(spoken).toBe("Take a step even when you are.");
  });
});

describe("narration source integrity", () => {
  it("rejects planner reasoning in speechNarration", () => {
    const narration = "The first step is usually the hardest.";
    const reasoning =
      "The user wants a motivational video. I need to write a script that sounds natural and keeps the target duration in mind.";
    expect(looksLikePlanningReasoning(reasoning)).toBe(true);
    expect(resolveSpeechNarration(narration, reasoning)).toBe(narration);
  });

  it("rejects screenplay directions in the spoken text", () => {
    expect(looksLikePlanningReasoning("We open on a close-up of hands.")).toBe(true);
    expect(resolveSpeechNarration("The first step is usually the hardest.", "Cut to a wide shot of the city.")).toBe(
      "The first step is usually the hardest."
    );
  });

  it("keeps a close spoken variant that only changes contractions", () => {
    expect(resolveSpeechNarration("Do not stop now.", "Don't stop now.")).toBe("Don't stop now.");
  });

  it("repairs stored plans before retrying audio generation", () => {
    const brief = { text: "A short motivational video about facing fear", contentType: "motivational" as const };
    const plan = buildFallbackPlan(brief);
    const intent = classifyVideoRequest(brief);
    const corrupted = {
      ...plan,
      script: "I need to create a short motivational video for the user.",
      scenes: plan.scenes.map((item, index) =>
        index === 0
          ? { ...item, speechNarration: "The user wants a motivational video. I should write the opening scene." }
          : item
      ),
    };

    const repaired = validateAndRepairPlan(corrupted, intent);
    expect(repaired.plan.scenes[0].speechNarration).toBe(plan.scenes[0].speechNarration);
    expect(repaired.plan.script).not.toContain("I need to create");
    expect(looksLikePlanningReasoning(repaired.plan.script)).toBe(false);
  });
});

describe("continuous narration timing", () => {
  it("uses exact sentence timings for captions", () => {
    const narration: NarrationAsset = {
      engine: "piper",
      voiceId: "en_US-libritts_r-medium",
      path: "/tmp/narration.wav",
      timingPath: "/tmp/narration.json",
      duration: 5,
      sampleRate: 22050,
      scenes: [
        {
          sceneId: "scene_1",
          start: 0,
          end: 5,
          sentences: [
            { text: "The first sentence.", start: 0.25, end: 2.25 },
            { text: "The second sentence.", start: 2.75, end: 4.75 },
          ],
        },
      ],
    };

    const entries = buildCaptionEntries([scene()], narration);
    expect(entries.length).toBeGreaterThan(0);
    expect(entries[0].start).toBeCloseTo(0.25, 2);
    expect(entries[entries.length - 1].end).toBeCloseTo(4.75, 2);
    expect(entries.map((entry) => entry.text).join(" ")).toContain("The first sentence.");
  });

  it("does not normalize or fade individual scene audio", () => {
    const sceneFilter = buildSceneAudioFilter(5);
    expect(sceneFilter).not.toContain("loudnorm");
    expect(sceneFilter).not.toContain("afade");

    const finalFilter = buildNarrationFilter(20);
    expect(finalFilter).toContain("loudnorm");
    expect(finalFilter).toContain("afade=t=in");
    expect(finalFilter).toContain("afade=t=out");
  });

  it("keeps music at a controlled level and applies ducking", () => {
    const music = buildMusicOnlyFilter(2, 30);
    expect(music).toContain("loudnorm=I=-20");
    expect(music).toContain(`volume=${MUSIC_BED_VOLUME}`);
    expect(MUSIC_BED_VOLUME).toBeGreaterThan(0.18);
  });

  it("slows LibriTTS-R to a natural range without letting pace run away", () => {
    const previous = process.env.PIPER_LENGTH_SCALE;
    delete process.env.PIPER_LENGTH_SCALE;
    try {
      expect(resolvePiperLengthScale("en_US-libritts_r-medium", "natural", 1)).toBeCloseTo(1.95, 2);
      expect(resolvePiperLengthScale("en_US-libritts_r-medium", "measured", 1)).toBeCloseTo(2.0085, 2);
      expect(resolvePiperLengthScale("en_US-libritts_r-medium", "brisk", 1)).toBeCloseTo(1.833, 2);
      expect(resolvePiperLengthScale("en_US-libritts_r-medium", "slow", 1)).toBeLessThanOrEqual(2.2);
    } finally {
      if (previous === undefined) delete process.env.PIPER_LENGTH_SCALE;
      else process.env.PIPER_LENGTH_SCALE = previous;
    }
  });
});
