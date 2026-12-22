import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CreativePlan } from "../types";
import {
  buildCreativePrompt,
  buildFallbackPlan,
  classifyVideoRequest,
  resolveStoredCategory,
  validateAndRepairPlan,
} from "../lib/ai/creative-planner";
import { generateCreativePlan, normalizePlan } from "../lib/ai/gemini";

const SCENARIOS = {
  motivation:
    "Create a 30-second motivational video about being brave, facing fear and taking action even when you are uncomfortable.",
  education: "Explain photosynthesis to a 12-year-old in a 45-second video.",
  storytelling:
    "Create a short emotional story about a young person who fails an important examination but decides to try again.",
  advertisement:
    "Create a 30-second advertisement for my software product using the supplied product description and screenshots.",
  documentary:
    "Create a short documentary-style video explaining how Lagos traffic affects everyday commuters.",
  explicitPreference:
    "Create a 30-second motivational video about being brave, facing fear and taking action even when you are uncomfortable.",
} as const;

const PRODUCT_OR_AD_WORDS =
  /\b(?:product|software|app|dashboard|download|install|sign up|get started|buy now|shop now|conversion|purchase|limited time offer)\b/i;

function sceneText(plan: CreativePlan): string {
  return plan.scenes
    .flatMap((scene) => [scene.narration, scene.onScreenText, scene.visualDescription, ...(scene.mediaQueries || [])])
    .join(" ");
}

async function fallbackPlan(text: string, category?: string): Promise<CreativePlan> {
  return generateCreativePlan(undefined, text, category ? { category } : {});
}

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("creative classification", () => {
  it("detects motivation, education, story, advertisement and documentary", () => {
    expect(classifyVideoRequest({ text: SCENARIOS.motivation }).category).toBe("motivational");
    expect(classifyVideoRequest({ text: SCENARIOS.education }).category).toBe("educational");
    expect(classifyVideoRequest({ text: SCENARIOS.storytelling }).category).toBe("storytelling");
    expect(classifyVideoRequest({ text: SCENARIOS.advertisement }).category).toBe("advertisement");
    expect(classifyVideoRequest({ text: SCENARIOS.documentary }).category).toBe("documentary");
  });

  it("does not assume a generic idea is an advertisement", () => {
    const intent = classifyVideoRequest({ text: "Create a short video about the ocean." });
    expect(intent.category).not.toBe("advertisement");
    expect(intent.category).toBe("explainer");
  });

  it("respects an explicit category over detected signals", () => {
    const intent = classifyVideoRequest({
      text: SCENARIOS.explicitPreference,
      category: "educational",
    });
    expect(intent.category).toBe("educational");
    expect(intent.explicitCategory).toBe(true);
    expect(intent.objective).toBe("teach");
  });

  it("does not carry the legacy conversion objective into non-advertising content", () => {
    const intent = classifyVideoRequest({
      text: SCENARIOS.motivation,
      objective: "conversion",
      cta: "Get started",
    });
    expect(intent.category).toBe("motivational");
    expect(intent.objective).toBe("inspire");
    expect(intent.cta).toBeUndefined();
  });

  it("supports the remaining general categories without forcing a CTA", async () => {
    const psychological = await fallbackPlan("Create a short psychological video about how avoidance reinforces anxiety.");
    expect(psychological.contentType).toBe("psychological");
    expect(psychological.cta).toBeUndefined();
    expect(sceneText(psychological)).not.toMatch(PRODUCT_OR_AD_WORDS);

    const explainer = await fallbackPlan("Create an explainer video about how vaccines work.");
    expect(explainer.contentType).toBe("explainer");
    expect(explainer.cta).toBeUndefined();
    expect(sceneText(explainer)).not.toMatch(PRODUCT_OR_AD_WORDS);

    const announcement = await fallbackPlan("Create an announcement video for our community event.");
    expect(announcement.contentType).toBe("announcement");
    expect(announcement.cta).toBeUndefined();
  });

  it("keeps legacy projects renderable", () => {
    expect(resolveStoredCategory({ objective: "conversion" })).toBe("advertisement");
    expect(resolveStoredCategory({ contentType: "motivational", objective: "inspire" })).toBe("motivational");
  });
});

describe("genre-aware fallback plans", () => {
  it("Test A — motivation: inspires without a product or CTA", async () => {
    const plan = await fallbackPlan(SCENARIOS.motivation);
    expect(plan.contentType).toBe("motivational");
    expect(plan.objective).toBe("inspire");
    expect(plan.cta).toBeUndefined();
    expect(plan.planningSource).toBe("fallback");
    expect(sceneText(plan)).not.toMatch(PRODUCT_OR_AD_WORDS);
    expect(plan.scenes.some((scene) => scene.purpose === "turning-point")).toBe(true);
    expect(plan.scenes.some((scene) => /person|fear|courage|runner|silhouette/i.test(scene.visualDescription))).toBe(true);
    expect(plan.scenes.every((scene) => scene.narration.length > 0 && scene.mediaQueries?.length)).toBe(true);
  });

  it("Test B — education: teaches photosynthesis with relevant visuals", async () => {
    const plan = await fallbackPlan(SCENARIOS.education);
    expect(plan.contentType).toBe("educational");
    expect(plan.objective).toBe("teach");
    expect(plan.duration).toBe(45);
    expect(plan.cta).toBeUndefined();
    expect(plan.scenes.map((scene) => scene.purpose)).toEqual(
      expect.arrayContaining(["opening", "introduce", "process", "example", "key-takeaway"])
    );
    const visuals = sceneText(plan).toLowerCase();
    expect(visuals).toMatch(/plant|leaf|leaves|sunlight|chlorophyll/);
    expect(visuals).not.toMatch(/\b(?:buy now|sign up|get started|product demo|conversion)\b/i);
  });

  it("Test C — storytelling: keeps a coherent character arc and no CTA", async () => {
    const plan = await fallbackPlan(SCENARIOS.storytelling);
    expect(plan.contentType).toBe("storytelling");
    expect(plan.objective).toBe("tell a story");
    expect(plan.cta).toBeUndefined();
    expect(plan.scenes.map((scene) => scene.purpose)).toEqual(
      expect.arrayContaining(["opening", "context", "turning-point", "reflection", "resolution"])
    );
    const visualText = sceneText(plan);
    expect(visualText).toMatch(/student|teenager|exam|school/i);
    expect(visualText).not.toMatch(PRODUCT_OR_AD_WORDS);
    expect(plan.script).toMatch(/student|she|her/i);
  });

  it("Test D — advertisement: demonstrates the product and includes a relevant CTA", async () => {
    const plan = await fallbackPlan(SCENARIOS.advertisement);
    expect(plan.contentType).toBe("advertisement");
    expect(plan.cta?.text).toBeTruthy();
    expect(plan.scenes.some((scene) => scene.purpose === "demonstration")).toBe(true);
    expect(plan.scenes.some((scene) => scene.purpose === "cta")).toBe(true);
    expect(plan.qualityWarnings?.join(" ")).toMatch(/No product-specific claims were invented/);
    expect(plan.script).not.toMatch(/\b(?:\d+%|\d+ (?:customers|users|reviews)|guaranteed)\b/i);
  });

  it("Test E — documentary: informs with real-world visuals and no invented statistics", async () => {
    const plan = await fallbackPlan(SCENARIOS.documentary);
    expect(plan.contentType).toBe("documentary");
    expect(plan.objective).toBe("inform");
    expect(plan.cta).toBeUndefined();
    expect(plan.scenes.map((scene) => scene.purpose)).toEqual(
      expect.arrayContaining(["opening", "context", "evidence", "conclusion"])
    );
    expect(sceneText(plan)).toMatch(/Lagos|traffic|commuter/i);
    expect(sceneText(plan)).not.toMatch(PRODUCT_OR_AD_WORDS);
    expect(plan.script).not.toMatch(/\b\d+(?:\.\d+)?%|\b\d{2,}\b/);
  });

  it("Test F — explicit preference: teaches a motivational topic when education is selected", async () => {
    const plan = await fallbackPlan(SCENARIOS.explicitPreference, "educational");
    expect(plan.contentType).toBe("educational");
    expect(plan.objective).toBe("teach");
    expect(plan.cta).toBeUndefined();
    expect(plan.title).toBe("Understanding Courage and Fear");
    expect(plan.scenes.map((scene) => scene.purpose)).toEqual(
      expect.arrayContaining(["opening", "introduce", "explain", "example", "process", "key-takeaway"])
    );
    expect(plan.script).toMatch(/courage|fear/i);
    expect(sceneText(plan)).not.toMatch(PRODUCT_OR_AD_WORDS);
  });
});

describe("creative-director prompt", () => {
  it("does not ask for an advertisement by default", () => {
    const intent = classifyVideoRequest({ text: "Explain how rainbows form." });
    const prompt = buildCreativePrompt(intent, "Explain how rainbows form.", "modern-explainer");
    expect(prompt).not.toMatch(/Create a short-form advertisement/i);
    expect(prompt).toMatch(/Do not default to advertisement/i);
    expect(prompt).toMatch(/educational/i);
    expect(prompt).toMatch(/Do not add a CTA/i);
  });

  it("gives advertisements their own playbook without forcing it on other categories", () => {
    const adIntent = classifyVideoRequest({ text: SCENARIOS.advertisement });
    const adPrompt = buildCreativePrompt(adIntent, SCENARIOS.advertisement, "premium-saas-product");
    expect(adPrompt).toMatch(/advertisement: persuasive storytelling/i);
    expect(adPrompt).toMatch(/A CTA is appropriate for this advertisement/i);

    const storyIntent = classifyVideoRequest({ text: SCENARIOS.storytelling });
    const storyPrompt = buildCreativePrompt(storyIntent, SCENARIOS.storytelling, "dark-cinematic-documentary");
    expect(storyPrompt).toMatch(/storytelling: a coherent narrative/i);
    expect(storyPrompt).toMatch(/Do not add a CTA/i);
    expect(storyPrompt).not.toMatch(/A CTA is appropriate for this advertisement/i);
  });

  it("respects an explicitly selected category", () => {
    const intent = classifyVideoRequest({ text: SCENARIOS.explicitPreference, category: "educational" });
    const prompt = buildCreativePrompt(intent, SCENARIOS.explicitPreference, "modern-explainer");
    expect(prompt).toMatch(/explicitly selected the content category "educational"/i);
    expect(prompt).toMatch(/educational: clarity, progressive explanation/i);
  });
});

describe("normalisation and creative consistency", () => {
  it("rejects a promotional plan generated for a motivational request", () => {
    const intent = classifyVideoRequest({ text: SCENARIOS.motivation });
    const fallback = buildFallbackPlan({ text: SCENARIOS.motivation });
    const promotional = {
      ...fallback,
      contentType: "advertisement",
      objective: "conversion",
      cta: { text: "Get started" },
      scenes: fallback.scenes.map((scene, index) =>
        index === 1
          ? {
              ...scene,
              narration: "Download our app and unlock your potential today.",
              visualDescription: "A smartphone app dashboard on a clean product interface",
            }
          : scene
      ),
    };

    const normalized = normalizePlan(promotional, fallback, intent);
    const validation = validateAndRepairPlan(normalized, intent);

    expect(validation.passed).toBe(false);
    expect(validation.plan.contentType).toBe("motivational");
    expect(validation.plan.objective).toBe("inspire");
    expect(validation.plan.cta).toBeUndefined();
    expect(validation.failures.join(" ")).toMatch(/product|sales|promotional/i);
  });

  it("preserves a missing category via the genre-aware fallback and keeps CTA optional", () => {
    const intent = classifyVideoRequest({ text: SCENARIOS.education });
    const fallback = buildFallbackPlan({ text: SCENARIOS.education });
    const normalized = normalizePlan(
      {
        title: "Photosynthesis",
        objective: "teach",
        scenes: fallback.scenes,
      },
      fallback,
      intent
    );
    expect(normalized.contentType).toBe("educational");
    expect(normalized.cta).toBeUndefined();
  });

  it("normalizes legacy advertising purposes without requiring an ad structure", () => {
    const intent = classifyVideoRequest({ text: SCENARIOS.motivation });
    const fallback = buildFallbackPlan({ text: SCENARIOS.motivation });
    const normalized = normalizePlan(
      {
        ...fallback,
        scenes: fallback.scenes.map((scene, index) => ({
          ...scene,
          purpose: index === 0 ? "hook" : index === 1 ? "benefit" : scene.purpose,
        })),
      },
      fallback,
      intent
    );
    const validation = validateAndRepairPlan(normalized, intent);
    expect(validation.plan.scenes[0].purpose).toBe("opening");
    expect(validation.plan.scenes[1].purpose).toBe("key-takeaway");
  });
});
