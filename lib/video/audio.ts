import { spawn } from "node:child_process";

export const MUSIC_BED_LUFS = -20;
export const MUSIC_BED_VOLUME = 0.3;

export interface LoudnessResult {
  input_i: number;
  input_tp: number;
  input_lra: number;
  input_thresh: number;
  output_i: number;
  output_tp: number;
  output_lra: number;
  output_thresh: number;
  normalization_type: string;
  target_offset: number;
}

export async function measureLoudness(audioPath: string): Promise<LoudnessResult> {
  return new Promise((resolve, reject) => {
    const args = ["-i", audioPath, "-af", "ebur128=peak=true", "-f", "null", "-"];
    const child = spawn("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (d) => { stderr += d.toString(); });
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`ffmpeg loudness exited ${code}`));
        return;
      }
      const summary = stderr.split("Summary:").pop() || "";
      const get = (key: string): number => {
        const match = summary.match(new RegExp(`${key}:\\s*([\\-0-9.]+)`));
        return match ? parseFloat(match[1]) : 0;
      };
      resolve({
        input_i: get("I"),
        input_tp: get("Peak"),
        input_lra: get("LRA"),
        input_thresh: get("Threshold"),
        output_i: 0,
        output_tp: 0,
        output_lra: 0,
        output_thresh: 0,
        normalization_type: "dynamic",
        target_offset: -16,
      });
    });
    child.on("error", reject);
  });
}

/**
 * Music is looped/trimmed, faded and brought to a controlled bed level.
 * The final mix applies sidechain ducking against the narration.
 */
export function buildMusicOnlyFilter(musicInputIndex: number, totalDuration: number): string {
  const fadeOutStart = Math.max(0, totalDuration - 3);
  return (
    `[${musicInputIndex}:a]aloop=loop=-1:size=2e9,atrim=0:${totalDuration},asetpts=PTS-STARTPTS,` +
    `loudnorm=I=${MUSIC_BED_LUFS}:TP=-3:LRA=7,` +
    `volume=${MUSIC_BED_VOLUME},` +
    `afade=t=in:st=0:d=2,afade=t=out:st=${fadeOutStart}:d=3[bg]`
  );
}

/**
 * Duck the music under the narration using the narration as a sidechain.
 * sidechaincompress consumes [main][sidechain] and outputs the compressed main.
 */
export function buildDuckingFilter(musicInputIndex: number, narrationInputIndex: number, totalDuration: number, duckAmount: number = MUSIC_BED_VOLUME): string {
  return (
    `[${musicInputIndex}:a]aloop=loop=-1:size=2e9,atrim=0:${totalDuration},asetpts=PTS-STARTPTS,` +
    `loudnorm=I=${MUSIC_BED_LUFS}:TP=-3:LRA=7[musicbed];` +
    `[${narrationInputIndex}:a]asetpts=PTS-STARTPTS[narrationsidechain];` +
    `[musicbed][narrationsidechain]sidechaincompress=threshold=0.02:ratio=8:attack=20:release=300:makeup=1[ducked];` +
    `[ducked]volume=${duckAmount}[duckedbed]`
  );
}

/** Normalize the complete narration once, then pad/trim to the video duration. */
export function buildNarrationFilter(duration: number): string {
  const fadeOutStart = Math.max(0, duration - 0.3);
  return (
    `highpass=f=80,lowpass=f=12000,` +
    `loudnorm=I=-16:TP=-1.5:LRA=11,` +
    `apad=pad_dur=${duration},atrim=0:${duration},` +
    `afade=t=in:st=0:d=0.08,afade=t=out:st=${fadeOutStart}:d=0.3`
  );
}

/** Kept for callers that still expect the old name. */
export function buildNormalizeFilter(duration: number): string {
  return buildNarrationFilter(duration);
}

/** Per-scene audio must only be padded/trimmed; loudness is normalized once at the end. */
export function buildSceneAudioFilter(duration: number): string {
  return `aresample=48000,apad=pad_dur=${duration},atrim=0:${duration}`;
}
