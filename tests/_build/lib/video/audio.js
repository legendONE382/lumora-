"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.measureLoudness = measureLoudness;
exports.buildDuckingFilter = buildDuckingFilter;
exports.buildNormalizeFilter = buildNormalizeFilter;
exports.buildMusicOnlyFilter = buildMusicOnlyFilter;
const node_child_process_1 = require("node:child_process");
async function measureLoudness(audioPath) {
    return new Promise((resolve, reject) => {
        const args = [
            "-i", audioPath,
            "-af", "ebur128=peak=true",
            "-f", "null",
            "-",
        ];
        const child = (0, node_child_process_1.spawn)("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"] });
        let stderr = "";
        child.stderr.on("data", (d) => { stderr += d.toString(); });
        child.on("close", (code) => {
            if (code !== 0) {
                reject(new Error(`ffmpeg loudness exited ${code}`));
                return;
            }
            const text = stderr;
            const get = (key) => {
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
function buildDuckingFilter(musicInputIndex, narrationInputIndex, totalDuration, duckAmount = 0.18) {
    // Sidechain compressor: music ducked by narration. narration is sidechain source.
    const escapedMusic = "music";
    const escapedNarration = "narration";
    return (`[${musicInputIndex}:a]aloop=loop=-1:size=2e9,atrim=0:${totalDuration},asetpts=PTS-STARTPTS[music];` +
        `[${narrationInputIndex}:a]asetpts=PTS-STARTPTS[narration];` +
        `[music][narration]sidechaincompressor=threshold=0.015:ratio=20:attack=5:release=100:makeup=2:knee=1:detection=peak[bed];` +
        `[bed]volume=${duckAmount}[ducked]`);
}
function buildNormalizeFilter(duration) {
    return `highpass=f=80,lowpass=f=8000,volume=1.5,loudnorm=I=-16:TP=-1.5:LRA=11,atrim=0:${duration},apad=pad_dur=${duration}`;
}
function buildMusicOnlyFilter(musicInputIndex, totalDuration) {
    return `[${musicInputIndex}:a]aloop=loop=-1:size=2e9,atrim=0:${totalDuration},afade=t=in:st=0:d=2,afade=t=out:st=${Math.max(0, totalDuration - 3)}:d=3,volume=0.12,loudnorm=I=-16:TP=-1.5:LRA=11[bg]`;
}
