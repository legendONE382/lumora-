import { spawn } from "node:child_process";
import path from "node:path";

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
    const args = [
      "-i", audioPath,
      "-af", "ebur128=peak=true",
      "-f", "null",
      "-",
    ];
    const child = spawn("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (d) => { stderr += d.toString(); });
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`ffmpeg loudness exited ${code}`));
        return;
      }
      const text = stderr;
      const get = (key: string): number => {
        const m = text.match(new RegExp(`${key}: ([\\-0-9.]+)`));
        return m ? parseFloat(m[1]) : 0;
      };
      resolve({
        input_i: get("Summary:") ? 0 : get("Input Loudness:") || 0,
        input_tp: get("True Peak:"),
        input_lra: 0,
        input_thresh: 0,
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

export function buildDuckingFilter(musicInputIndex: number, narrationInputIndex: number, totalDuration: number, duckAmount: number = 0.18): string {
  // Sidechain compressor: music ducked by narration. narration is sidechain source.
  const escapedMusic = "music";
  const escapedNarration = "narration";
  return (
    `[${musicInputIndex}:a]aloop=loop=-1:size=2e9,atrim=0:${totalDuration},asetpts=PTS-STARTPTS[music];` +
    `[${narrationInputIndex}:a]asetpts=PTS-STARTPTS[narration];` +
    `[music][narration]sidechaincompressor=threshold=0.015:ratio=20:attack=5:release=100:makeup=2:knee=1:detection=peak[bed];` +
    `[bed]volume=${duckAmount}[ducked]`
  );
}

export function buildNormalizeFilter(duration: number): string {
  // Pad short narration up to the scene length, then hard-trim so the audio
  // track matches the video length exactly (apad used to double the output).
  return `highpass=f=80,lowpass=f=8000,volume=1.5,loudnorm=I=-16:TP=-1.5:LRA=11,apad=pad_dur=${duration},atrim=0:${duration}`;
}

export function buildMusicOnlyFilter(musicInputIndex: number, totalDuration: number): string {
  // Normalize first, then attenuate: loudnorm after volume would undo the
  // background level and make music compete with narration.
  return `[${musicInputIndex}:a]aloop=loop=-1:size=2e9,atrim=0:${totalDuration},afade=t=in:st=0:d=2,afade=t=out:st=${Math.max(0, totalDuration - 3)}:d=3,loudnorm=I=-16:TP=-1.5:LRA=11,volume=0.12[bg]`;
}
