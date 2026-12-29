export const VIDEO_TYPES = [
  { value: "auto", label: "Auto", description: "Let Lumora decide" },
  { value: "educational", label: "Educational", description: "Teach a clear idea" },
  { value: "explainer", label: "Explainer", description: "Break down a concept" },
  { value: "psychological", label: "Psychology", description: "Behaviour and growth" },
  { value: "documentary", label: "Documentary", description: "Real-world stories" },
  { value: "motivational", label: "Motivational", description: "Inspire a next step" },
  { value: "storytelling", label: "Storytelling", description: "A narrative arc" },
  { value: "announcement", label: "Announcement", description: "Share news" },
  { value: "advertisement", label: "Advertisement", description: "Product or promotion" },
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
  { value: "instagram", label: "Instagram Reels" },
  { value: "youtube", label: "YouTube Shorts" },
  { value: "generic", label: "General 9:16" },
];

export const STEPS = [
  { id: "extract", label: "Understanding the brief", description: "Reading the source material" },
  { id: "plan", label: "Directing the concept", description: "Writing the script and scene plan" },
  { id: "visuals", label: "Finding footage", description: "Searching Pexels media" },
  { id: "audio", label: "Recording the voice", description: "Synthesizing narration" },
  { id: "render", label: "Cutting the film", description: "Assembling scenes, captions and audio" },
  { id: "done", label: "Final cut ready", description: "Preparing your project" },
];
