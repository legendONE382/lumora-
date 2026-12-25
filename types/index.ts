/**
 * Legacy advertising purposes remain valid so previously saved projects and
 * renders keep working. New plans should use the general filmmaking purposes.
 */
export type ScenePurpose =
  | "hook"
  | "pain"
  | "intro"
  | "demo"
  | "benefit"
  | "cta"
  | "opening"
  | "context"
  | "introduce"
  | "curiosity"
  | "explain"
  | "example"
  | "evidence"
  | "demonstration"
  | "process"
  | "emotional-development"
  | "turning-point"
  | "reflection"
  | "key-takeaway"
  | "conclusion"
  | "resolution";

export type VideoCategory =
  | "advertisement"
  | "educational"
  | "motivational"
  | "psychological"
  | "storytelling"
  | "documentary"
  | "explainer"
  | "announcement";

export type VideoCategoryPreference = "auto" | VideoCategory;

export type VideoObjective =
  | "persuade"
  | "convert"
  | "teach"
  | "inspire"
  | "inform"
  | "explain"
  | "tell a story"
  | "announce"
  | "reflect";

export type VoiceEngine = "piper" | "gemini";

export type NarrationPace = "slow" | "measured" | "natural" | "brisk";
export type NarrationEnergy = "low" | "medium" | "high";
export type NarrationWarmth = "neutral" | "warm" | "intimate";
export type NarrationEmphasis = "restrained" | "balanced" | "expressive";
export type PauseStrategy = "short" | "natural" | "deliberate" | "dramatic";

export interface VoicePerformance {
  voiceId: string;
  language: string;
  accent: string;
  deliveryStyle: string;
  emotionalQuality: string;
  pace: NarrationPace;
  energy: NarrationEnergy;
  warmth: NarrationWarmth;
  emphasis: NarrationEmphasis;
  pauseStrategy: PauseStrategy;
  performanceDirection: string;
}

export interface NarrationSentenceTiming {
  text: string;
  start: number;
  end: number;
}

export interface NarrationSceneTiming {
  sceneId: string;
  start: number;
  end: number;
  sentences: NarrationSentenceTiming[];
}

export interface NarrationAsset {
  engine: VoiceEngine;
  voiceId: string;
  path: string;
  timingPath: string;
  duration: number;
  sampleRate: number;
  scenes: NarrationSceneTiming[];
  sceneFiles?: Record<string, string>;
  warnings?: string[];
}

export type ShotType = "video" | "photo" | "screenshot" | "recording" | "motion-graphic" | "mockup";
export type VisualSource = "stock" | "product" | "upload" | "motion" | "screenshot";
export type CaptionStyle = "none" | "karaoke" | "group" | "highlight";

export type EditingPreset =
  | "dark-cinematic-documentary"
  | "premium-saas-product"
  | "high-energy-motivational"
  | "luxury-commercial"
  | "modern-explainer";

export interface EditingPresetConfig {
  id: EditingPreset;
  name: string;
  visualTreatment: string;
  pacing: "slow" | "moderate" | "energetic";
  typography: string;
  transitions: string;
  audioStyle: string;
  colorProfile: "cinematic-dark" | "natural-documentary" | "premium-commercial" | "bright-modern-product" | "energetic-social";
  fontSize: number;
  transitionDuration: number;
  targetShotDuration: number;
  shotCountRange: [number, number];
}

export interface ShotQuery {
  primary: string;
  alternatives: string[];
  orientation: "portrait" | "landscape" | "either";
  subject: string;
  mood: string;
  lighting: string;
  shotType: ShotType;
  minDuration: number;
}

export interface Shot {
  id: string;
  sceneId: string;
  duration: number;
  purpose: ScenePurpose;
  shotType: ShotType;
  visualSource: VisualSource;
  visualDescription: string;
  searchQuery: ShotQuery;
  mediaQueries: string[];
  cameraMovement?: string;
  animation?: string;
  transition?: string;
  soundEffect?: string;
  onScreenText?: string;
  captionText?: string;
  assetId?: string;
  attribution?: MediaAttribution;
  qualityWarnings?: string[];
}

export interface MediaAttribution {
  type: "photo" | "video" | "screenshot" | "recording" | "upload" | "motion";
  url?: string;
  originalUrl?: string;
  photographer?: string;
  source?: string;
  license?: string;
  localPath?: string;
  storageKey?: string;
}

export interface Scene {
  id: string;
  duration: number;
  purpose: ScenePurpose;
  shotType: ShotType;
  visualSource: VisualSource;
  narration: string;
  /** Natural spoken version used for TTS and captions. Falls back to narration. */
  speechNarration?: string;
  captionText?: string;
  visualDescription: string;
  onScreenText: string;
  mediaQueries?: string[];
  searchQueries?: string[];
  shots?: Shot[];
  cameraMovement?: string;
  animation?: string;
  transition?: string;
  soundEffect?: string;
  captionStyle?: CaptionStyle;
  imageUrl?: string;
  videoUrl?: string;
  audioUrl?: string;
  audioPath?: string;
  audioDuration?: number;
  audioStart?: number;
  audioEnd?: number;
  attribution?: MediaAttribution;
  qualityWarnings?: string[];
  _sceneIndex?: number;
}

export interface Branding {
  logoUrl?: string;
  primaryColor?: string;
  accentColor?: string;
  font?: string;
}

export interface CTA {
  text: string;
  url?: string;
}

export interface CreativePlan {
  title: string;
  /**
   * Optional for projects saved before content categories existed. New plans
   * always set this; legacy plans are treated as advertisements.
   */
  contentType?: VideoCategory;
  objective: string;
  audience: string;
  tone: string;
  visualStyle: string;
  duration: number;
  aspectRatio: "9:16" | "16:9" | "1:1";
  concept: string;
  script: string;
  voiceoverDirection: string;
  voicePerformance?: VoicePerformance;
  voiceEngine?: VoiceEngine;
  narration?: NarrationAsset;
  musicMood: string;
  branding: Branding;
  /** Only present when the content genuinely calls for a promotional action. */
  cta?: CTA;
  preset?: string;
  platform?: string;
  planningSource?: "gemini" | "fallback";
  scenes: Scene[];
  qualityWarnings?: string[];
}

export interface Project {
  id: string;
  userId?: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  expiresAt?: string;
  status: "planning" | "generating" | "rendering" | "completed" | "error" | "expired";
  plan: CreativePlan;
  inputUrl?: string;
  inputText?: string;
  videoUrl?: string;
  videoPath?: string;
  storageKey?: string;
  qualityReportId?: string;
  error?: string;
}

export type ProgressStep = "extract" | "plan" | "visuals" | "audio" | "render" | "done";

export interface GenerationProgress {
  step: ProgressStep;
  message: string;
  progress: number;
}

export interface QualityReport {
  id: string;
  projectId: string;
  passed: boolean;
  checks: QualityCheck[];
  warnings: string[];
  failures: string[];
  createdAt: string;
}

export interface QualityCheck {
  name: string;
  passed: boolean;
  detail?: string;
  severity: "warning" | "failure";
  sceneId?: string;
}

export interface RenderJob {
  id: string;
  projectId: string;
  userId?: string;
  status: "queued" | "running" | "completed" | "failed";
  attempts: number;
  startedAt?: string;
  finishedAt?: string;
  error?: string;
}
