export const VIDEO_TYPES = [
  { value: "auto", label: "Auto", description: "Let Lumora decide" },
  { value: "advertisement", label: "Advertisement", description: "Product or promotion" },
  { value: "educational", label: "Educational", description: "Teach an idea" },
  { value: "motivational", label: "Motivational", description: "Inspire action" },
  { value: "psychological", label: "Psychological", description: "Reflect and reframe" },
  { value: "storytelling", label: "Storytelling", description: "Narrative arc" },
  { value: "documentary", label: "Documentary", description: "Facts and observation" },
  { value: "explainer", label: "Explainer", description: "Break down a concept" },
  { value: "announcement", label: "Announcement", description: "Share news" },
];

export const VOICE_ENGINES = [
  {
    value: "piper",
    label: "Piper",
    description: "Free, local, and the default. Fast, private, and reliable.",
  },
  {
    value: "gemini",
    label: "Gemini TTS",
    description: "Most natural. Optional cloud engine; may incur API charges.",
  },
];

export const PLATFORMS = [
  { value: "tiktok", label: "TikTok" },
  { value: "instagram", label: "Reels" },
  { value: "youtube", label: "Shorts" },
  { value: "generic", label: "Generic" },
];

export const STEPS = [
  { id: "extract", label: "Understanding the brief", description: "Reading the source material" },
  { id: "plan", label: "Directing the concept", description: "Writing the script and scene plan" },
  { id: "visuals", label: "Finding footage", description: "Searching Pexels media" },
  { id: "audio", label: "Recording the voice", description: "Synthesizing narration" },
  { id: "render", label: "Cutting the film", description: "Assembling scenes, captions and audio" },
  { id: "done", label: "Final cut ready", description: "Preparing your project" },
];
