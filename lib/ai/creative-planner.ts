import type {
  CTA,
  CreativePlan,
  Scene,
  ScenePurpose,
  VideoCategory,
  VoicePerformance,
  VideoCategoryPreference,
  VideoObjective,
} from "../../types";

export const VIDEO_CATEGORIES: Array<{
  value: VideoCategoryPreference;
  label: string;
  description: string;
}> = [
  {
    value: "auto",
    label: "Automatic detection",
    description: "Let Lumora infer the right kind of video from your idea.",
  },
  {
    value: "advertisement",
    label: "Advertisement",
    description: "Promote a product, service, offer or brand.",
  },
  {
    value: "educational",
    label: "Educational",
    description: "Teach a subject with a clear, progressive explanation.",
  },
  {
    value: "motivational",
    label: "Motivational",
    description: "Inspire the viewer through an emotional progression.",
  },
  {
    value: "psychological",
    label: "Psychological / self-improvement",
    description: "Explore behaviour, emotion, mindset or personal growth.",
  },
  {
    value: "storytelling",
    label: "Storytelling",
    description: "Tell a character-led story with a turning point and resolution.",
  },
  {
    value: "documentary",
    label: "Documentary",
    description: "Inform with factual, real-world context and observational narration.",
  },
  {
    value: "explainer",
    label: "Explainer",
    description: "Break down a concept, process or idea visually.",
  },
  {
    value: "announcement",
    label: "Announcement",
    description: "Share news, an event, an update or a launch.",
  },
];

export const VIDEO_CATEGORY_LABELS: Record<VideoCategory, string> = {
  advertisement: "Advertisement",
  educational: "Educational",
  motivational: "Motivational",
  psychological: "Psychological / self-improvement",
  storytelling: "Storytelling",
  documentary: "Documentary",
  explainer: "Explainer",
  announcement: "Announcement",
};

export const CATEGORY_DEFAULT_OBJECTIVES: Record<VideoCategory, VideoObjective> = {
  advertisement: "persuade",
  educational: "teach",
  motivational: "inspire",
  psychological: "inform",
  storytelling: "tell a story",
  documentary: "inform",
  explainer: "explain",
  announcement: "announce",
};

export const CATEGORY_PURPOSES: Record<VideoCategory, ScenePurpose[]> = {
  advertisement: ["opening", "context", "demonstration", "evidence", "key-takeaway", "cta"],
  educational: ["opening", "introduce", "explain", "process", "example", "key-takeaway", "conclusion"],
  motivational: ["opening", "emotional-development", "turning-point", "reflection", "key-takeaway", "conclusion"],
  psychological: ["opening", "explain", "example", "reflection", "key-takeaway", "conclusion"],
  storytelling: ["opening", "context", "turning-point", "emotional-development", "reflection", "resolution"],
  documentary: ["opening", "context", "evidence", "example", "reflection", "conclusion"],
  explainer: ["opening", "introduce", "explain", "process", "example", "key-takeaway"],
  announcement: ["opening", "context", "evidence", "key-takeaway", "conclusion"],
};

export interface CreativeBrief {
  text?: string;
  url?: string;
  category?: unknown;
  contentType?: unknown;
  objective?: string;
  audience?: string;
  platform?: string;
  duration?: number;
  tone?: string;
  cta?: string;
  ctaUrl?: string;
}

export interface CreativeIntent {
  category: VideoCategory;
  categoryLabel: string;
  objective: VideoObjective | string;
  audience: string;
  platform: string;
  duration: number;
  tone: string;
  cta?: CTA;
  subject: string;
  explicitCategory: boolean;
  confidence: number;
  reasons: string[];
}

const AD_OBJECTIVES = new Set([
  "conversion",
  "convert",
  "consideration",
  "awareness",
  "launch",
  "sales",
  "purchase",
  "signup",
  "sign-up",
  "sign up",
  "traffic",
  "engagement",
]);

const CATEGORY_ALIASES: Record<string, VideoCategory> = {
  ad: "advertisement",
  ads: "advertisement",
  advert: "advertisement",
  advertisement: "advertisement",
  advertising: "advertisement",
  commercial: "advertisement",
  promo: "advertisement",
  promotional: "advertisement",
  product: "advertisement",
  education: "educational",
  educational: "educational",
  instructional: "educational",
  lesson: "educational",
  tutorial: "educational",
  teaching: "educational",
  motivation: "motivational",
  motivational: "motivational",
  inspiration: "motivational",
  inspirational: "motivational",
  psychology: "psychological",
  psychological: "psychological",
  "self-improvement": "psychological",
  "self improvement": "psychological",
  "self-help": "psychological",
  "personal-growth": "psychological",
  story: "storytelling",
  stories: "storytelling",
  storytelling: "storytelling",
  narrative: "storytelling",
  documentary: "documentary",
  factual: "documentary",
  reportage: "documentary",
  explainer: "explainer",
  explanation: "explainer",
  concept: "explainer",
  announcement: "announcement",
  announce: "announcement",
  news: "announcement",
  update: "announcement",
  social: "announcement",
};

export function normalizeVideoCategory(value: unknown): VideoCategory | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase().replace(/[_\s]+/g, "-");
  if (!normalized || normalized === "auto" || normalized === "automatic" || normalized === "automatic-detection" || normalized === "detect") {
    return null;
  }
  return CATEGORY_ALIASES[normalized] || null;
}

export function resolveStoredCategory(plan: Pick<CreativePlan, "contentType" | "objective">): VideoCategory {
  if (plan.contentType) return plan.contentType;
  // Plans saved before categories existed came from the advertising-only
  // planner. An empty objective is the pre-plan project stub.
  return plan.objective ? "advertisement" : "explainer";
}

function countMatches(text: string, pattern: RegExp): number {
  const matches = text.match(new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g"));
  return matches ? matches.length : 0;
}

function addScore(
  scores: Record<VideoCategory, number>,
  reasons: string[],
  category: VideoCategory,
  amount: number,
  reason: string
) {
  if (amount <= 0) return;
  scores[category] += amount;
  if (!reasons.includes(reason)) reasons.push(reason);
}

function inferDuration(text: string, supplied?: number): number {
  if (typeof supplied === "number" && Number.isFinite(supplied) && supplied >= 5) {
    return Math.min(120, Math.max(5, supplied));
  }
  const seconds = text.match(/\b(\d{1,3})\s*[- ]?\s*(?:second|seconds|sec|secs|s)\b/i);
  if (seconds) return Math.min(120, Math.max(5, parseInt(seconds[1], 10)));
  const minutes = text.match(/\b(\d{1,2})\s*[- ]?\s*(?:minute|minutes|min|mins)\b/i);
  if (minutes) return Math.min(120, Math.max(5, parseInt(minutes[1], 10) * 60));
  return 30;
}

function cleanSubject(text: string, url?: string): string {
  let subject = (text || "").trim();
  if (!subject && url) {
    try {
      subject = new URL(url).hostname.replace(/^www\./, "").replace(/\.(com|io|co|ai|app|org|net)$/i, "");
    } catch {
      subject = url;
    }
  }
  subject = subject
    .replace(/^\s*(?:please\s+)?(?:create|make|generate|produce|build|write)\s+(?:me\s+)?(?:a|an|the)?\s*/i, "")
    .replace(/^\s*(?:explain|describe|teach|show|tell|walk through)\s+/i, "")
    .replace(
      /^\s*(?:\d{1,3}\s*[- ]?\s*(?:second|seconds|sec|secs|minute|minutes|min|mins)\s*)?(?:(?:short|emotional|documentary-style|educational|instructional|motivational|inspirational|psychological|factual|animated|vertical|social)\s+)*(?:video|story|explainer|documentary|advertisement|ad|commercial|announcement)\s*(?:about|on|for|explaining|that|which)?\s*/i,
      ""
    )
    .replace(/\s+in\s+(?:a\s+)?\d{1,3}\s*[- ]?\s*(?:second|seconds|sec|secs|minute|minutes)\s+video\.?$/i, "")
    .replace(/\s+using\s+the\s+supplied.*$/i, "")
    .replace(/\s+/g, " ")
    .replace(/^[:\-–—\s]+|[:\-–—\s.]+$/g, "")
    .trim();

  if (!subject) subject = "your idea";
  return subject.slice(0, 120);
}

function titleCase(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 9)
    .map((word) => (word.length <= 2 && /^(a|an|the|of|to|in|on|for|and|or)$/i.test(word) ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(" ");
}

function topicVisuals(subject: string): string[] {
  const lower = subject.toLowerCase();
  if (/photosynth|plant|leaf|leaves|sunlight|chlorophyll|tree/.test(lower)) {
    return ["green leaves sunlight", "chlorophyll leaf diagram", "plant roots water", "sunlight through canopy", "plant growth time lapse"];
  }
  if (/lagos|traffic|commut|bus|road|city/.test(lower)) {
    return ["Lagos street traffic", "commuters at bus stop", "city road congestion", "people walking Lagos", "urban transport"];
  }
  if (/exam|student|school|study|test/.test(lower)) {
    return ["student studying desk", "students in exam hall", "student walking home", "student studying late", "student after exam"];
  }
  if (/fear|brave|courage|uncomfortable|afraid/.test(lower)) {
    return ["person facing fear", "person stepping forward", "runner at sunrise", "person on mountain trail", "silhouette walking toward light"];
  }
  if (/fear|anxiety|habit|mindset|brain|psychology|confidence/.test(lower)) {
    return ["thoughtful person window light", "person walking alone", "hands journaling", "calm breathing close up", "morning reflection"];
  }
  if (/software|app|product|platform|service/.test(lower)) {
    return ["software interface", "person using laptop", "team collaborating", "product screenshot"];
  }
  const short = subject.split(/\s+/).slice(0, 5).join(" ");
  return [short, `${short} example`, `${short} explained`, "documentary b-roll"];
}

function makeScene(
  id: string,
  duration: number,
  purpose: ScenePurpose,
  narration: string,
  visualDescription: string,
  onScreenText: string,
  mediaQueries: string[],
  options: Partial<Scene> = {}
): Scene {
  return {
    id,
    duration,
    purpose,
    shotType: options.shotType || "video",
    visualSource: options.visualSource || "stock",
    visualDescription,
    onScreenText,
    mediaQueries: Array.from(new Set(mediaQueries.filter(Boolean))),
    cameraMovement: options.cameraMovement || "slow push-in",
    animation: options.animation || "none",
    transition: options.transition || "fade",
    captionStyle: options.captionStyle || "group",
    qualityWarnings: options.qualityWarnings || [],
    ...options,
    narration,
    speechNarration: resolveSpeechNarration(narration, options.speechNarration),
  };
}

function fitScenesToDuration(scenes: Scene[], targetDuration: number): void {
  const total = scenes.reduce((sum, scene) => sum + scene.duration, 0);
  if (!total) return;
  const scale = targetDuration / total;
  for (const scene of scenes) {
    scene.duration = Math.max(2.5, Math.min(10, Math.round(scene.duration * scale * 10) / 10));
  }
  let difference = Math.round((targetDuration - scenes.reduce((sum, scene) => sum + scene.duration, 0)) * 10) / 10;
  let index = scenes.length - 1;
  while (Math.abs(difference) >= 0.1 && index >= 0) {
    const roomUp = 10 - scenes[index].duration;
    const roomDown = scenes[index].duration - 2.5;
    if (difference > 0) {
      const add = Math.min(roomUp, difference);
      scenes[index].duration = Math.round((scenes[index].duration + add) * 10) / 10;
      difference = Math.round((difference - add) * 10) / 10;
    } else {
      const remove = Math.min(roomDown, -difference);
      scenes[index].duration = Math.round((scenes[index].duration - remove) * 10) / 10;
      difference = Math.round((difference + remove) * 10) / 10;
    }
    index--;
  }
}

function buildMotivationalScenes(topic: string): Scene[] {
  const visuals = topicVisuals(topic);
  if (!/fear|brave|courage|uncomfortable|afraid/.test(topic.toLowerCase())) {
    return [
      makeScene("motivation_generic_1", 5, "opening", "The thing you want is usually on the other side of a difficult moment.", "A person standing at the edge of a quiet road or trail, early light, contemplative", "The difficult moment", [visuals[0], "person at crossroads", "early morning decision"]),
      makeScene("motivation_generic_2", 6, "emotional-development", "Progress rarely feels dramatic. It usually feels like choosing again.", "A close-up of hands returning to work, small consistent actions, natural light", "Choose again", [visuals[1], "hands working", "small consistent action"]),
      makeScene("motivation_generic_3", 5, "example", "Think of someone who kept going when quitting would have been easier.", "A person continuing a long walk or practice, steady movement, no staged triumph", "Keep going", [visuals[2], "person walking long road", "persistence"]),
      makeScene("motivation_generic_4", 5, "turning-point", "The turning point is rarely one leap. It is a decision repeated.", "A person taking one more step, then another, morning light ahead", "A decision repeated", [visuals[3], "person stepping forward", "morning light path"]),
      makeScene("motivation_generic_5", 4.5, "reflection", "You do not need perfect conditions. You need the next honest step.", "A quiet shot of someone moving forward with purpose, open space around them", "The next honest step", [visuals[0], "person walking with purpose", "open space"]),
      makeScene("motivation_generic_6", 4.5, "key-takeaway", "Keep moving. The evidence will follow.", "A final wide shot of forward movement, steady and grounded", "Keep moving", [visuals[1], "forward movement", "hopeful horizon"]),
    ];
  }
  return [
    makeScene("motivation_1", 5, "opening", "Fear often arrives just before the thing that matters.", "A person pausing in a doorway, natural light, shallow depth of field, quiet tension", "Before the leap", [visuals[0], "person pausing doorway", "nervous before a challenge"]),
    makeScene("motivation_2", 6, "emotional-development", "Being brave is not the absence of fear. It is choosing to move while you are afraid.", "Close-up of a clenched hand relaxing, then footsteps moving forward", "Move while afraid", ["close up hands courage", "person stepping forward", visuals[1]]),
    makeScene("motivation_3", 5, "example", "Think of a moment you almost said yes, but stayed quiet instead.", "A person in a meeting gathering the courage to speak, attentive faces around the table", "The moment you hesitate", ["person speaking in meeting", "quiet courage", visuals[2]]),
    makeScene("motivation_4", 5, "turning-point", "The moment you act, fear stops being in charge.", "A person stepping onto a stage, a trail, or a starting line at sunrise", "Act anyway", ["person starting line sunrise", "stepping into light", visuals[3]]),
    makeScene("motivation_5", 4.5, "reflection", "You do not need to feel ready. You need to take the next step.", "A slow shot of a person walking toward the light, breath visible in the air", "The next step", [visuals[4] || visuals[0], "person walking toward light", "hopeful silhouette"]),
    makeScene("motivation_6", 4.5, "key-takeaway", "Confidence is built in motion, not in waiting.", "A final wide shot of the person continuing forward, open sky and steady movement", "Confidence follows action", [visuals[0], "open sky walking forward", "hopeful horizon"]),
  ];
}

function buildEducationalScenes(topic: string): Scene[] {
  const lower = topic.toLowerCase();
  if (/photosynth|plant|leaf|leaves|sunlight|chlorophyll|tree/.test(lower)) {
    return [
      makeScene("education_1", 6, "opening", "Photosynthesis is how plants make their own food.", "Sunlight filtering through green leaves, macro detail, soft natural motion", "Plants make food", ["green leaves sunlight", "sunlight through leaves", "macro leaf"]),
      makeScene("education_2", 7, "introduce", "Inside the leaf, a green pigment called chlorophyll captures sunlight.", "Clear diagram of a leaf cross-section with chlorophyll labelled, animated highlight", "Chlorophyll captures light", ["chlorophyll leaf diagram", "leaf cross section", "green pigment"]),
      makeScene("education_3", 7, "process", "The plant takes water from the soil and carbon dioxide from the air.", "Roots drawing in water and tiny stomata opening on a leaf, simple animated labels", "Water + carbon dioxide", ["plant roots water", "leaf stomata diagram", "carbon dioxide plant"]),
      makeScene("education_4", 7, "process", "Sunlight powers a reaction that turns those ingredients into sugar.", "Animated diagram of sunlight, water and carbon dioxide combining into sugar", "Sunlight makes sugar", ["photosynthesis diagram", "sunlight energy plant", "sugar glucose plant"]),
      makeScene("education_5", 6, "example", "The plant uses that sugar for energy and releases oxygen back into the air.", "Time-lapse of a plant growing, with oxygen bubbles leaving a leaf", "Sugar for growth, oxygen out", ["plant growth time lapse", "oxygen bubbles leaf", "healthy green plant"]),
      makeScene("education_6", 6, "key-takeaway", "So every leaf works like a tiny solar-powered kitchen.", "A wide sunlit canopy, leaves moving gently in the breeze", "A tiny solar kitchen", ["sunlit tree canopy", "green forest sunlight", "leaves in breeze"]),
    ];
  }

  if (/fear|brave|courage|uncomfortable|anxiety/.test(lower)) {
    return [
      makeScene("education_fear_1", 6, "opening", "Courage is not the absence of fear. It is what we do while fear is present.", "A person pausing before a challenge, natural light, thoughtful expression", "Courage and fear", ["person facing fear", "thoughtful person window light", "nervous before challenge"]),
      makeScene("education_fear_2", 7, "introduce", "A useful way to understand courage is to separate the feeling from the action.", "A simple two-column diagram labelled feeling and action, clean and calm", "Feeling vs action", ["calm thought diagram", "human behaviour explainer", "person reflecting"]),
      makeScene("education_fear_3", 7, "explain", "Fear prepares the body for risk. Courage decides what happens next.", "Close-up of steady breathing, a hand relaxing, then a step forward", "Fear prepares, courage chooses", ["calm breathing close up", "person stepping forward", "hands courage"]),
      makeScene("education_fear_4", 7, "example", "Someone who speaks up in a meeting may still feel nervous. The action is the courage.", "A person speaking in a meeting, voice steady, attentive faces around the table", "Action is courage", ["person speaking in meeting", "quiet courage", "team discussion"]),
      makeScene("education_fear_5", 6, "process", "Small exposures can make uncertainty feel more manageable over time.", "A person taking one small step outside, then another, morning light", "Small steps", ["person stepping outside", "morning walk", "small steps forward"]),
      makeScene("education_fear_6", 6, "key-takeaway", "Courage is practiced in small decisions, not saved for perfect moments.", "A person walking forward with quiet confidence, open space ahead", "Practice courage", ["person walking forward", "hopeful open space", "quiet confidence"]),
    ];
  }

  const visuals = topicVisuals(topic);
  const shortTopic = topic.split(/\s+/).slice(0, 8).join(" ");
  return [
    makeScene("education_1", 6, "opening", `Let's make ${shortTopic} clear.`, "A clean title card over a relevant real-world scene, calm and uncluttered", shortTopic, [visuals[0], `${shortTopic} introduction`]),
    makeScene("education_2", 7, "introduce", "We start with the one idea everything else depends on.", "A simple visual metaphor or diagram introduces the core idea", "Start with the core idea", [visuals[1], `${shortTopic} diagram`], { shotType: "motion-graphic", visualSource: "motion" }),
    makeScene("education_3", 7, "explain", "Then we follow the process step by step.", "An ordered visual sequence shows each stage clearly, with room for labels", "Follow the process", [visuals[2], `${shortTopic} process`]),
    makeScene("education_4", 7, "example", "A concrete example shows how the pieces connect.", "A real-world example or demonstration that makes the explanation tangible", "See an example", [visuals[3], `${shortTopic} example`]),
    makeScene("education_5", 6, "key-takeaway", "Here is the part worth remembering.", "A clean summary card with the key idea and a supporting visual", "The key idea", [visuals[0], `${shortTopic} summary`], { shotType: "motion-graphic", visualSource: "motion" }),
  ];
}

function buildStorytellingScenes(topic: string): Scene[] {
  const lower = topic.toLowerCase();
  if (/exam|student|school|study|test|fail/.test(lower)) {
    return [
      makeScene("story_1", 6, "opening", "The student had one exam left, and everything depended on it.", "A teenage student at a desk at night, books open, warm lamp light, quiet room", "One exam left", ["student studying at night", "teenager desk books", "quiet study room"]),
      makeScene("story_2", 6, "context", "She had studied for weeks, but when the paper landed, the questions blurred.", "The same student in an exam hall, pencil frozen above the page, rows of desks", "The paper lands", ["students in exam hall", "teenager taking exam", "exam paper close up"]),
      makeScene("story_3", 6, "turning-point", "The result was not what she hoped for.", "The student alone with a result slip, shoulders lowered, soft window light", "Not the result she hoped for", ["student looking at exam result", "disappointed teenager", "quiet corridor school"]),
      makeScene("story_4", 6, "emotional-development", "For a few days, she wanted to put the books away for good.", "The student walking home in the rain, school bag heavy, reflective mood", "She wanted to quit", ["student walking home rain", "teenager with backpack", "reflective walk"]),
      makeScene("story_5", 6, "reflection", "Then she opened the same book again.", "The student returning to the desk, opening the same notebook, morning light", "She opened the book again", ["student studying morning light", "opening notebook", "teenager studying again"]),
      makeScene("story_6", 6, "resolution", "The second attempt was not easy, but it was hers.", "The student walking out of the exam room, tired but steady, a small smile", "She tried again", ["student leaving exam smiling", "teenager walking forward", "hopeful school corridor"]),
    ];
  }

  const visuals = topicVisuals(topic);
  return [
    makeScene("story_1", 6, "opening", `This is a story about ${topic}.`, "An establishing shot that introduces the central person or place, natural and specific", "A story begins", [visuals[0], `${topic} opening scene`]),
    makeScene("story_2", 6, "context", "At first, the path seemed clear.", "A calm everyday scene that establishes the character's ordinary world", "The ordinary world", [visuals[1], `${topic} everyday life`]),
    makeScene("story_3", 6, "turning-point", "Then something changed.", "A visual disruption: a door opening, a letter arriving, a sudden shift in light", "Then everything changed", [visuals[2], `${topic} turning point`]),
    makeScene("story_4", 6, "emotional-development", "The next few days were harder than expected.", "A quieter character moment that shows the emotional cost, without melodrama", "The hard part", [visuals[3], `${topic} emotional moment`]),
    makeScene("story_5", 6, "reflection", "The turning point came in a small decision.", "A close-up of a choice being made: a hand reaching, a step forward, a page turning", "A small decision", [visuals[0], `${topic} choice`]),
    makeScene("story_6", 6, "resolution", "What happened next was not perfect, but it was different.", "A final shot that shows change through body language and setting, not exposition", "A different ending", [visuals[1], `${topic} resolution`]),
  ];
}

function buildDocumentaryScenes(topic: string): Scene[] {
  const lower = topic.toLowerCase();
  if (/lagos|traffic|commut|bus|road|city/.test(lower)) {
    return [
      makeScene("documentary_1", 6, "opening", "In Lagos, the day often begins before the traffic does.", "An early morning Lagos street, buses and commuters already moving, observational camera", "Lagos wakes up", ["Lagos early morning street", "Lagos bus commuters", "city waking up"]),
      makeScene("documentary_2", 6, "context", "Commuters move through a city that is always working.", "A busy bus stop and crowded roadside, people waiting and boarding", "A city always moving", ["Lagos bus stop commuters", "crowded road Lagos", "people waiting transport"]),
      makeScene("documentary_3", 6, "evidence", "A short journey can shape the whole day.", "A commuter checking the time in traffic, hands on a steering wheel, crowded danfo bus", "The journey shapes the day", ["Lagos traffic commuter", "danfo bus interior", "person checking time traffic"]),
      makeScene("documentary_4", 6, "example", "For many people, the road is where work, family, and time collide.", "A commuter on a crowded bus looking out of the window, city passing by", "Work, family and time", ["commuter looking out bus window", "Lagos street life", "urban travel"]),
      makeScene("documentary_5", 6, "reflection", "The city keeps moving, one crowded route at a time.", "A wide shot of traffic at dusk, headlights and streetlights beginning to glow", "The city keeps moving", ["Lagos traffic dusk", "city road evening", "headlights traffic"]),
      makeScene("documentary_6", 6, "conclusion", "The road is not just infrastructure. It is part of daily life.", "A final observational shot of commuters walking home as the light fades", "Part of daily life", ["Lagos commuters evening", "people walking home city", "urban documentary"]),
    ];
  }

  const visuals = topicVisuals(topic);
  return [
    makeScene("documentary_1", 6, "opening", `This is ${topic}, seen through the people who live it.`, "An establishing documentary shot grounded in a real place and real people", topic, [visuals[0], `${topic} documentary opening`]),
    makeScene("documentary_2", 6, "context", "The story is in the everyday details.", "Observational footage of ordinary routines, natural light, no staged poses", "Everyday details", [visuals[1], `${topic} daily life`]),
    makeScene("documentary_3", 6, "evidence", "Context matters more than a single dramatic moment.", "A wider view that shows the environment and the systems around the subject", "The wider context", [visuals[2], `${topic} context`]),
    makeScene("documentary_4", 6, "example", "What does this mean for the people involved?", "A close, respectful portrait of someone affected by the subject", "The human experience", [visuals[3], `${topic} people`]),
    makeScene("documentary_5", 6, "reflection", "The picture is larger than one moment.", "A reflective transition: a landscape, a street, or a quiet detail after the main action", "A larger picture", [visuals[0], `${topic} reflection`]),
    makeScene("documentary_6", 6, "conclusion", "The story continues beyond this frame.", "A final observational shot that leaves room for thought", "Beyond this frame", [visuals[1], `${topic} closing scene`]),
  ];
}

function buildPsychologicalScenes(topic: string): Scene[] {
  const visuals = topicVisuals(topic);
  if (!/fear|anxiety|avoidance|habit|confidence|mindset/.test(topic.toLowerCase())) {
    return [
      makeScene("psychology_generic_1", 6, "opening", `${topic} is easier to understand when we look at the pattern beneath it.`, "A thoughtful person by a window, natural light, reflective atmosphere", topic, [visuals[0], `${topic} reflection`]),
      makeScene("psychology_generic_2", 6, "explain", "Our minds often repeat what feels familiar, even when it no longer serves us.", "A simple animated loop of a repeated action, calm colours and clear shapes", "The familiar pattern", [visuals[1], "abstract thought diagram", "human behaviour explainer"], { shotType: "motion-graphic", visualSource: "motion" }),
      makeScene("psychology_generic_3", 6, "example", "A small everyday moment can show the pattern at work.", "A person pausing in an ordinary routine, noticing their own reaction", "Notice the pattern", [visuals[2], "person everyday moment", "quiet realisation"]),
      makeScene("psychology_generic_4", 6, "reflection", "Noticing the pattern is the first step toward changing it.", "A close-up of a hand relaxing, a breath, a first deliberate step", "Awareness comes first", [visuals[3], "calm breathing close up", "person stepping forward"]),
      makeScene("psychology_generic_5", 6, "key-takeaway", "Change starts with awareness, then a different choice.", "A person walking forward with quiet confidence, open space ahead", "A different choice", [visuals[0], "person walking forward", "hopeful open space"]),
    ];
  }
  return [
    makeScene("psychology_1", 6, "opening", "Fear is a signal, not a verdict.", "A person sitting quietly by a window, thoughtful expression, soft natural light", "A signal, not a verdict", [visuals[0], "thoughtful person window", "quiet reflection"]),
    makeScene("psychology_2", 6, "explain", "Your brain tries to protect you from uncertainty.", "A simple animated diagram of a thought loop, calm colours, simple shapes", "The brain protects you", [visuals[1], "calm abstract thought diagram", "human behaviour explainer"], { shotType: "motion-graphic", visualSource: "motion" }),
    makeScene("psychology_3", 6, "example", "Avoidance brings relief now, but it can teach the brain that the fear was right.", "A person hesitating at a door, then walking away, then returning with intention", "Avoidance feels safer", [visuals[2], "person hesitating doorway", "walking away and returning"]),
    makeScene("psychology_4", 6, "reflection", "Small, repeated exposure changes the pattern.", "A close-up of steady breathing, a hand relaxing, a first step outside", "Small steps change the pattern", [visuals[3], "calm breathing close up", "person stepping outside"]),
    makeScene("psychology_5", 6, "key-takeaway", "The goal is not to feel no fear. It is to respond differently.", "A person walking forward with quiet confidence, open space ahead", "Respond differently", [visuals[0], "person walking forward", "hopeful open space"]),
  ];
}

function buildExplainerScenes(topic: string): Scene[] {
  const visuals = topicVisuals(topic);
  return [
    makeScene("explainer_1", 6, "opening", `Here is ${topic}, broken into clear pieces.`, "A clean title card over a relevant image, with a simple visual anchor", topic, [visuals[0], `${topic} introduction`]),
    makeScene("explainer_2", 6, "introduce", "First, the core idea.", "A simple diagram or labelled visual introduces the central concept", "The core idea", [visuals[1], `${topic} diagram`], { shotType: "motion-graphic", visualSource: "motion" }),
    makeScene("explainer_3", 6, "explain", "Next, how the pieces fit together.", "An animated sequence connects the main parts with labels and arrows", "How it fits together", [visuals[2], `${topic} process`], { shotType: "motion-graphic", visualSource: "motion" }),
    makeScene("explainer_4", 6, "example", "A concrete example makes it easier to see.", "A real-world example or demonstration that mirrors the diagram", "A concrete example", [visuals[3], `${topic} example`]),
    makeScene("explainer_5", 6, "key-takeaway", "That is the idea in one sentence.", "A clean summary card with the key takeaway and a supporting image", "The takeaway", [visuals[0], `${topic} summary`], { shotType: "motion-graphic", visualSource: "motion" }),
  ];
}

function buildAdvertisementScenes(topic: string, cta?: CTA): Scene[] {
  const visuals = topicVisuals(topic);
  const scenes: Scene[] = [
    makeScene("ad_1", 5, "opening", `Meet ${topic}.`, "A clean, confident product introduction using the supplied product name, no invented features", topic, [visuals[0], "product introduction"]),
    makeScene("ad_2", 6, "context", "If the old way feels slower than it should, this is for you.", "A relatable everyday moment that establishes the problem, grounded in the supplied description", "A better way", [visuals[1], "person everyday work", "relatable problem"]),
    makeScene("ad_3", 6, "demonstration", "Here is a first look at how it works.", "Use the supplied product screenshot or screen recording; do not substitute an unrelated product", "See it in action", [visuals[3], "product demonstration", "software interface"], { shotType: "screenshot", visualSource: "product" }),
    makeScene("ad_4", 5, "evidence", "The goal is simple: make the work feel lighter.", "A supporting visual that reflects the supplied product description without inventing claims", "The benefit", [visuals[1], "person using product", "everyday benefit"]),
  ];
  if (cta) {
    scenes.push(makeScene("ad_5", 5, "cta", cta.text, "A clear, restrained end card with the call to action and the supplied URL", cta.text, ["call to action card", "clean end card"], { shotType: "motion-graphic", visualSource: "motion", captionStyle: "none" }));
  }
  return scenes;
}

function buildAnnouncementScenes(topic: string, cta?: CTA): Scene[] {
  const visuals = topicVisuals(topic);
  const scenes: Scene[] = [
    makeScene("announcement_1", 6, "opening", `An announcement about ${topic}.`, "A clear opening card or establishing shot that names the announcement", topic, [visuals[0], `${topic} announcement`]),
    makeScene("announcement_2", 6, "context", "Here is what is happening.", "A simple visual sequence that presents the key information without inventing details", "What is happening", [visuals[1], `${topic} details`]),
    makeScene("announcement_3", 6, "evidence", "The details that matter most.", "A clean information card or real-world scene that supports the announcement", "The key details", [visuals[2], `${topic} key details`]),
    makeScene("announcement_4", 6, "conclusion", "That is the update.", "A calm closing shot that leaves the key message visible", "The update", [visuals[0], `${topic} closing`]),
  ];
  if (cta) {
    scenes.push(makeScene("announcement_5", 5, "cta", cta.text, "A simple end card with the requested call to action", cta.text, ["announcement end card", "event details"], { shotType: "motion-graphic", visualSource: "motion", captionStyle: "none" }));
  }
  return scenes;
}

function categoryPresentation(category: VideoCategory): {
  preset: string;
  musicMood: string;
  visualStyle: string;
  voiceoverDirection: string;
} {
  switch (category) {
    case "advertisement":
      return {
        preset: "premium-saas-product",
        musicMood: "energetic",
        visualStyle: "clean, confident, product-led, high contrast",
        voiceoverDirection: "Warm, confident and specific. Emphasize only the supplied product details and the requested action.",
      };
    case "educational":
      return {
        preset: "modern-explainer",
        musicMood: "corporate",
        visualStyle: "clear, bright, diagram-friendly, uncluttered",
        voiceoverDirection: "Clear, patient and friendly. Explain one idea at a time and pause for visual examples.",
      };
    case "motivational":
      return {
        preset: "high-energy-motivational",
        musicMood: "dramatic",
        visualStyle: "cinematic, human, natural light, emotionally grounded",
        voiceoverDirection: "Warm, direct and unhurried. Speak to one person; let the emotion come from the words and images.",
      };
    case "psychological":
      return {
        preset: "modern-explainer",
        musicMood: "cinematic",
        visualStyle: "thoughtful, naturalistic, metaphor-led, calm",
        voiceoverDirection: "Measured and reflective. Use concrete examples instead of slogans or sales language.",
      };
    case "storytelling":
      return {
        preset: "dark-cinematic-documentary",
        musicMood: "cinematic",
        visualStyle: "cinematic, character-led, continuous visual language",
        voiceoverDirection: "Natural storyteller. Let the character's choices and consequences carry the emotion.",
      };
    case "documentary":
      return {
        preset: "dark-cinematic-documentary",
        musicMood: "cinematic",
        visualStyle: "observational, real-world, natural light, factual",
        voiceoverDirection: "Grounded and informative. Do not invent statistics, sources, or historical footage.",
      };
    case "explainer":
      return {
        preset: "modern-explainer",
        musicMood: "corporate",
        visualStyle: "clean, diagram-led, structured, bright",
        voiceoverDirection: "Clear and structured. Build understanding step by step with labels and examples.",
      };
    case "announcement":
      return {
        preset: "modern-explainer",
        musicMood: "energetic",
        visualStyle: "clean, direct, informational, contemporary",
        voiceoverDirection: "Bright and direct. State the news clearly without inventing details.",
      };
  }
}

const DEFAULT_VOICE_ID = "en_US-libritts_r-medium";

const VOICE_PERFORMANCE_DEFAULTS: Record<VideoCategory, Omit<VoicePerformance, "voiceId" | "language" | "accent">> = {
  advertisement: {
    deliveryStyle: "confident, engaging and conversational",
    emotionalQuality: "assured and enthusiastic without sounding exaggerated",
    pace: "natural",
    energy: "medium",
    warmth: "warm",
    emphasis: "balanced",
    pauseStrategy: "natural",
    performanceDirection:
      "Confident, engaging and persuasive without sounding exaggerated or aggressive. Sound like a real person showing something useful to a friend, not an announcer reading a script. Keep the product claims grounded in the supplied information.",
  },
  educational: {
    deliveryStyle: "friendly, clear and conversational",
    emotionalQuality: "curious, patient and encouraging",
    pace: "measured",
    energy: "medium",
    warmth: "warm",
    emphasis: "balanced",
    pauseStrategy: "deliberate",
    performanceDirection:
      "Friendly, clear and conversational. Explain ideas as though speaking to an interested student. Give unfamiliar concepts enough room to be understood, and let the sentence rhythm follow the logic of the explanation.",
  },
  motivational: {
    deliveryStyle: "warm, grounded and sincere",
    emotionalQuality: "hopeful, honest and quietly confident",
    pace: "measured",
    energy: "medium",
    warmth: "intimate",
    emphasis: "balanced",
    pauseStrategy: "deliberate",
    performanceDirection:
      "Warm, grounded and sincere. Speak like someone sharing genuine advice with another person. Build confidence gradually without sounding like a public speaker selling something. Let the pauses do some of the emotional work.",
  },
  psychological: {
    deliveryStyle: "calm, reflective and intimate",
    emotionalQuality: "thoughtful and non-judgmental",
    pace: "slow",
    energy: "low",
    warmth: "warm",
    emphasis: "restrained",
    pauseStrategy: "deliberate",
    performanceDirection:
      "Calm, reflective and intimate. Speak as though thinking through the idea with the listener. Use measured pacing and restrained emphasis; do not turn psychological ideas into slogans or motivational performance.",
  },
  storytelling: {
    deliveryStyle: "expressive, natural and character-led",
    emotionalQuality: "believable and emotionally present",
    pace: "measured",
    energy: "medium",
    warmth: "warm",
    emphasis: "expressive",
    pauseStrategy: "dramatic",
    performanceDirection:
      "Expressive but believable. Let the narration follow the emotional development of the story. Pause naturally before important revelations, but do not overact or announce the emotion.",
  },
  documentary: {
    deliveryStyle: "calm, composed and observational",
    emotionalQuality: "curious, grounded and restrained",
    pace: "measured",
    energy: "low",
    warmth: "neutral",
    emphasis: "restrained",
    pauseStrategy: "deliberate",
    performanceDirection:
      "Calm, composed and observant. Use measured pacing and restrained emotional emphasis. Avoid exaggerated announcer delivery; let the facts and the images carry the weight.",
  },
  explainer: {
    deliveryStyle: "clear, structured and conversational",
    emotionalQuality: "curious and helpful",
    pace: "natural",
    energy: "medium",
    warmth: "warm",
    emphasis: "balanced",
    pauseStrategy: "natural",
    performanceDirection:
      "Clear, structured and conversational. Walk through the idea one step at a time. Use natural pauses at transitions, and make the explanation feel spoken rather than read from a document.",
  },
  announcement: {
    deliveryStyle: "bright, direct and friendly",
    emotionalQuality: "positive and clear",
    pace: "natural",
    energy: "medium",
    warmth: "warm",
    emphasis: "balanced",
    pauseStrategy: "short",
    performanceDirection:
      "Bright, direct and friendly. State the news clearly and naturally. Do not invent urgency, drama or details that are not in the announcement.",
  },
};

export function buildVoicePerformance(category: VideoCategory, tone?: string): VoicePerformance {
  const base = VOICE_PERFORMANCE_DEFAULTS[category] || VOICE_PERFORMANCE_DEFAULTS.explainer;
  return {
    voiceId: process.env.PIPER_MODEL || DEFAULT_VOICE_ID,
    language: "en-US",
    accent: "American English",
    ...base,
    performanceDirection: tone?.trim()
      ? `${base.performanceDirection} Match the requested overall tone where it is compatible with this delivery: ${tone.trim()}.`
      : base.performanceDirection,
  };
}

export function normalizeVoicePerformance(value: unknown, category: VideoCategory, tone?: string): VoicePerformance {
  const fallback = buildVoicePerformance(category, tone);
  if (!value || typeof value !== "object") return fallback;
  const input = value as Partial<VoicePerformance>;
  const pick = <T extends string>(candidate: unknown, allowed: readonly T[], fallbackValue: T): T =>
    typeof candidate === "string" && allowed.includes(candidate as T) ? (candidate as T) : fallbackValue;
  return {
    // The voice model is deployment configuration, not a creative choice.
    // Ignore arbitrary model names the planner may remember from training.
    voiceId: fallback.voiceId,
    language: typeof input.language === "string" && input.language.trim() ? input.language.trim() : fallback.language,
    accent: typeof input.accent === "string" && input.accent.trim() ? input.accent.trim() : fallback.accent,
    deliveryStyle: typeof input.deliveryStyle === "string" && input.deliveryStyle.trim() ? input.deliveryStyle.trim() : fallback.deliveryStyle,
    emotionalQuality: typeof input.emotionalQuality === "string" && input.emotionalQuality.trim() ? input.emotionalQuality.trim() : fallback.emotionalQuality,
    pace: pick(input.pace, ["slow", "measured", "natural", "brisk"] as const, fallback.pace),
    energy: pick(input.energy, ["low", "medium", "high"] as const, fallback.energy),
    warmth: pick(input.warmth, ["neutral", "warm", "intimate"] as const, fallback.warmth),
    emphasis: pick(input.emphasis, ["restrained", "balanced", "expressive"] as const, fallback.emphasis),
    pauseStrategy: pick(input.pauseStrategy, ["short", "natural", "deliberate", "dramatic"] as const, fallback.pauseStrategy),
    performanceDirection:
      typeof input.performanceDirection === "string" && input.performanceDirection.trim()
        ? input.performanceDirection.trim()
        : fallback.performanceDirection,
  };
}

const CONTRACTIONS: Array<[RegExp, string]> = [
  [/\bdo not\b/gi, "don't"],
  [/\bdoes not\b/gi, "doesn't"],
  [/\bdid not\b/gi, "didn't"],
  [/\bis not\b/gi, "isn't"],
  [/\bare not\b/gi, "aren't"],
  [/\bwas not\b/gi, "wasn't"],
  [/\bwere not\b/gi, "weren't"],
  [/\bhave not\b/gi, "haven't"],
  [/\bhas not\b/gi, "hasn't"],
  [/\bhad not\b/gi, "hadn't"],
  [/\bcannot\b/gi, "can't"],
  [/\bcould not\b/gi, "couldn't"],
  [/\bwould not\b/gi, "wouldn't"],
  [/\bshould not\b/gi, "shouldn't"],
  [/\bwill not\b/gi, "won't"],
  [/\byou are\b(?=\s+[A-Za-z])/gi, "you're"],
  [/\bwe are\b(?=\s+[A-Za-z])/gi, "we're"],
  [/\bthey are\b(?=\s+[A-Za-z])/gi, "they're"],
  [/\bit is\b/gi, "it's"],
  [/\bthat is\b/gi, "that's"],
  [/\bthere is\b/gi, "there's"],
  [/\bI am\b/g, "I'm"],
];

/**
 * Converts written narration into a safer spoken form without adding words or
 * changing factual meaning. Used for local plans and legacy stored plans.
 */
export function prepareSpokenNarration(text: string): string {
  let spoken = (text || "")
    .replace(/\[(?:pause|beat|emphasis|whisper|slowly)\]/gi, "")
    .replace(/\((?:pause|beat|emphasis|whisper|slowly)\)/gi, "")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();

  for (const [pattern, replacement] of CONTRACTIONS) {
    spoken = spoken.replace(pattern, (match) =>
      /^[A-Z]/.test(match) ? replacement.charAt(0).toUpperCase() + replacement.slice(1) : replacement
    );
  }

  if (spoken && !/[.!?]$/.test(spoken)) spoken += ".";
  return spoken;
}

const REASONING_PATTERNS: RegExp[] = [
  /^\s*(?:okay|ok|sure|certainly|here(?:'s| is)|i(?:'ll| will| need| should| must| can)|we (?:need|should|will|must)|let'?s|let me|the user|the brief|this (?:script|video|plan|narration)|scene\s+\d+|shot\s+\d+|step\s+\d+|analysis|reasoning|chain of thought|title|objective|audience|tone|duration|concept|script|voiceover|voiceperformance|scenes?|visual|narration|speechnarration)\b/i,
  /\bthe user (?:wants|asked|requested|needs|provided|is asking)\b/i,
  /\b(?:i|we) (?:need|should|will|must|can|am going|are going) to (?:create|write|make|produce|craft|generate|ensure|use|include|avoid|keep|focus|build|return|provide)\b/i,
  /\b(?:the|this) (?:script|video|narration|scene|plan|response|output|shot) (?:should|needs to|must|will|is going to)\b/i,
  /\b(?:target|requested|desired) (?:duration|length)\b/i,
  /\b(?:here is|here's) (?:a|the|my|your) (?:plan|script|breakdown|video|response)\b/i,
  /\b(?:as an ai|language model|chain of thought|internal notes|let me think)\b/i,
  /^\s*(?:we|the camera|cut to|fade in|close-up|wide shot|on screen)\b/i,
  /\b(?:camera|footage|b-roll|voiceover|on-screen text)\b/i,
];

const COMPARISON_STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "you", "are",
  "was", "were", "have", "has", "had", "not", "but", "they", "them", "their",
  "its", "into", "when", "what", "who", "why", "how", "all", "can", "will",
]);

/**
 * Planner reasoning occasionally leaks into speechNarration. It must never be
 * sent to TTS: the spoken text has to match the scene narration shown in the UI.
 */
export function looksLikePlanningReasoning(text: string): boolean {
  const raw = (text || "").trim();
  if (!raw) return false;
  if (/^\s*(?:[-*•]|\d+[.)])\s+/m.test(raw)) return true;
  if (/[{}[\]]/.test(raw)) return true;
  return REASONING_PATTERNS.some((pattern) => pattern.test(raw));
}

function comparisonWords(text: string): Set<string> {
  return new Set(
    prepareSpokenNarration(text)
      .toLowerCase()
      .replace(/[^a-z0-9'\s]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 2 && !COMPARISON_STOP_WORDS.has(word))
  );
}

/**
 * Accepts a model-provided spoken variant only when it is a close, non-meta
 * rewrite of the scene narration. Anything else falls back to the narration
 * that the user actually sees in the script.
 */
export function resolveSpeechNarration(narration: string, candidate?: string): string {
  const narrationText = (narration || "").trim();
  const baseIsReasoning = looksLikePlanningReasoning(narrationText);
  const base = baseIsReasoning ? "" : prepareSpokenNarration(narrationText);
  if (!candidate || !candidate.trim()) return base;

  const raw = candidate.trim();
  if (/\r?\n/.test(raw) || looksLikePlanningReasoning(raw)) return base;

  const proposed = prepareSpokenNarration(raw);
  if (!proposed || looksLikePlanningReasoning(proposed)) return base;
  if (baseIsReasoning) return proposed;
  if (!base) return proposed;

  if (proposed.length > base.length * 1.65 + 40) return base;

  const baseWords = comparisonWords(base);
  const proposedWords = comparisonWords(proposed);
  if (baseWords.size >= 5 && proposedWords.size >= 5) {
    let shared = 0;
    for (const word of baseWords) if (proposedWords.has(word)) shared++;
    const overlap = shared / Math.max(baseWords.size, proposedWords.size);
    if (overlap < 0.3) return base;
  }

  return proposed;
}

function buildScenesForCategory(category: VideoCategory, topic: string, cta?: CTA): Scene[] {
  switch (category) {
    case "advertisement":
      return buildAdvertisementScenes(topic, cta);
    case "educational":
      return buildEducationalScenes(topic);
    case "motivational":
      return buildMotivationalScenes(topic);
    case "psychological":
      return buildPsychologicalScenes(topic);
    case "storytelling":
      return buildStorytellingScenes(topic);
    case "documentary":
      return buildDocumentaryScenes(topic);
    case "explainer":
      return buildExplainerScenes(topic);
    case "announcement":
      return buildAnnouncementScenes(topic, cta);
  }
}

export function classifyVideoRequest(input: CreativeBrief): CreativeIntent {
  const text = [input.text, input.url].filter(Boolean).join("\n");
  const lower = text.toLowerCase();
  const explicitCategory = normalizeVideoCategory(input.category ?? input.contentType);
  const reasons: string[] = [];
  const scores: Record<VideoCategory, number> = {
    advertisement: 0,
    educational: 0,
    motivational: 0,
    psychological: 0,
    storytelling: 0,
    documentary: 0,
    explainer: 0,
    announcement: 0,
  };

  if (explicitCategory) {
    reasons.push(`User explicitly selected ${explicitCategory}`);
  } else {
    // Advertisement signals are strong only when the brief is actually promotional.
    addScore(scores, reasons, "advertisement", countMatches(lower, /\badvertis(?:e|ement|ing)\b/) * 14, "explicit advertisement wording");
    addScore(scores, reasons, "advertisement", countMatches(lower, /\b(?:commercial|promo|promotional|marketing video|sales video|product video)\b/) * 6, "promotional video wording");
    addScore(scores, reasons, "advertisement", countMatches(lower, /\bmy (?:software|product|app|business|company|service)\b/) * 6, "first-person product request");
    addScore(scores, reasons, "advertisement", countMatches(lower, /\b(?:product description|screenshots?|product demo|call to action|cta|buy now|shop now|discount|limited time|conversion)\b/) * 3, "product-marketing detail");
    addScore(scores, reasons, "advertisement", countMatches(lower, /\b(?:product|software|app|brand|company|business|service)\b/) * 1.5, "commercial subject");

    addScore(scores, reasons, "educational", countMatches(lower, /\b(?:educational|education|lesson|teach|teaching|tutorial|curriculum|classroom|students?|pupils?|learning)\b/) * 7, "teaching or classroom wording");
    addScore(scores, reasons, "educational", countMatches(lower, /\b(?:for|to)\s+(?:a\s+)?(?:\d{1,2}[- ]year[- ]old|kids?|children|beginners?|students?)\b/) * 6, "explanation aimed at learners");
    addScore(scores, reasons, "educational", countMatches(lower, /\b(?:photosynthesis|biology|physics|chemistry|mathematics?|science|history|geography)\b/) * 3, "school subject");
    addScore(scores, reasons, "educational", countMatches(lower, /\bexplain(?:s|ing|ed)?\b/) * 2, "explanation request");

    addScore(scores, reasons, "motivational", countMatches(lower, /\b(?:motivational|motivation|inspirational|inspiration|inspire|inspiring)\b/) * 12, "motivational wording");
    addScore(scores, reasons, "motivational", countMatches(lower, /\b(?:brave|bravery|courage|courageous|fear|afraid|uncomfortable|overcome|resilience|perseverance|take action|keep going|never give up)\b/) * 2, "courage and action language");

    addScore(scores, reasons, "psychological", countMatches(lower, /\b(?:psychology|psychological|self[- ]improvement|self[- ]help|mental health|mindset|habit|behaviou?ral|anxiety|confidence|self[- ]esteem|therapy|trauma|emotion regulation|brain)\b/) * 8, "psychology or self-improvement wording");

    addScore(scores, reasons, "storytelling", countMatches(lower, /\b(?:story|stories|storytelling|narrative|character|protagonist|once upon|fable|tale)\b/) * 10, "story or narrative wording");
    addScore(scores, reasons, "storytelling", countMatches(lower, /\b(?:fails?|failure|tries again|second chance|turning point|friendship|family|journey)\b/) * 2, "character progression wording");

    addScore(scores, reasons, "documentary", countMatches(lower, /\b(?:documentary|documentary-style|factual|reportage|investigat(?:e|ion|ive))\b/) * 14, "documentary wording");
    addScore(scores, reasons, "documentary", countMatches(lower, /\b(?:real[- ]world|society|commuters?|traffic|urban|environment|history of|how .* affects)\b/) * 3, "real-world subject");

    addScore(scores, reasons, "explainer", countMatches(lower, /\b(?:explainer|break(?:ing)? down|concept breakdown|visual explanation|diagram|what is|how does .* work|why .* happens)\b/) * 7, "concept-explanation wording");
    addScore(scores, reasons, "explainer", countMatches(lower, /\bexplain(?:s|ing|ed)?\b/) * 2, "explanation request");

    addScore(scores, reasons, "announcement", countMatches(lower, /\b(?:announcement|announce|announcing|news|update|event|launch event|we(?:'re| are) launching)\b/) * 10, "announcement wording");
  }

  let category: VideoCategory;
  let confidence: number;
  if (explicitCategory) {
    category = explicitCategory;
    confidence = 1;
  } else {
    const ranked = (Object.entries(scores) as Array<[VideoCategory, number]>).sort((a, b) => b[1] - a[1]);
    const topScore = ranked[0]?.[1] || 0;
    if (topScore < 3) {
      category = "explainer";
      confidence = 0.35;
      reasons.push("No strong genre signal; using a neutral explainer structure");
    } else {
      category = ranked[0][0];
      confidence = Math.min(1, topScore / 20);
      reasons.push(`Detected ${category} signals (score ${topScore})`);
    }
  }

  const suppliedObjective = (input.objective || "").trim();
  const defaultObjective = CATEGORY_DEFAULT_OBJECTIVES[category];
  let objective: string = defaultObjective;
  if (suppliedObjective) {
    const normalizedObjective = suppliedObjective.toLowerCase();
    const isAdObjective = AD_OBJECTIVES.has(normalizedObjective);
    if (category === "advertisement" || !isAdObjective) {
      objective = suppliedObjective;
    } else {
      reasons.push(`Ignored advertising objective "${suppliedObjective}" for ${category} content`);
    }
  }

  const ctaText = (input.cta || "").trim();
  const cta: CTA | undefined =
    ctaText && (category === "advertisement" || category === "announcement")
      ? { text: ctaText, url: input.ctaUrl || input.url || "" }
      : undefined;

  return {
    category,
    categoryLabel: VIDEO_CATEGORY_LABELS[category],
    objective,
    audience: (input.audience || "").trim() || "A general audience",
    platform: (input.platform || "").trim() || "tiktok",
    duration: inferDuration(text, input.duration),
    tone: (input.tone || "").trim() || "clear, natural, appropriate to the subject",
    cta,
    subject: cleanSubject(text, input.url),
    explicitCategory: !!explicitCategory,
    confidence,
    reasons,
  };
}

function buildFallbackTitle(category: VideoCategory, topic: string): string {
  const lower = topic.toLowerCase();
  switch (category) {
    case "motivational":
      if (/fear|brave|courage|uncomfortable/.test(lower)) return "Face Fear and Take Action";
      return titleCase(topic);
    case "educational":
      if (/photosynth|plant|leaf/.test(lower)) return "Photosynthesis, Simply Explained";
      if (/fear|brave|courage|uncomfortable/.test(lower)) return "Understanding Courage and Fear";
      return `${titleCase(topic)}, Explained`;
    case "storytelling":
      if (/exam|student|school|fail/.test(lower)) return "Try Again";
      return titleCase(topic);
    case "documentary":
      if (/lagos|traffic|commut/.test(lower)) return "Lagos Traffic and Everyday Commuters";
      return titleCase(topic);
    case "psychological":
      if (/fear|anxiety/.test(lower)) return "Fear Is a Signal, Not a Verdict";
      return titleCase(topic);
    case "explainer":
      return `${titleCase(topic)}, Explained`;
    case "advertisement":
    case "announcement":
      return titleCase(topic);
  }
}

export function buildFallbackPlan(input: CreativeBrief): CreativePlan {
  const intent = classifyVideoRequest(input);
  const topic = intent.subject;
  const presentation = categoryPresentation(intent.category);
  const isAdvertisement = intent.category === "advertisement";
  const effectiveCta = isAdvertisement ? intent.cta || { text: "Learn more", url: "" } : intent.cta;
  const scenes = buildScenesForCategory(intent.category, topic, effectiveCta);
  fitScenesToDuration(scenes, intent.duration);

  const totalDuration = Math.round(scenes.reduce((sum, scene) => sum + scene.duration, 0) * 10) / 10;
  const title = buildFallbackTitle(intent.category, topic).slice(0, 70);
  const conceptByCategory: Record<VideoCategory, string> = {
    advertisement: `A concise product story for ${topic}, using only the supplied information and a clear next step.`,
    educational: `A clear, progressive explanation of ${topic}, built around understanding rather than promotion.`,
    motivational: `A grounded motivational piece about ${topic}, built on human experience and a believable emotional arc.`,
    psychological: `A thoughtful exploration of ${topic}, using examples and reflection rather than promotion.`,
    storytelling: `A character-led story about ${topic}, with a turning point and a natural resolution.`,
    documentary: `An observational, factual piece about ${topic}, grounded in real-world context without invented claims.`,
    explainer: `A structured visual explanation of ${topic}, moving from the core idea to a concrete example.`,
    announcement: `A clear announcement about ${topic}, presenting only the information supplied.`,
  };

  const warnings = [
    "Fallback plan used: Gemini was unavailable, so Lumora used a deterministic genre-aware plan.",
  ];
  if (isAdvertisement) {
    warnings.push("No product-specific claims were invented; verify the supplied product details and screenshots before publishing.");
  }
  if (intent.category === "documentary") {
    warnings.push("Fallback documentary plans use observational language and do not add statistics, sources or historical claims.");
  }

  const draft: CreativePlan = {
    title,
    contentType: intent.category,
    objective: intent.objective,
    audience: intent.audience,
    tone: intent.tone,
    visualStyle: presentation.visualStyle,
    duration: totalDuration,
    aspectRatio: "9:16",
    concept: conceptByCategory[intent.category],
    script: scenes.map((scene) => scene.speechNarration || scene.narration).join(" "),
    voiceoverDirection: presentation.voiceoverDirection,
    voicePerformance: buildVoicePerformance(intent.category, intent.tone),
    voiceEngine: "piper",
    musicMood: presentation.musicMood,
    branding: {},
    cta: effectiveCta,
    preset: presentation.preset,
    platform: intent.platform,
    planningSource: "fallback",
    scenes,
    qualityWarnings: warnings,
  };
  const validation = validateAndRepairPlan(draft, intent);
  return {
    ...validation.plan,
    planningSource: "fallback",
    qualityWarnings: validation.warnings,
  };
}

const PRODUCT_LANGUAGE = /\b(?:our|my|the)\s+(?:product|app|software|platform|service|company)\b|\b(?:download|install|sign up|signup|get started|try it today|book a demo|buy now|shop now|subscribe|visit\s+\S+\.(?:com|io|co|ai|app|org|net)|product demo|dashboard|app interface|software interface|limited time offer)\b/i;

function isAdObjective(objective: string): boolean {
  return AD_OBJECTIVES.has(objective.trim().toLowerCase());
}

function normalizePurpose(purpose: unknown, category: VideoCategory, index: number): ScenePurpose {
  const allowed = new Set<ScenePurpose>([
    "hook", "pain", "intro", "demo", "benefit", "cta",
    "opening", "context", "introduce", "curiosity", "explain", "example", "evidence",
    "demonstration", "process", "emotional-development", "turning-point", "reflection",
    "key-takeaway", "conclusion", "resolution",
  ]);
  if (typeof purpose === "string" && allowed.has(purpose as ScenePurpose)) {
    const legacyMap: Record<string, ScenePurpose> = {
      hook: "opening",
      pain: "context",
      intro: "introduce",
      demo: "demonstration",
      benefit: "key-takeaway",
    };
    const mapped = legacyMap[purpose] || (purpose as ScenePurpose);
    if (mapped === "cta" && category !== "advertisement" && category !== "announcement") {
      return "conclusion";
    }
    return mapped;
  }
  const defaults = CATEGORY_PURPOSES[category];
  return defaults[index % defaults.length] || "opening";
}

export interface PlanValidation {
  plan: CreativePlan;
  passed: boolean;
  warnings: string[];
  failures: string[];
}

/**
 * Deterministic safety net for generated plans. This intentionally does not
 * depend on a second model call: obvious category, CTA and product-pitch
 * mismatches are corrected or rejected locally.
 */
export function validateAndRepairPlan(plan: CreativePlan, intent: CreativeIntent): PlanValidation {
  const warnings: string[] = [...(plan.qualityWarnings || [])];
  const failures: string[] = [];
  const repaired: CreativePlan = {
    ...plan,
    contentType: intent.category,
    voicePerformance: normalizeVoicePerformance(plan.voicePerformance, intent.category, intent.tone),
    scenes: plan.scenes.map((scene, index) => ({
      ...scene,
      purpose: normalizePurpose(scene.purpose, intent.category, index),
      speechNarration: resolveSpeechNarration(scene.narration, scene.speechNarration),
    })),
  };

  if (looksLikePlanningReasoning(repaired.script)) {
    repaired.script = repaired.scenes.map((scene) => scene.narration).join(" ");
    warnings.push("Planner reasoning was removed from the visible script.");
  }

  if (plan.contentType && plan.contentType !== intent.category) {
    warnings.push(`Plan category "${plan.contentType}" was replaced with the requested category "${intent.category}".`);
  }

  const objective = (repaired.objective || "").trim();
  if (!objective) {
    repaired.objective = String(intent.objective);
    warnings.push(`Missing objective replaced with "${repaired.objective}".`);
  } else if (intent.category !== "advertisement" && isAdObjective(objective)) {
    failures.push(`Advertising objective "${objective}" is not appropriate for ${intent.category} content.`);
    repaired.objective = String(intent.objective);
    warnings.push(`Objective replaced with "${repaired.objective}".`);
  }

  const nonPromotional = intent.category !== "advertisement" && intent.category !== "announcement";
  if (nonPromotional && repaired.cta?.text) {
    warnings.push(`Removed CTA "${repaired.cta.text}" because ${intent.category} content does not require a promotional action.`);
    repaired.cta = undefined;
  }
  if (intent.category === "advertisement" && !repaired.cta?.text) {
    repaired.cta = intent.cta || { text: "Learn more", url: "" };
    warnings.push("Added a restrained CTA because this is an advertisement.");
  }

  const productSensitiveCategory = ["motivational", "psychological", "storytelling", "documentary"].includes(intent.category);
  const productMismatch = productSensitiveCategory
    ? repaired.scenes.filter((scene) =>
        PRODUCT_LANGUAGE.test([scene.narration, scene.onScreenText, scene.visualDescription, ...(scene.mediaQueries || [])].join(" "))
      )
    : [];

  if (productMismatch.length > 0) {
    failures.push(`Unrelated product or sales language found in ${productMismatch.length} ${intent.category} scene(s).`);
    warnings.push("The generated plan looked promotional for a non-promotional category; use the genre-aware fallback.");
  }

  const emptyScenes = repaired.scenes.filter((scene) => !scene.narration.trim() || !scene.visualDescription.trim());
  if (emptyScenes.length > 0) {
    failures.push(`${emptyScenes.length} scene(s) are missing narration or visual direction.`);
  }

  const totalSceneDuration = repaired.scenes.reduce((sum, scene) => sum + (Number(scene.duration) || 0), 0);
  if (totalSceneDuration <= 0) {
    failures.push("Scene durations are missing or invalid.");
  } else if (repaired.duration > 0 && Math.abs(totalSceneDuration - repaired.duration) > Math.max(5, repaired.duration * 0.4)) {
    warnings.push(`Plan duration ${repaired.duration}s differs from scene total ${totalSceneDuration}s; using scene total.`);
  }
  repaired.duration = Math.round(totalSceneDuration * 10) / 10;

  const hasCategoryPurpose = repaired.scenes.some((scene) => CATEGORY_PURPOSES[intent.category].includes(scene.purpose));
  if (!hasCategoryPurpose) {
    failures.push(`Scenes do not use a ${intent.category} narrative structure.`);
  }

  const advertisingScenePurposes = new Set<ScenePurpose>(["demonstration", "cta"]);
  const nonAdvertisingCategories = new Set<VideoCategory>(["motivational", "psychological", "storytelling", "documentary"]);
  if (nonAdvertisingCategories.has(intent.category) && repaired.scenes.some((scene) => advertisingScenePurposes.has(scene.purpose))) {
    failures.push(`Scenes still use an advertising demonstration/CTA structure for ${intent.category} content.`);
  }

  const hasRelevantVisual = repaired.scenes.every((scene) => (scene.mediaQueries || []).length > 0 && scene.visualDescription.trim());
  if (!hasRelevantVisual) {
    failures.push("One or more scenes have no usable visual direction or media queries.");
  }

  return {
    plan: repaired,
    passed: failures.length === 0,
    warnings,
    failures,
  };
}

export function buildCreativePrompt(intent: CreativeIntent, context: string, preset: string): string {
  const categoryInstruction = intent.explicitCategory
    ? `The user explicitly selected the content category "${intent.category}". Respect that choice.`
    : `Infer the content category from the brief. Choose exactly one of: ${Object.keys(VIDEO_CATEGORY_LABELS).join(", ")}. Do not default to advertisement.`;

  const ctaInstruction =
    intent.category === "advertisement"
      ? `A CTA is appropriate for this advertisement. Use the user's CTA if supplied; otherwise use a restrained, specific action. Never use "Get started today", "Transform your life", "Discover more" or similar generic promotional language.`
      : intent.category === "announcement" && intent.cta
        ? `The user supplied a CTA for this announcement. Use it only if it is genuinely part of the announcement.`
        : `Do not add a CTA, outro card, sales pitch or promotional ending. This is ${intent.category} content, not an advertisement.`;

  return `You are Lumora's senior creative director: a filmmaker, screenwriter, documentary producer, editor and video strategist.

Your job is to understand the brief before choosing a production approach. Do not force every subject into an advertising template.

STEP 1 — INTERPRET THE BRIEF
Answer these internally before writing the plan:
- What is the actual subject?
- What should the audience understand, feel or do?
- Who is the intended audience?
- Which content category best fits the request?
- Which narrative or explanatory structure communicates the idea most clearly?
- What visual language supports the subject?
- What pacing, voice, music and sound design support the experience?

STEP 2 — CONTENT CATEGORY
${categoryInstruction}
Resolved category: ${intent.category} (${intent.categoryLabel}).
Inferred subject: ${intent.subject}
Inferred objective: ${intent.objective}
Audience: ${intent.audience}
Platform: ${intent.platform}
Target duration: ${intent.duration} seconds.

Category playbook:
- advertisement: persuasive storytelling, genuine product demonstrations, benefits and evidence grounded only in supplied information, and an appropriate CTA. Never invent features, customers, statistics or screenshots.
- educational: clarity, progressive explanation, demonstrations, diagrams, visual examples and memorable explanations. Never introduce a sales pitch unless explicitly requested.
- motivational: an emotional progression using relatable human experience, meaningful imagery, deliberate narration and appropriate music. Avoid artificial motivational clichés and forced promotional endings.
- psychological: thoughtful narration, meaningful examples, behavioural concepts and relevant visual metaphors. Do not turn every concept into an app promotion.
- storytelling: a coherent narrative with beginning, progression, turning point and resolution. Maintain visual and character continuity.
- documentary: factual accuracy, context, visual evidence and natural narration. Do not fabricate historical footage, statistics, sources or factual claims.
- explainer: diagrams, labels, visual demonstrations, motion graphics and structured progression where they genuinely improve understanding.
- announcement: clear, direct information about the news or event. Do not invent dates, locations or details.

STEP 3 — HARD RULES
- ${ctaInstruction}
- Never invent an app, product interface, logo, company, website or service.
- Never use a product demonstration scene when no product has been supplied.
- Never force a pain-point → product → benefits → CTA structure onto non-advertising content.
- Never assume every video needs an outro card.
- Never use sales-style narration for informational or entertainment content.
- Do not fill scenes with generic stock footage just to satisfy a scene count.
- On-screen text should reinforce the subject, not turn every scene into an advertisement headline.
- Keep narration natural, specific and suitable for the selected genre.
- Never put planning notes, analysis, camera directions or meta commentary into narration. Narration contains only words the narrator will speak.
- Do not fabricate facts, statistics, quotes, sources or events. Mark uncertainty in qualityWarnings.
- Avoid generic AI advertising clichés: "the future is here", "discover something amazing", "unlock your potential", "experience the next level", "revolutionize your workflow", "game changer", "cutting-edge", "state-of-the-art".

STEP 4 — VOICE PERFORMANCE
The voice is one coherent performance across the whole video, not a series of disconnected recordings.
Decide and return a structured voicePerformance object with:
- voiceId, language and accent
- deliveryStyle
- emotionalQuality
- pace: slow, measured, natural or brisk
- energy: low, medium or high
- warmth: neutral, warm or intimate
- emphasis: restrained, balanced or expressive
- pauseStrategy: short, natural, deliberate or dramatic
- performanceDirection: a concise natural-language direction for the narrator

Use genre-specific direction. Do not reuse the same performance for every category.
- advertisement: confident, engaging and persuasive without sounding exaggerated or aggressive.
- educational: friendly, clear and conversational, as though speaking to an interested student.
- motivational: warm, grounded and sincere, like genuine advice to another person, building confidence gradually.
- psychological: calm, reflective and intimate, with restrained emphasis.
- storytelling: expressive but believable, following the emotional development and pausing before revelations.
- documentary: calm, composed and observational, with measured pacing and restrained emphasis.
- explainer: clear, structured and conversational, with room for each step.
- announcement: bright, direct and friendly, without invented urgency.

Narration must be written for speaking, not reading:
- Use conversational language and natural sentence variation.
- Use contractions where appropriate.
- Avoid formal or corporate wording, repeated sentence structures, and long chains of short disconnected statements.
- Use punctuation that supports breath and natural pauses.
- Never insert literal stage directions such as [pause] or (whisper) into the spoken text.
- Keep the meaning, facts and user intent intact.
For every scene, return:
- narration: the exact words the narrator will speak, written for speaking rather than reading. Do not return a separate spoken version, planning notes, analysis or stage directions.
- onScreenText: a short phrase consistent with what is actually said.
Lumora derives the final TTS text and captions from narration, so narration must be clean spoken copy on its own.

STEP 5 — PRODUCTION PLAN
- Use 4-6 scenes unless the duration clearly requires otherwise.
- Every scene must contribute something meaningful to the subject.
- Visuals must directly support the narration. A narration about overcoming fear must not produce a smartphone app interface or product dashboard.
- Use scene purposes appropriate to the category: opening, context, introduce, curiosity, explain, example, evidence, demonstration, process, emotional-development, turning-point, reflection, key-takeaway, conclusion, resolution. Use cta only when genuinely appropriate.
- Each scene needs narration, visual description, on-screen text, media search queries, camera movement, animation, transition and caption style.
- For each shot, separate visual description from search queries. Provide searchQuery { primary, alternatives, orientation, subject, mood, lighting, shotType, minDuration }. Use 2-3 concise search phrases per shot.
- Prefer specific, relevant imagery over generic filler.
- Adapt pacing and visual treatment to the selected editing preset: ${preset}.
- Keep scene durations consistent with the target duration.
- Include voiceover direction and music mood.
- Set contentType to one of: ${Object.keys(VIDEO_CATEGORY_LABELS).join(", ")}.
- Set cta only when the category and request genuinely require it; otherwise omit it.
- Return only JSON matching the schema.

USER BRIEF
${context || "No additional source text was supplied."}

ADDITIONAL PREFERENCES
${intent.explicitCategory ? "Category is fixed by the user." : "Category should be inferred."}
Objective preference: ${intent.objective}
Tone preference: ${intent.tone}
CTA supplied: ${intent.cta?.text || "none"}`;
}
