import { GoogleGenerativeAI, GenerativeModel, Part, SchemaType } from "@google/generative-ai";
import { CreativePlan, Scene, Shot, MediaAttribution, ShotQuery } from "@/types";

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
    objective: { type: SchemaType.STRING },
    audience: { type: SchemaType.STRING },
    tone: { type: SchemaType.STRING },
    visualStyle: { type: SchemaType.STRING },
    duration: { type: SchemaType.NUMBER },
    aspectRatio: { type: SchemaType.STRING },
    concept: { type: SchemaType.STRING },
    script: { type: SchemaType.STRING },
    voiceoverDirection: { type: SchemaType.STRING },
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
  required: ["title", "objective", "audience", "tone", "visualStyle", "duration", "aspectRatio", "concept", "script", "voiceoverDirection", "musicMood", "cta", "scenes"],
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

function buildFallbackPlan(
  url: string | undefined,
  text: string | undefined,
  options: { objective?: string; audience?: string; platform?: string; duration?: number; tone?: string; cta?: string } = {}
): CreativePlan {
  const raw = (text || "").trim();
  const urlHost = (() => {
    try {
      return url ? new URL(url).hostname.replace(/^www\./, "") : "";
    } catch {
      return "";
    }
  })();
  const firstSentence = (raw.split(/[.\n!?]/)[0] || raw).trim();
  const words = firstSentence.split(/\s+/).filter(Boolean);
  const stopIndex = words.findIndex((word) =>
    /^(is|are|was|were|helps?|makes?|lets?|provides?|offers?|for|that|which|with|to|so|and)$/i.test(
      word.replace(/[.,!?]+$/, "")
    )
  );
  const productName = (stopIndex > 0 ? words.slice(0, stopIndex) : words.slice(0, 4))
    .join(" ")
    .replace(/[.,!?]+$/, "")
    .trim();
  const topic = (productName || urlHost || "your product").slice(0, 48);
  const title = topic;
  const now = Date.now();

  const scenes: Scene[] = [
    {
      id: `scene_${now}_1`,
      duration: 7,
      purpose: "hook",
      shotType: "motion-graphic",
      visualSource: "motion",
      narration: `Meet ${topic}.`,
      visualDescription: "Bold animated title card with product name on a clean dark background, subtle kinetic typography, professional contrast",
      onScreenText: topic,
      mediaQueries: [topic, "product launch", "technology"],
      cameraMovement: "slow push-in",
      animation: "fade-in title with scale",
      transition: "cut",
      captionStyle: "group",
    },
    {
      id: `scene_${now}_2`,
      duration: 8,
      purpose: "pain",
      shotType: "video",
      visualSource: "stock",
      narration: "The current way takes too long and costs too much attention.",
      visualDescription: "Person looking frustrated at a cluttered screen, handheld natural motion, relatable office setting",
      onScreenText: "Too slow",
      mediaQueries: ["frustrated person computer", "office stress", "cluttered desk"],
      cameraMovement: "slow handheld",
      animation: "none",
      transition: "fade",
      captionStyle: "group",
    },
    {
      id: `scene_${now}_3`,
      duration: 9,
      purpose: "intro",
      shotType: "screenshot",
      visualSource: "product",
      narration: `${topic} changes that.`,
      visualDescription: "Clean product interface screenshot inside a device mockup, soft zoom, brand accent border",
      onScreenText: topic,
      mediaQueries: [topic, "software interface", "app screen"],
      cameraMovement: "slow zoom",
      animation: "mockup entrance",
      transition: "slide",
      captionStyle: "none",
    },
    {
      id: `scene_${now}_4`,
      duration: 8,
      purpose: "demo",
      shotType: "screenshot",
      visualSource: "product",
      narration: "See the feature that matters most.",
      visualDescription: "Product screen highlight with animated callout and label over the relevant control",
      onScreenText: "Key feature",
      mediaQueries: [topic, "dashboard", "software feature"],
      cameraMovement: "pan across interface",
      animation: "highlight callout",
      transition: "cut",
      captionStyle: "highlight",
    },
    {
      id: `scene_${now}_5`,
      duration: 7,
      purpose: "benefit",
      shotType: "motion-graphic",
      visualSource: "motion",
      narration: "Faster results. Less effort. Ready to use.",
      visualDescription: "Animated benefit cards with icons and short labels on a gradient background",
      onScreenText: "Faster results",
      mediaQueries: ["productivity", "clean interface", "modern app"],
      cameraMovement: "none",
      animation: "card stagger entrance",
      transition: "fade",
      captionStyle: "group",
    },
    {
      id: `scene_${now}_6`,
      duration: 6,
      purpose: "cta",
      shotType: "motion-graphic",
      visualSource: "motion",
      narration: "Try it today.",
      visualDescription: "Clear call-to-action card with button-style text and brand color on a solid background",
      onScreenText: options.cta || "Get started",
      mediaQueries: ["call to action", "button", "marketing"],
      cameraMovement: "none",
      animation: "button pulse",
      transition: "cut",
      captionStyle: "none",
    },
  ];

  const targetDuration = typeof options.duration === "number" && options.duration >= 10 ? options.duration : 45;
  const baseDuration = scenes.reduce((sum, scene) => sum + scene.duration, 0);
  const scale = targetDuration / baseDuration;
  scenes.forEach((scene) => {
    scene.duration = Math.max(2.5, Math.round(scene.duration * scale * 10) / 10);
  });

  const tone = options.tone || "clear, confident, helpful";
  const musicMood = /\bluxury\b|\bpremium\b|\bcalm\b|\belegant\b/i.test(tone)
    ? "luxury"
    : /\bcinematic\b|\bdramatic\b/i.test(tone)
      ? "cinematic"
      : "energetic";

  return {
    title,
    objective: options.objective || "conversion",
    audience: options.audience || "People looking for a better way to solve this problem",
    tone,
    visualStyle: "clean, modern, high contrast",
    duration: scenes.reduce((sum, s) => sum + s.duration, 0),
    aspectRatio: "9:16",
    concept: `A short-form advertisement introducing ${topic} through a problem, product demonstration, and clear next step.`,
    script: scenes.map((s) => s.narration).join(" "),
    voiceoverDirection: "Warm, confident, conversational pace. Emphasize the product name and the CTA.",
    musicMood,
    branding: {},
    cta: { text: options.cta || "Get started", url: url || "" },
    preset: "premium-saas-product",
    platform: options.platform || "tiktok",
    scenes,
    qualityWarnings: [],
  };
}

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
    purpose: shot.purpose || "demo",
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

  return {
    id: scene.id || `scene_${index + 1}`,
    duration: typeof scene.duration === "number" && scene.duration > 0 ? scene.duration : 7,
    purpose: scene.purpose || fallbackScene.purpose || "demo",
    shotType: scene.shotType || fallbackScene.shotType || "motion-graphic",
    visualSource: scene.visualSource || fallbackScene.visualSource || "motion",
    narration: typeof scene.narration === "string" ? scene.narration : fallbackScene.narration,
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
    captionStyle: scene.captionStyle || "group",
    attribution: scene.attribution && typeof scene.attribution === "object" ? scene.attribution : undefined,
    qualityWarnings: Array.isArray(scene.qualityWarnings) ? scene.qualityWarnings : [],
  };
}

function normalizePlan(parsed: any, fallback: CreativePlan): CreativePlan {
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
    warnings.push(`Generic advertising language detected: ${banned.join(", ")}`);
  }

  return {
    title: typeof parsed.title === "string" ? parsed.title : fallback.title,
    objective: typeof parsed.objective === "string" ? parsed.objective : fallback.objective,
    audience: typeof parsed.audience === "string" ? parsed.audience : fallback.audience,
    tone: typeof parsed.tone === "string" ? parsed.tone : fallback.tone,
    visualStyle: typeof parsed.visualStyle === "string" ? parsed.visualStyle : fallback.visualStyle,
    duration: typeof parsed.duration === "number" && parsed.duration > 0 ? parsed.duration : normalizedScenes.reduce((sum: number, s: Scene) => sum + s.duration, 0),
    aspectRatio: ["9:16", "16:9", "1:1"].includes(parsed.aspectRatio) ? parsed.aspectRatio : fallback.aspectRatio,
    concept: typeof parsed.concept === "string" ? parsed.concept : fallback.concept,
    script: typeof parsed.script === "string" ? parsed.script : fallback.script,
    voiceoverDirection: typeof parsed.voiceoverDirection === "string" ? parsed.voiceoverDirection : fallback.voiceoverDirection,
    musicMood: typeof parsed.musicMood === "string" ? parsed.musicMood : fallback.musicMood,
    branding: parsed.branding && typeof parsed.branding === "object" ? parsed.branding : fallback.branding,
    cta: parsed.cta && typeof parsed.cta === "object" && typeof parsed.cta.text === "string" ? parsed.cta : fallback.cta,
    preset: typeof parsed.preset === "string" ? parsed.preset : fallback.preset,
    platform: typeof parsed.platform === "string" ? parsed.platform : fallback.platform,
    scenes: normalizedScenes,
    qualityWarnings: [...(parsed.qualityWarnings || []), ...warnings],
  };
}

export async function generateCreativePlan(url: string | undefined, text: string | undefined, options: { objective?: string; audience?: string; platform?: string; duration?: number; tone?: string; cta?: string; preset?: string } = {}): Promise<CreativePlan> {
  const apiKey = process.env.GEMINI_API_KEY;
  const fallback = buildFallbackPlan(url, text, options);

  if (!apiKey || apiKey.trim() === "") {
    console.warn("GEMINI_API_KEY not set, using fallback plan");
    return fallback;
  }

  try {
    console.log("[creative] request started:", { url, text: text?.slice(0, 50), options });

    const context = [url, text].filter(Boolean).join("\n") || "No specific input provided";
    const presetHint = options.objective || options.audience || options.platform ? `User preferences: objective=${options.objective || "unspecified"}, audience=${options.audience || "unspecified"}, platform=${options.platform || "unspecified"}, duration=${options.duration || "default"}, tone=${options.tone || "unspecified"}, cta=${options.cta || "unspecified"}.` : "";

    const prompt = `You are Lumora AI, a senior advertising creative director and copywriter.

User input: ${context}

${presetHint}

Editing preset: ${options.preset || "premium-saas-product"} (affects pacing, typography, transitions, audio style, color profile).

Create a short-form advertisement plan (20-35 seconds, vertical 9:16 unless the user requested another platform). Think like a creative director, not a slideshow generator.

Requirements:
- Infer what the product actually does, who the customer is, the customer's problem, why it matters, what makes it different, which features deserve visual demonstration, and what action the viewer should take.
- Use only information from the user input and extracted website content. Never invent features, testimonials, statistics, prices, customer results, or guarantees. Mark uncertain claims in qualityWarnings.
- Avoid generic AI advertising cliches: "the future is here", "discover something amazing", "unlock your potential", "experience the next level", "revolutionize your workflow", "game changer", "cutting-edge", "state-of-the-art". Write natural, specific, persuasive copy.
- Generate varied creative concepts instead of the same formula for every product. Use advertising building blocks: hook, pain, product introduction, demonstration, benefits, call to action. Adapt the order to the product.
- Default to 20-35 seconds with 4-6 scenes. For ~35 seconds aim for 9-12 visual shots total; each shot 2.5-4 seconds. Shorter cuts for hooks/transitions/energetic moments, longer shots for demos and emotional moments.
- Each scene needs purpose, narration, visual description, on-screen advertising text, media search queries, camera movement, animation, transition, caption style, and optional shots.
- For every shot, separate visual description from actual search queries. Provide: searchQuery { primary: short phrase, alternatives: 2-3 phrases, orientation: portrait/landscape/either, subject, mood, lighting, shotType, minDuration }. Use 2-3 concise search phrases per shot.
- Prefer product screenshots, screen recordings, motion graphics, and relevant stock over unrelated filler. Never assume portrait = 1080x1920; inspect actual dimensions at render time.
- Adapt storyboard to the selected editing preset: pacing, typography, transitions, audio style, color profile.
- Include voiceover direction, music mood, branding, and a clear CTA.
- Return only JSON matching the schema.`;

    console.log("[creative] Gemini request sent");
    const fallbackModels = ["gemini-2.5-flash", "gemini-1.5-flash", "gemini-1.5-pro", "gemini-2.0-flash"];
    let parsed = null;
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
        continue;
      }
    }

    if (!parsed) {
      console.error("[creative] All Gemini models failed, last error:", lastError);
      console.warn("[creative] Falling back to local plan due to API error");
      return fallback;
    }

    const plan = normalizePlan(parsed, fallback);
    console.log("[creative] plan validated:", plan.title, "scenes:", plan.scenes.length, "warnings:", plan.qualityWarnings?.length);
    return plan;
  } catch (error) {
    console.error("[creative] Gemini API error:", error);
    throw error;
  }
}

export async function reviseCreativePlan(existingPlan: CreativePlan, feedback: string): Promise<CreativePlan> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey.trim() === "") {
    console.warn("GEMINI_API_KEY not set, returning existing plan for revision");
    return { ...existingPlan };
  }

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const prompt = `You are Lumora AI. Revise this video plan based on user feedback.

CURRENT PLAN:
Title: ${existingPlan.title}
Objective: ${existingPlan.objective}
Audience: ${existingPlan.audience}
Tone: ${existingPlan.tone}
Visual Style: ${existingPlan.visualStyle}
Concept: ${existingPlan.concept}
Script: ${existingPlan.script}
Voiceover: ${existingPlan.voiceoverDirection}
Music: ${existingPlan.musicMood}
CTA: ${JSON.stringify(existingPlan.cta)}

Scenes:
${existingPlan.scenes.map((s: Scene, i: number) => `${i + 1}. [${s.duration}s] ${s.purpose} | ${s.visualDescription} | ${s.narration} | ${s.onScreenText}`).join("\n")}

USER FEEDBACK: ${feedback}

Return only JSON with the same plan schema. Keep factual claims grounded in the original product input. Do not invent features, testimonials, statistics, prices, or guarantees. Avoid banned generic phrases.`;

    const textResponse = await callGeminiWithTimeout(model, prompt, 25000);
    const parsed = extractJsonFromText(textResponse);
    if (!parsed) {
      return { ...existingPlan };
    }

    return normalizePlan(parsed, existingPlan);
  } catch (error) {
    console.error("Gemini revision error:", error);
    return { ...existingPlan };
  }
}
