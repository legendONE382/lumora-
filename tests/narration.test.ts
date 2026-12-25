import { describe, expect, it } from "vitest";
import {
  buildFallbackPlan,
  buildVoicePerformance,
  prepareSpokenNarration,
} from "../lib/ai/creative-planner";
import { buildCaptionEntries } from "../lib/video/captions";
import { buildMusicOnlyFilter, buildNarrationFilter, buildSceneAudioFilter } from "../lib/video/audio";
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

describe("continuous narration timing", () => {
  it("uses exact sentence timings for captions", () => {
    const narration: NarrationAsset = {
      engine: "piper",
      voiceId: "en_US-amy-medium",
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

  it("keeps music at a conservative level and applies ducking", () => {
    const music = buildMusicOnlyFilter(2, 30);
    expect(music).toContain("loudnorm=I=-20");
    expect(music).not.toContain("volume=0.18");
  });
});
