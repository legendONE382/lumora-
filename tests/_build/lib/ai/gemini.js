"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateCreativePlan = generateCreativePlan;
exports.reviseCreativePlan = reviseCreativePlan;
const generative_ai_1 = require("@google/generative-ai");
const genAI = new generative_ai_1.GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
const SHOT_SCHEMA = {
    type: generative_ai_1.SchemaType.OBJECT,
    properties: {
        id: { type: generative_ai_1.SchemaType.STRING },
        sceneId: { type: generative_ai_1.SchemaType.STRING },
        duration: { type: generative_ai_1.SchemaType.NUMBER },
        purpose: { type: generative_ai_1.SchemaType.STRING },
        shotType: { type: generative_ai_1.SchemaType.STRING },
        visualSource: { type: generative_ai_1.SchemaType.STRING },
        visualDescription: { type: generative_ai_1.SchemaType.STRING },
        searchQuery: {
            type: generative_ai_1.SchemaType.OBJECT,
            properties: {
                primary: { type: generative_ai_1.SchemaType.STRING },
                alternatives: { type: generative_ai_1.SchemaType.ARRAY, items: { type: generative_ai_1.SchemaType.STRING } },
                orientation: { type: generative_ai_1.SchemaType.STRING },
                subject: { type: generative_ai_1.SchemaType.STRING },
                mood: { type: generative_ai_1.SchemaType.STRING },
                lighting: { type: generative_ai_1.SchemaType.STRING },
                shotType: { type: generative_ai_1.SchemaType.STRING },
                minDuration: { type: generative_ai_1.SchemaType.NUMBER },
            },
            required: ["primary", "alternatives", "orientation"],
        },
        mediaQueries: { type: generative_ai_1.SchemaType.ARRAY, items: { type: generative_ai_1.SchemaType.STRING } },
        cameraMovement: { type: generative_ai_1.SchemaType.STRING },
        animation: { type: generative_ai_1.SchemaType.STRING },
        transition: { type: generative_ai_1.SchemaType.STRING },
        soundEffect: { type: generative_ai_1.SchemaType.STRING },
        onScreenText: { type: generative_ai_1.SchemaType.STRING },
        captionText: { type: generative_ai_1.SchemaType.STRING },
        attribution: { type: generative_ai_1.SchemaType.OBJECT },
    },
    required: ["id", "sceneId", "duration", "purpose", "shotType", "visualSource", "visualDescription", "searchQuery"],
};
const SCENE_SCHEMA = {
    type: generative_ai_1.SchemaType.OBJECT,
    properties: {
        id: { type: generative_ai_1.SchemaType.STRING },
        duration: { type: generative_ai_1.SchemaType.NUMBER },
        purpose: { type: generative_ai_1.SchemaType.STRING },
        shotType: { type: generative_ai_1.SchemaType.STRING },
        visualSource: { type: generative_ai_1.SchemaType.STRING },
        narration: { type: generative_ai_1.SchemaType.STRING },
        captionText: { type: generative_ai_1.SchemaType.STRING },
        visualDescription: { type: generative_ai_1.SchemaType.STRING },
        onScreenText: { type: generative_ai_1.SchemaType.STRING },
        mediaQueries: { type: generative_ai_1.SchemaType.ARRAY, items: { type: generative_ai_1.SchemaType.STRING } },
        searchQueries: { type: generative_ai_1.SchemaType.ARRAY, items: { type: generative_ai_1.SchemaType.STRING } },
        shots: { type: generative_ai_1.SchemaType.ARRAY, items: SHOT_SCHEMA },
        cameraMovement: { type: generative_ai_1.SchemaType.STRING },
        animation: { type: generative_ai_1.SchemaType.STRING },
        transition: { type: generative_ai_1.SchemaType.STRING },
        soundEffect: { type: generative_ai_1.SchemaType.STRING },
        captionStyle: { type: generative_ai_1.SchemaType.STRING },
        attribution: { type: generative_ai_1.SchemaType.OBJECT },
        qualityWarnings: { type: generative_ai_1.SchemaType.ARRAY, items: { type: generative_ai_1.SchemaType.STRING } },
    },
    required: ["id", "duration", "purpose", "narration", "visualDescription", "onScreenText", "mediaQueries"],
};
const PLAN_SCHEMA = {
    type: generative_ai_1.SchemaType.OBJECT,
    properties: {
        title: { type: generative_ai_1.SchemaType.STRING },
        objective: { type: generative_ai_1.SchemaType.STRING },
        audience: { type: generative_ai_1.SchemaType.STRING },
        tone: { type: generative_ai_1.SchemaType.STRING },
        visualStyle: { type: generative_ai_1.SchemaType.STRING },
        duration: { type: generative_ai_1.SchemaType.NUMBER },
        aspectRatio: { type: generative_ai_1.SchemaType.STRING },
        concept: { type: generative_ai_1.SchemaType.STRING },
        script: { type: generative_ai_1.SchemaType.STRING },
        voiceoverDirection: { type: generative_ai_1.SchemaType.STRING },
        musicMood: { type: generative_ai_1.SchemaType.STRING },
        branding: {
            type: generative_ai_1.SchemaType.OBJECT,
            properties: {
                logoUrl: { type: generative_ai_1.SchemaType.STRING },
                primaryColor: { type: generative_ai_1.SchemaType.STRING },
                accentColor: { type: generative_ai_1.SchemaType.STRING },
                font: { type: generative_ai_1.SchemaType.STRING },
            },
        },
        cta: {
            type: generative_ai_1.SchemaType.OBJECT,
            properties: {
                text: { type: generative_ai_1.SchemaType.STRING },
                url: { type: generative_ai_1.SchemaType.STRING },
            },
            required: ["text"],
        },
        preset: { type: generative_ai_1.SchemaType.STRING },
        platform: { type: generative_ai_1.SchemaType.STRING },
        scenes: {
            type: generative_ai_1.SchemaType.ARRAY,
            items: SCENE_SCHEMA,
        },
        qualityWarnings: { type: generative_ai_1.SchemaType.ARRAY, items: { type: generative_ai_1.SchemaType.STRING } },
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
function buildFallbackPlan(url, text) {
    const topic = (text || url || "your product").trim();
    const title = topic.length > 60 ? topic.slice(0, 57) + "..." : topic;
    const now = Date.now();
    const scenes = [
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
            onScreenText: "Get started",
            mediaQueries: ["call to action", "button", "marketing"],
            cameraMovement: "none",
            animation: "button pulse",
            transition: "cut",
            captionStyle: "none",
        },
    ];
    return {
        title,
        objective: "conversion",
        audience: "People looking for a better way to solve this problem",
        tone: "clear, confident, helpful",
        visualStyle: "clean, modern, high contrast",
        duration: scenes.reduce((sum, s) => sum + s.duration, 0),
        aspectRatio: "9:16",
        concept: `A short-form advertisement introducing ${topic} through a problem, product demonstration, and clear next step.`,
        script: scenes.map((s) => s.narration).join(" "),
        voiceoverDirection: "Warm, confident, conversational pace. Emphasize the product name and the CTA.",
        musicMood: "energetic",
        branding: {},
        cta: { text: "Get started", url: url || "" },
        preset: "saas-product",
        platform: "tiktok",
        scenes,
        qualityWarnings: [],
    };
}
async function callGeminiWithTimeout(model, prompt, timeoutMs = 25000) {
    const timeoutPromise = new Promise((_, reject) => {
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
async function callGeminiWithStructuredOutput(model, prompt, timeoutMs = 25000) {
    const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error("Gemini request timed out")), timeoutMs);
    });
    const apiPromise = model
        .generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
            responseMimeType: "application/json",
            responseSchema: PLAN_SCHEMA,
        },
    })
        .then((result) => {
        const text = result.response.text();
        try {
            return JSON.parse(text);
        }
        catch {
            throw new Error("Gemini returned invalid structured JSON");
        }
    })
        .catch((err) => {
        throw err;
    });
    return Promise.race([apiPromise, timeoutPromise]);
}
async function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
function isRetryableGeminiError(error) {
    const message = typeof error?.message === "string" ? error.message : "";
    return message.includes("429") || message.includes("Too Many Requests") || message.includes("quota") || message.includes("Rate limit");
}
function extractRetryDelay(error) {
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
async function callGeminiWithRetry(model, prompt, timeoutMs = 25000, maxRetries = 2) {
    let attempt = 0;
    let lastError;
    while (attempt <= maxRetries) {
        try {
            return await callGeminiWithStructuredOutput(model, prompt, timeoutMs);
        }
        catch (error) {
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
function extractJsonFromText(text) {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch)
        return null;
    try {
        return JSON.parse(jsonMatch[0]);
    }
    catch {
        return null;
    }
}
function containsBanned(text) {
    const lower = text.toLowerCase();
    return BANNED_PHRASES.filter((phrase) => lower.includes(phrase));
}
function normalizeShot(shot, sceneId, index) {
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
function normalizeShotQuery(q) {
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
function buildShotMediaQueries(shot) {
    const sq = shot.searchQuery || {};
    const queries = [];
    if (typeof sq.primary === "string" && sq.primary.trim())
        queries.push(sq.primary);
    (Array.isArray(sq.alternatives) ? sq.alternatives : []).forEach((a) => {
        if (typeof a === "string" && a.trim())
            queries.push(a);
    });
    if (queries.length === 0 && typeof shot.mediaQueries === "string")
        queries.push(shot.mediaQueries);
    if (queries.length === 0 && Array.isArray(shot.mediaQueries))
        queries.push(...shot.mediaQueries.slice(0, 3));
    if (queries.length === 0 && typeof shot.visualDescription === "string")
        queries.push(shot.visualDescription);
    return queries.slice(0, 4);
}
function normalizeScene(scene, index, fallbackScene) {
    const shots = Array.isArray(scene.shots) && scene.shots.length > 0
        ? scene.shots.map((s) => normalizeShot(s, scene.id || `scene_${index + 1}`, index))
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
function normalizePlan(parsed, fallback) {
    const scenes = Array.isArray(parsed.scenes) && parsed.scenes.length > 0 ? parsed.scenes : fallback.scenes;
    const normalizedScenes = scenes.map((scene, index) => normalizeScene(scene, index, fallback.scenes[index] || fallback.scenes[0]));
    const warnings = [];
    const allText = [
        parsed.title,
        parsed.concept,
        parsed.script,
        ...normalizedScenes.flatMap((s) => [s.narration, s.onScreenText, s.visualDescription]),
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
        duration: typeof parsed.duration === "number" && parsed.duration > 0 ? parsed.duration : normalizedScenes.reduce((sum, s) => sum + s.duration, 0),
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
async function generateCreativePlan(url, text, options = {}) {
    const apiKey = process.env.GEMINI_API_KEY;
    const fallback = buildFallbackPlan(url, text);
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
        let lastError;
        for (const modelName of fallbackModels) {
            try {
                const model = genAI.getGenerativeModel({ model: modelName });
                parsed = await callGeminiWithRetry(model, prompt, 25000, 2);
                console.log("[creative] Gemini responded with model:", modelName);
                break;
            }
            catch (error) {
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
    }
    catch (error) {
        console.error("[creative] Gemini API error:", error);
        throw error;
    }
}
async function reviseCreativePlan(existingPlan, feedback) {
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
${existingPlan.scenes.map((s, i) => `${i + 1}. [${s.duration}s] ${s.purpose} | ${s.visualDescription} | ${s.narration} | ${s.onScreenText}`).join("\n")}

USER FEEDBACK: ${feedback}

Return only JSON with the same plan schema. Keep factual claims grounded in the original product input. Do not invent features, testimonials, statistics, prices, or guarantees. Avoid banned generic phrases.`;
        const textResponse = await callGeminiWithTimeout(model, prompt, 25000);
        const parsed = extractJsonFromText(textResponse);
        if (!parsed) {
            return { ...existingPlan };
        }
        return normalizePlan(parsed, existingPlan);
    }
    catch (error) {
        console.error("Gemini revision error:", error);
        return { ...existingPlan };
    }
}
