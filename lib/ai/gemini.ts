import { GoogleGenerativeAI, GenerativeModel, Part, SchemaType } from "@google/generative-ai";
import { CreativePlan, Scene, Shot, MediaAttribution, ShotQuery } from "@/types";
import {
  buildCreativePrompt,
  buildFallbackPlan,
  CATEGORY_PURPOSES,
  classifyVideoRequest,
  looksLikePlanningReasoning,
  normalizeVideoCategory,
  normalizeVoicePerformance,
  resolveSpeechNarration,
  validateAndRepairPlan,
  type CreativeBrief,
  type CreativeIntent,
} from "@/lib/ai/creative-planner";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

const SHOT_SCHEMA = {
  type: SchemaType.OBJECT,
  properties: {
    id: { type: SchemaType.STRING },
    sceneId: { type: SchemaType.STRING },
    duration: { type: SchemaType.NUMBER },
    purpose: { type: SchemaType.STRING },
    shotType: { type: SchemaType.STRING },
    visualSource: { type: SchemaType.STRING },
    visualDescription: { type: SchemaType.STRING },
    searchQuery: {
      type: SchemaType.OBJECT,
      properties: {
        primary: { type: SchemaType.STRING },
        alternatives: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
        orientation: { type: SchemaType.STRING },
        subject: { type: SchemaType.STRING },
        mood: { type: SchemaType.STRING },
        lighting: { type: SchemaType.STRING },
        shotType: { type: SchemaType.STRING },
        minDuration: { type: SchemaType.NUMBER },
      },
      required: ["primary", "alternatives", "orientation"],
    },
    mediaQueries: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    cameraMovement: { type: SchemaType.STRING },
    animation: { type: SchemaType.STRING },
    transition: { type: SchemaType.STRING },
    soundEffect: { type: SchemaType.STRING },
    onScreenText: { type: SchemaType.STRING },
    captionText: { type: SchemaType.STRING },
    attribution: { type: SchemaType.OBJECT },
  },
  required: ["id", "sceneId", "duration", "purpose", "shotType", "visualSource", "visualDescription", "searchQuery"],
};

const SCENE_SCHEMA = {
  type: SchemaType.OBJECT,
  properties: {
    id: { type: SchemaType.STRING },
    duration: { type: SchemaType.NUMBER },
    purpose: { type: SchemaType.STRING },
    shotType: { type: SchemaType.STRING },
    visualSource: { type: SchemaType.STRING },
    narration: { type: SchemaType.STRING },
    captionText: { type: SchemaType.STRING },
    visualDescription: { type: SchemaType.STRING },
    onScreenText: { type: SchemaType.STRING },
    mediaQueries: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    searchQueries: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    shots: { type: SchemaType.ARRAY, items: SHOT_SCHEMA },
    cameraMovement: { type: SchemaType.STRING },
    animation: { type: SchemaType.STRING },
    transition: { type: SchemaType.STRING },
    soundEffect: { type: SchemaType.STRING },
    captionStyle: { type: SchemaType.STRING },
    attribution: { type: SchemaType.OBJECT },
    qualityWarnings: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
  },
  required: ["id", "duration", "purpose", "narration", "visualDescription", "onScreenText", "mediaQueries"],
};

const PLAN_SCHEMA = {
  type: SchemaType.OBJECT,
  properties: {
    title: { type: SchemaType.STRING },
    contentType: { type: SchemaType.STRING },
    objective: { type: SchemaType.STRING },
    audience: { type: SchemaType.STRING },
    tone: { type: SchemaType.STRING },
    visualStyle: { type: SchemaType.STRING },
    duration: { type: SchemaType.NUMBER },
    aspectRatio: { type: SchemaType.STRING },
    concept: { type: SchemaType.STRING },
    script: { type: SchemaType.STRING },
    voiceoverDirection: { type: SchemaType.STRING },
    voicePerformance: {
      type: SchemaType.OBJECT,
      properties: {
        voiceId: { type: SchemaType.STRING },
        language: { type: SchemaType.STRING },
        accent: { type: SchemaType.STRING },
        deliveryStyle: { type: SchemaType.STRING },
        emotionalQuality: { type: SchemaType.STRING },
        pace: { type: SchemaType.STRING },
        energy: { type: SchemaType.STRING },
        warmth: { type: SchemaType.STRING },
        emphasis: { type: SchemaType.STRING },
        pauseStrategy: { type: SchemaType.STRING },
        performanceDirection: { type: SchemaType.STRING },
      },
      required: ["voiceId", "language", "accent", "deliveryStyle", "emotionalQuality", "pace", "energy", "warmth", "emphasis", "pauseStrategy", "performanceDirection"],
    },
    musicMood: { type: SchemaType.STRING },
    branding: {
      type: SchemaType.OBJECT,
      properties: {
        logoUrl: { type: SchemaType.STRING },
        primaryColor: { type: SchemaType.STRING },
        accentColor: { type: SchemaType.STRING },
        font: { type: SchemaType.STRING },
      },
    },
    cta: {
      type: SchemaType.OBJECT,
      properties: {
        text: { type: SchemaType.STRING },
        url: { type: SchemaType.STRING },
      },
      required: ["text"],
    },
    preset: { type: SchemaType.STRING },
    platform: { type: SchemaType.STRING },
    scenes: {
      type: SchemaType.ARRAY,
      items: SCENE_SCHEMA,
    },
    qualityWarnings: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
  },
  required: ["title", "contentType", "objective", "audience", "tone", "visualStyle", "duration", "aspectRatio", "concept", "script", "voiceoverDirection", "voicePerformance", "musicMood", "scenes"],
};

const BANNED_PHRASES = [
  "the future is here",
  "discover something amazing",
  "unlock your potential",
  "experience the next level",
  "revolutionize your workflow",
  "game changer",
  "cutting-edge",
  "state-of-the-art",
];

async function callGeminiWithTimeout(model: GenerativeModel, prompt: string, timeoutMs = 25000): Promise<string> {
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error("Gemini request timed out")), timeoutMs);
  });

  const apiPromise = model
    .generateContent(prompt)
    .then((result) => result.response.text())
    .catch((err) => {
      throw err;
    });

  return Promise.race([apiPromise, timeoutPromise]);
}

async function callGeminiWithStructuredOutput(model: GenerativeModel, prompt: string, timeoutMs = 25000): Promise<any> {
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error("Gemini request timed out")), timeoutMs);
  });

  const apiPromise = model
    .generateContent({
      contents: [{ role: "user", parts: [{ text: prompt } as Part] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: PLAN_SCHEMA,
      },
    })
    .then((result) => {
      const text = result.response.text();
      try {
        return JSON.parse(text);
      } catch {
        throw new Error("Gemini returned invalid structured JSON");
      }
    })
    .catch((err) => {
      throw err;
    });

  return Promise.race([apiPromise, timeoutPromise]);
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableGeminiError(error: any): boolean {
  const message = typeof error?.message === "string" ? error.message : "";
  return message.includes("429") || message.includes("Too Many Requests") || message.includes("quota") || message.includes("Rate limit");
}

function extractRetryDelay(error: any): number {
  const message = typeof error?.message === "string" ? error.message : "";
  const match = message.match(/retry in (\d+\.?\d*)s/);
  if (match) {
    const seconds = parseFloat(match[1]);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.ceil(seconds * 1000);
    }
  }
  return 2000;
}

async function callGeminiWithRetry(model: GenerativeModel, prompt: string, timeoutMs = 25000, maxRetries = 2): Promise<any> {
  let attempt = 0;
  let lastError: any;

  while (attempt <= maxRetries) {
    try {
      return await callGeminiWithStructuredOutput(model, prompt, timeoutMs);
    } catch (error) {
      lastError = error;
      if (!isRetryableGeminiError(error)) {
        throw error;
      }
      if (attempt >= maxRetries) {
        break;
      }
      const delay = extractRetryDelay(error);
      console.warn("[creative] Gemini rate limited, retrying in", delay, "ms...");
      await sleep(delay);
      attempt++;
    }
  }

  throw lastError;
}

function extractJsonFromText(text: string): any {
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;
  try {
    return JSON.parse(jsonMatch[0]);
  } catch {
    return null;
  }
}

function containsBanned(text: string): string[] {
  const lower = text.toLowerCase();
  return BANNED_PHRASES.filter((phrase) => lower.includes(phrase));
}

function normalizeShot(shot: any, sceneId: string, index: number): Shot {
  return {
    id: shot.id || `shot_${sceneId}_${index + 1}`,
    sceneId,
    duration: typeof shot.duration === "number" && shot.duration > 0 ? shot.duration : 3,
    purpose: shot.purpose || "opening",
    shotType: shot.shotType || "motion-graphic",
    visualSource: shot.visualSource || "motion",
    visualDescription: typeof shot.visualDescription === "string" ? shot.visualDescription : "",
    searchQuery: normalizeShotQuery(shot.searchQuery),
    mediaQueries: buildShotMediaQueries(shot),
    cameraMovement: typeof shot.cameraMovement === "string" ? shot.cameraMovement : undefined,
    animation: typeof shot.animation === "string" ? shot.animation : undefined,
    transition: typeof shot.transition === "string" ? shot.transition : undefined,
    soundEffect: typeof shot.soundEffect === "string" ? shot.soundEffect : undefined,
    onScreenText: typeof shot.onScreenText === "string" ? shot.onScreenText : undefined,
    captionText: typeof shot.captionText === "string" ? shot.captionText : undefined,
    attribution: shot.attribution && typeof shot.attribution === "object" ? shot.attribution : undefined,
    qualityWarnings: Array.isArray(shot.qualityWarnings) ? shot.qualityWarnings : [],
  };
}

function normalizeShotQuery(q: any): ShotQuery {
  const alternatives = Array.isArray(q?.alternatives) ? q.alternatives.slice(0, 3) : [];
  return {
    primary: typeof q?.primary === "string" && q.primary.trim() ? q.primary : (q?.visualDescription || "cinematic"),
    alternatives,
    orientation: ["portrait", "landscape", "either"].includes(q?.orientation) ? q.orientation : "portrait",
    subject: typeof q?.subject === "string" ? q.subject : "",
    mood: typeof q?.mood === "string" ? q.mood : "",
    lighting: typeof q?.lighting === "string" ? q.lighting : "",
    shotType: ["video", "photo", "screenshot", "recording", "motion-graphic", "mockup"].includes(q?.shotType) ? q.shotType : "motion-graphic",
    minDuration: typeof q?.minDuration === "number" && q.minDuration > 0 ? q.minDuration : 2.5,
  };
}

function buildShotMediaQueries(shot: any): string[] {
  const sq = shot.searchQuery || {};
  const queries: string[] = [];
  if (typeof sq.primary === "string" && sq.primary.trim()) queries.push(sq.primary);
  (Array.isArray(sq.alternatives) ? sq.alternatives : []).forEach((a: any) => {
    if (typeof a === "string" && a.trim()) queries.push(a);
  });
  if (queries.length === 0 && typeof shot.mediaQueries === "string") queries.push(shot.mediaQueries);
  if (queries.length === 0 && Array.isArray(shot.mediaQueries)) queries.push(...shot.mediaQueries.slice(0, 3));
  if (queries.length === 0 && typeof shot.visualDescription === "string") queries.push(shot.visualDescription);
  return queries.slice(0, 4);
}

function normalizeScene(scene: any, index: number, fallbackScene: Scene): Scene {
  const shots = Array.isArray(scene.shots) && scene.shots.length > 0
    ? scene.shots.map((s: any) => normalizeShot(s, scene.id || `scene_${index + 1}`, index))
    : [];
  const narration = typeof scene.narration === "string" ? scene.narration : fallbackScene.narration;

  return {
    id: scene.id || `scene_${index + 1}`,
    duration: typeof scene.duration === "number" && scene.duration > 0 ? scene.duration : 7,
    purpose: scene.purpose || fallbackScene.purpose || "opening",
    shotType: scene.shotType || fallbackScene.shotType || "motion-graphic",
    visualSource: scene.visualSource || fallbackScene.visualSource || "motion",
    narration,
    speechNarration: resolveSpeechNarration(
      narration,
      typeof scene.speechNarration === "string" ? scene.speechNarration : undefined
    ),
    captionText: typeof scene.captionText === "string" ? scene.captionText : undefined,
    visualDescription: typeof scene.visualDescription === "string" ? scene.visualDescription : fallbackScene.visualDescription,
    onScreenText: typeof scene.onScreenText === "string" ? scene.onScreenText : fallbackScene.onScreenText,
    mediaQueries: Array.isArray(scene.mediaQueries) && scene.mediaQueries.length > 0 ? scene.mediaQueries : Array.isArray(scene.searchQueries) && scene.searchQueries.length > 0 ? scene.searchQueries : [scene.visualDescription || "cinematic"],
    searchQueries: Array.isArray(scene.searchQueries) && scene.searchQueries.length > 0 ? scene.searchQueries : undefined,
    shots: shots.length > 0 ? shots : undefined,
    cameraMovement: typeof scene.cameraMovement === "string" ? scene.cameraMovement : undefined,
    animation: typeof scene.animation === "string" ? scene.animation : undefined,
    transition: typeof scene.transition === "string" ? scene.transition : undefined,
    soundEffect: typeof scene.soundEffect === "string" ? scene.soundEffect : undefined,
    captionStyle: scene.captionStyle || fallbackScene.captionStyle || "group",
    attribution: scene.attribution && typeof scene.attribution === "object" ? scene.attribution : undefined,
    qualityWarnings: Array.isArray(scene.qualityWarnings) ? scene.qualityWarnings : [],
  };
}

export function normalizePlan(parsed: any, fallback: CreativePlan, intent: CreativeIntent): CreativePlan {
  const scenes = Array.isArray(parsed.scenes) && parsed.scenes.length > 0 ? parsed.scenes : fallback.scenes;
  const normalizedScenes = scenes.map((scene: any, index: number) => normalizeScene(scene, index, fallback.scenes[index] || fallback.scenes[0]));

  const warnings: string[] = [];
  const allText = [
    parsed.title,
    parsed.concept,
    parsed.script,
    ...normalizedScenes.flatMap((s: Scene) => [s.narration, s.onScreenText, s.visualDescription]),
  ].join(" ");
  const banned = containsBanned(allText);
  if (banned.length) {
    warnings.push(`Generic promotional language detected: ${banned.join(", ")}`);
  }

  const parsedCta = parsed.cta && typeof parsed.cta === "object" && typeof parsed.cta.text === "string" && parsed.cta.text.trim()
    ? { text: parsed.cta.text.trim(), url: typeof parsed.cta.url === "string" ? parsed.cta.url : undefined }
    : undefined;
  const sceneScript = normalizedScenes.map((scene: Scene) => scene.narration).join(" ");
  const generatedScript = typeof parsed.script === "string" ? parsed.script.trim() : "";
  const script = generatedScript && !looksLikePlanningReasoning(generatedScript) ? generatedScript : sceneScript;

  return {
    title: typeof parsed.title === "string" ? parsed.title : fallback.title,
    contentType: normalizeVideoCategory(parsed.contentType) || fallback.contentType || intent.category,
    objective: typeof parsed.objective === "string" ? parsed.objective : fallback.objective,
    audience: typeof parsed.audience === "string" ? parsed.audience : fallback.audience,
    tone: typeof parsed.tone === "string" ? parsed.tone : fallback.tone,
    visualStyle: typeof parsed.visualStyle === "string" ? parsed.visualStyle : fallback.visualStyle,
    duration: typeof parsed.duration === "number" && parsed.duration > 0 ? parsed.duration : normalizedScenes.reduce((sum: number, s: Scene) => sum + s.duration, 0),
    aspectRatio: ["9:16", "16:9", "1:1"].includes(parsed.aspectRatio) ? parsed.aspectRatio : fallback.aspectRatio,
    concept: typeof parsed.concept === "string" ? parsed.concept : fallback.concept,
    script,
    voiceoverDirection: typeof parsed.voiceoverDirection === "string" ? parsed.voiceoverDirection : fallback.voiceoverDirection,
    voicePerformance: normalizeVoicePerformance(parsed.voicePerformance, intent.category, intent.tone),
    voiceEngine: "piper",
    musicMood: typeof parsed.musicMood === "string" ? parsed.musicMood : fallback.musicMood,
    branding: parsed.branding && typeof parsed.branding === "object" ? parsed.branding : fallback.branding,
    cta: parsedCta || fallback.cta,
    preset: typeof parsed.preset === "string" ? parsed.preset : fallback.preset,
    platform: typeof parsed.platform === "string" ? parsed.platform : fallback.platform,
    planningSource: "gemini",
    scenes: normalizedScenes,
    qualityWarnings: [...(Array.isArray(parsed.qualityWarnings) ? parsed.qualityWarnings : []), ...warnings],
  };
}

export interface GeneratePlanOptions {
  objective?: string;
  audience?: string;
  platform?: string;
  duration?: number;
  tone?: string;
  cta?: string;
  ctaUrl?: string;
  preset?: string;
  contentType?: unknown;
  category?: unknown;
}

export async function generateCreativePlan(
  url: string | undefined,
  text: string | undefined,
  options: GeneratePlanOptions = {}
): Promise<CreativePlan> {
  const brief: CreativeBrief = { url, text, ...options };
  const intent = classifyVideoRequest(brief);
  const fallback = buildFallbackPlan(brief);
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey.trim() === "") {
    console.warn("[creative] GEMINI_API_KEY not set, using genre-aware fallback:", intent.category);
    return fallback;
  }

  try {
    console.log("[creative] request started:", {
      category: intent.category,
      objective: intent.objective,
      subject: intent.subject,
      explicitCategory: intent.explicitCategory,
      text: text?.slice(0, 50),
    });

    const context = [url, text].filter(Boolean).join("\n") || "No specific input provided";
    const preset = options.preset || fallback.preset || "modern-explainer";
    const prompt = buildCreativePrompt(intent, context, preset);

    console.log("[creative] Gemini request sent");
    const fallbackModels = ["gemini-2.5-flash", "gemini-1.5-flash", "gemini-1.5-pro", "gemini-2.0-flash"];
    let parsed: any = null;
    let lastError: any;
    for (const modelName of fallbackModels) {
      try {
        const model = genAI.getGenerativeModel({ model: modelName });
        parsed = await callGeminiWithRetry(model, prompt, 25000, 2);
        console.log("[creative] Gemini responded with model:", modelName);
        break;
      } catch (error) {
        lastError = error;
        console.warn(`[creative] model ${modelName} failed:`, error instanceof Error ? error.message : String(error));
      }
    }

    if (!parsed) {
      console.error("[creative] All Gemini models failed, last error:", lastError);
      console.warn("[creative] Falling back to genre-aware local plan due to API error");
      return fallback;
    }

    const normalized = normalizePlan(parsed, fallback, intent);
    const validation = validateAndRepairPlan(normalized, intent);

    if (!validation.passed) {
      console.warn("[creative] Gemini plan failed creative consistency checks:", validation.failures);
      return {
        ...fallback,
        qualityWarnings: [
          ...(fallback.qualityWarnings || []),
          `Gemini plan rejected by creative consistency checks: ${validation.failures.join("; ")}`,
          ...validation.warnings,
        ],
      };
    }

    const plan: CreativePlan = {
      ...validation.plan,
      planningSource: "gemini",
      qualityWarnings: validation.warnings,
    };
    console.log("[creative] plan validated:", plan.title, "category:", plan.contentType, "scenes:", plan.scenes.length, "warnings:", plan.qualityWarnings?.length);
    return plan;
  } catch (error) {
    console.error("[creative] Gemini API error:", error);
    return fallback;
  }
}

export async function reviseCreativePlan(existingPlan: CreativePlan, feedback: string): Promise<CreativePlan> {
  const apiKey = process.env.GEMINI_API_KEY;
  const intent = classifyVideoRequest({
    text: [existingPlan.title, existingPlan.concept, existingPlan.script].filter(Boolean).join(" "),
    contentType: existingPlan.contentType,
    objective: existingPlan.objective,
    audience: existingPlan.audience,
    duration: existingPlan.duration,
    tone: existingPlan.tone,
    cta: existingPlan.cta?.text,
    ctaUrl: existingPlan.cta?.url,
  });

  if (!apiKey || apiKey.trim() === "") {
    console.warn("GEMINI_API_KEY not set, returning existing plan for revision");
    return { ...existingPlan };
  }

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const prompt = `You are Lumora's senior creative director. Revise this video plan based on the user's feedback.

CONTENT CATEGORY: ${intent.category}
OBJECTIVE: ${existingPlan.objective}
Keep the same content category unless the user explicitly asks to change it.

CURRENT PLAN:
Title: ${existingPlan.title}
Audience: ${existingPlan.audience}
Tone: ${existingPlan.tone}
Visual Style: ${existingPlan.visualStyle}
Concept: ${existingPlan.concept}
Script: ${existingPlan.script}
Voiceover: ${existingPlan.voiceoverDirection}
Voice performance: ${JSON.stringify(existingPlan.voicePerformance)}
Music: ${existingPlan.musicMood}
CTA: ${JSON.stringify(existingPlan.cta)}

Scenes:
${existingPlan.scenes.map((s: Scene, i: number) => `${i + 1}. [${s.duration}s] ${s.purpose} | ${s.visualDescription} | ${s.narration} | ${s.onScreenText}`).join("\n")}

USER FEEDBACK: ${feedback}

Rules:
- Preserve the category and the user's intent.
- Do not add a product, product demonstration, app interface, logo, company or sales pitch unless the original plan is an advertisement and the user explicitly asks for it.
- Do not add a CTA for non-promotional content.
- Do not invent features, testimonials, statistics, prices, sources or guarantees.
- Keep the structure appropriate to ${intent.category}: ${CATEGORY_PURPOSES[intent.category].join(", ")}.
- Return only JSON with the same plan schema.`;

    const textResponse = await callGeminiWithTimeout(model, prompt, 25000);
    const parsed = extractJsonFromText(textResponse);
    if (!parsed) {
      return { ...existingPlan };
    }

    const normalized = normalizePlan(parsed, existingPlan, intent);
    const validation = validateAndRepairPlan(normalized, intent);
    if (!validation.passed) {
      console.warn("[creative] revised plan failed consistency checks:", validation.failures);
      return {
        ...existingPlan,
        qualityWarnings: [
          ...(existingPlan.qualityWarnings || []),
          `Revision rejected: ${validation.failures.join("; ")}`,
        ],
      };
    }
    return {
      ...validation.plan,
      planningSource: "gemini",
      qualityWarnings: validation.warnings,
    };
  } catch (error) {
    console.error("Gemini revision error:", error);
    return { ...existingPlan };
  }
}
