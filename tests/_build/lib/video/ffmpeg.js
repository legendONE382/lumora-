"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.selectMusicPath = selectMusicPath;
exports.runFfprobe = runFfprobe;
exports.renderSceneClip = renderSceneClip;
exports.renderVideoWithFFmpeg = renderVideoWithFFmpeg;
exports.validateRender = validateRender;
const node_child_process_1 = require("node:child_process");
const node_path_1 = __importDefault(require("node:path"));
const node_fs_1 = __importDefault(require("node:fs"));
const captions_1 = require("./captions");
const presets_1 = require("../editing/presets");
const audio_1 = require("./audio");
const FFMPEG_BINARY = process.env.FFMPEG_BINARY || "ffmpeg";
const FONTPATH = process.env.FONT_PATH ||
    (process.platform === "win32" ? "C:\\Windows\\Fonts\\arial.ttf" : "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf");
const MUSIC_ROOT = process.env.MUSIC_ROOT || node_path_1.default.join(process.cwd(), "music");
const DEFAULT_WIDTH = 1080;
const DEFAULT_HEIGHT = 1920;
const DEFAULT_FPS = 30;
const TRANSITION_DURATION = 0.3;
function selectMusicPath(tone, options = {}) {
    const musicRoot = options.musicRoot || MUSIC_ROOT;
    const normalized = (tone || "").toLowerCase();
    let moodFolder = "energetic";
    if (/\bluxury\b|\bpremium\b|\belegant\b/.test(normalized))
        moodFolder = "luxury";
    else if (/\bcinematic\b|\bepic\b|\batmospheric\b/.test(normalized))
        moodFolder = "cinematic";
    else if (/\bdramatic\b|\bemotional\b|\bintense\b/.test(normalized))
        moodFolder = "dramatic";
    else if (/\benergetic\b|\bupbeat\b|\bexciting\b/.test(normalized))
        moodFolder = "energetic";
    else if (/\binspiring\b|\buplifting\b|\bhopeful\b/.test(normalized))
        moodFolder = "inspiring";
    else if (/\bprofessional\b|\bbusiness\b|\bcorporate\b/.test(normalized))
        moodFolder = "corporate";
    const moodDir = node_path_1.default.join(musicRoot, moodFolder);
    if (!node_fs_1.default.existsSync(moodDir)) {
        return { path: null, folder: moodFolder, warning: `Music folder not found: ${moodFolder}` };
    }
    const files = node_fs_1.default
        .readdirSync(moodDir)
        .filter((f) => /\.(mp3|wav|aac|m4a|flac)$/i.test(f))
        .sort()
        .map((f) => node_path_1.default.join(moodDir, f));
    if (!files.length) {
        return { path: null, folder: moodFolder, warning: `No audio files in music folder: ${moodFolder}` };
    }
    return { path: files[0], folder: moodFolder };
}
function fontFileArg() {
    try {
        if (node_fs_1.default.existsSync(FONTPATH))
            return FONTPATH;
    }
    catch {
        return null;
    }
    if (process.platform === "win32") {
        const alt = "C:\\Windows\\Fonts\\arial.ttf";
        try {
            if (node_fs_1.default.existsSync(alt))
                return alt;
        }
        catch {
            return null;
        }
    }
    return null;
}
function drawTextFilter(text, duration, width, height, yRatio = 0.35) {
    const fontfile = fontFileArg()?.replace(/\\/g, "/");
    const escaped = text.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/:/g, "\\:");
    const fontsize = Math.max(24, Math.floor(width / 20));
    const fontArg = fontfile ? `fontfile='${fontfile.replace(/:/g, "\\:")}'` : "";
    return `drawtext=${fontArg ? fontArg + ":" : ""}text='${escaped}':fontsize=${fontsize}:fontcolor=white:x=(w-text_w)/2:y=${Math.floor(height * yRatio)}:enable='between(t,0,${duration})'`;
}
function getVideoFileForScene(sceneDir) {
    const candidates = [node_path_1.default.join(sceneDir, "scene.mp4"), node_path_1.default.join(sceneDir, "scene.mov"), node_path_1.default.join(sceneDir, "scene.mkv")];
    for (const candidate of candidates)
        if (node_fs_1.default.existsSync(candidate))
            return candidate;
    return null;
}
function getImageFileForScene(sceneDir) {
    const candidates = [node_path_1.default.join(sceneDir, "scene.jpg"), node_path_1.default.join(sceneDir, "scene.jpeg"), node_path_1.default.join(sceneDir, "scene.png"), node_path_1.default.join(sceneDir, "scene.webp")];
    for (const candidate of candidates)
        if (node_fs_1.default.existsSync(candidate))
            return candidate;
    return null;
}
async function runFFmpeg(args) {
    return new Promise((resolve, reject) => {
        console.log("[ffmpeg] running:", FFMPEG_BINARY, args.join(" "));
        const child = (0, node_child_process_1.spawn)(FFMPEG_BINARY, args, { stdio: ["ignore", "pipe", "pipe"] });
        let stderr = "";
        child.stderr.on("data", (d) => { stderr += d.toString(); });
        child.on("error", (error) => reject(new Error(`FFmpeg spawn error: ${error.message}`)));
        child.on("close", (code) => {
            if (code !== 0) {
                console.error("[ffmpeg] stderr:", stderr.split("\n").slice(-20).join("\n"));
                reject(new Error(`FFmpeg exited with code ${code}: ${stderr.split("\n").slice(-5).join("\n")}`));
            }
            else
                resolve();
        });
    });
}
async function runFfprobe(args) {
    return new Promise((resolve, reject) => {
        const child = (0, node_child_process_1.spawn)("ffprobe", args, { stdio: ["ignore", "pipe", "pipe"] });
        let stdout = "";
        let stderr = "";
        child.stdout.on("data", (d) => stdout += d.toString());
        child.stderr.on("data", (d) => stderr += d.toString());
        child.on("close", (code) => {
            if (code !== 0)
                return reject(new Error(`ffprobe exited ${code}: ${stderr.slice(-200)}`));
            try {
                resolve(JSON.parse(stdout));
            }
            catch {
                resolve(stdout);
            }
        });
    });
}
function colorFilter(profile) {
    const cp = (0, presets_1.getColorProfile)(profile);
    return cp.eq ? `,eq=${cp.eq}` : "";
}
function videoBaseFilters(width, height, fps, duration, textFilter, profile) {
    const base = `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1,fps=${fps}`;
    const color = colorFilter(profile);
    const filtered = base + color;
    return textFilter ? `${filtered},${textFilter}` : filtered;
}
async function renderShotClip(shot, outputPath, duration, width, height, fps, profile) {
    const sceneDir = node_path_1.default.dirname(outputPath);
    const videoFile = getVideoFileForScene(sceneDir);
    const imageFile = getImageFileForScene(sceneDir);
    const textFilter = shot.onScreenText ? drawTextFilter(shot.onScreenText, duration, width, height) : undefined;
    if (!videoFile && !imageFile) {
        const color = shot.visualSource === "product" ? "#0f172a" : "#111827";
        const args = ["-f", "lavfi", "-i", `color=c=${color}:s=${width}x${height}:d=${duration}:r=${fps}`,
            "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono",
            "-filter_complex", `[0:v]${videoBaseFilters(width, height, fps, duration, textFilter, profile)}[v]`,
            "-map", "[v]", "-map", "1:a",
            "-c:v", "libx264", "-preset", "fast", "-crf", "23", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(duration), "-shortest", "-y", outputPath];
        await runFFmpeg(args);
        return;
    }
    const inputFile = videoFile || imageFile;
    const args = ["-i", inputFile, "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono"];
    args.push("-filter_complex", `[0:v]${videoBaseFilters(width, height, fps, duration, textFilter, profile)}[v]`);
    args.push("-map", "[v]", "-map", "1:a");
    args.push("-c:v", "libx264", "-preset", "fast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(duration), "-shortest", "-y", outputPath);
    await runFFmpeg(args);
}
async function renderSceneClip(scene, outputPath, duration, width, height, fps, narrationPath, profile) {
    const sceneDir = node_path_1.default.dirname(outputPath);
    const shots = scene.shots && scene.shots.length > 0 ? scene.shots : [{
            id: `${scene.id}_shot_1`,
            sceneId: scene.id,
            duration,
            purpose: scene.purpose,
            shotType: scene.shotType,
            visualSource: scene.visualSource,
            visualDescription: scene.visualDescription,
            mediaQueries: scene.mediaQueries || [],
            searchQuery: { primary: scene.mediaQueries?.[0] || "cinematic", alternatives: [], orientation: "portrait", subject: "", mood: "", lighting: "", shotType: scene.shotType, minDuration: duration },
            onScreenText: scene.onScreenText,
        }];
    const clipDir = node_path_1.default.join(sceneDir, "clips");
    node_fs_1.default.mkdirSync(clipDir, { recursive: true });
    if (shots.length > 1) {
        const shotPaths = [];
        for (let i = 0; i < shots.length; i++) {
            const shotPath = node_path_1.default.join(clipDir, `shot-${i + 1}.mp4`);
            await renderShotClip(shots[i], shotPath, shots[i].duration, width, height, fps, profile);
            shotPaths.push(shotPath);
        }
        const listPath = node_path_1.default.join(clipDir, "shots.txt");
        node_fs_1.default.writeFileSync(listPath, shotPaths.map((p) => `file '${p.replace(/'/g, "\\'")}'`).join("\n"), "utf-8");
        const sceneVideo = node_path_1.default.join(clipDir, "scene-video.mp4");
        await runFFmpeg(["-f", "concat", "-safe", "0", "-i", listPath, "-c", "copy", "-an", "-y", sceneVideo]);
        const audioPath = node_path_1.default.join(clipDir, "scene-audio.m4a");
        if (narrationPath && node_fs_1.default.existsSync(narrationPath)) {
            await runFFmpeg(["-i", narrationPath, "-af", (0, audio_1.buildNormalizeFilter)(duration), "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(duration), "-y", audioPath]);
        }
        else {
            await runFFmpeg(["-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", String(duration), "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-y", audioPath]);
        }
        await runFFmpeg(["-i", sceneVideo, "-i", audioPath, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-y", outputPath]);
        return;
    }
    const shot = shots[0];
    const videoFile = getVideoFileForScene(sceneDir);
    const imageFile = getImageFileForScene(sceneDir);
    const textFilter = scene.onScreenText ? drawTextFilter(scene.onScreenText, duration, width, height) : undefined;
    if (!videoFile && !imageFile) {
        const color = shot.visualSource === "product" ? "#0f172a" : "#111827";
        const args = ["-f", "lavfi", "-i", `color=c=${color}:s=${width}x${height}:d=${duration}:r=${fps}`];
        if (narrationPath && node_fs_1.default.existsSync(narrationPath))
            args.push("-i", narrationPath);
        else
            args.push("-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono");
        args.push("-filter_complex", `[0:v]${videoBaseFilters(width, height, fps, duration, textFilter, profile)}[v]`, "-map", "[v]", "-map", "1:a");
        args.push("-c:v", "libx264", "-preset", "fast", "-crf", "23", "-pix_fmt", "yuv420p", "-af", "aresample=48000", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(duration), "-shortest", "-y", outputPath);
        await runFFmpeg(args);
        return;
    }
    const inputFile = videoFile || imageFile;
    const args = ["-i", inputFile];
    if (narrationPath && node_fs_1.default.existsSync(narrationPath))
        args.push("-i", narrationPath);
    else
        args.push("-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono");
    args.push("-filter_complex", `[0:v]${videoBaseFilters(width, height, fps, duration, textFilter, profile)}[v]`, "-map", "[v]", "-map", "1:a");
    args.push("-c:v", "libx264", "-preset", "fast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(duration), "-shortest", "-y", outputPath);
    await runFFmpeg(args);
}
async function renderVideoWithFFmpeg(options) {
    const { projectDir, scenes, width = DEFAULT_WIDTH, height = DEFAULT_HEIGHT, fps = DEFAULT_FPS, subtitles = true, musicPath, musicRoot, preset } = options;
    const outputPath = node_path_1.default.join(projectDir, "final.mp4");
    const warnings = [];
    const config = (0, presets_1.getPresetConfig)(preset);
    if (!scenes.length)
        throw new Error("No scenes to render");
    const clipsDir = node_path_1.default.join(projectDir, "clips");
    node_fs_1.default.mkdirSync(clipsDir, { recursive: true });
    console.log("[ffmpeg] rendering", scenes.length, "scenes with preset", config.id);
    const clipPaths = [];
    const totalDuration = scenes.reduce((sum, s) => sum + s.duration, 0);
    for (let i = 0; i < scenes.length; i++) {
        const scene = scenes[i];
        const sceneDir = node_path_1.default.join(projectDir, `scene-${i + 1}`);
        const clipPath = node_path_1.default.join(clipsDir, `clip-${i + 1}.mp4`);
        const narrationPath = scene.audioPath && node_fs_1.default.existsSync(scene.audioPath) ? scene.audioPath : undefined;
        if (!narrationPath) {
            warnings.push(`Scene ${scene.id} has no narration audio; scene will render with silent audio`);
        }
        await renderSceneClip(scene, clipPath, scene.duration, width, height, fps, narrationPath, preset);
        clipPaths.push(clipPath);
        console.log(`[ffmpeg] scene ${i + 1} rendered`);
    }
    const fadeClips = [];
    for (let i = 0; i < clipPaths.length; i++) {
        const clip = clipPaths[i];
        const scene = scenes[i];
        const faded = node_path_1.default.join(clipsDir, `fade-${i + 1}.mp4`);
        const startFade = i === 0 ? 0 : TRANSITION_DURATION;
        const endFade = i === clipPaths.length - 1 ? scene.duration : scene.duration - TRANSITION_DURATION;
        const vf = `fade=t=in:st=0:d=${config.transitionDuration},fade=t=out:st=${Math.max(0, endFade)}:d=${config.transitionDuration}`;
        const af = `afade=t=in:st=0:d=${config.transitionDuration},afade=t=out:st=${Math.max(0, endFade)}:d=${config.transitionDuration}`;
        await runFFmpeg(["-i", clip, "-vf", vf, "-af", af, "-c:v", "libx264", "-preset", "fast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(scene.duration), "-y", faded]);
        fadeClips.push(faded);
    }
    const args = ["-y"];
    fadeClips.forEach((c) => args.push("-i", c));
    const concatFilter = fadeClips.map((_, i) => `[${i}:v][${i}:a]`).join("") + `concat=n=${fadeClips.length}:v=1:a=1[outv][outa]`;
    let musicWarning = null;
    let musicInputIndex = -1;
    let musicFilter = "";
    const narrationInputIndex = fadeClips.length;
    // Add a silent narration input placeholder so ducking filter can reference it
    const silentNarration = node_path_1.default.join(clipsDir, "silent-narration.wav");
    if (!node_fs_1.default.existsSync(silentNarration)) {
        await runFFmpeg(["-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", String(totalDuration), "-y", silentNarration]);
    }
    args.push("-i", silentNarration);
    if (musicPath && node_fs_1.default.existsSync(musicPath)) {
        args.push("-i", musicPath);
        musicInputIndex = fadeClips.length + 1;
        musicFilter = (0, audio_1.buildMusicOnlyFilter)(musicInputIndex, totalDuration);
    }
    else if (musicPath) {
        musicWarning = `Requested music track not found: ${musicPath}`;
        warnings.push(musicWarning);
    }
    const assPath = (0, captions_1.getAssPath)(projectDir);
    try {
        (0, captions_1.generateAss)(scenes, assPath, preset);
    }
    catch (error) {
        warnings.push(`Subtitle generation failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    const normalizeFilter = (0, audio_1.buildNormalizeFilter)(totalDuration);
    if (subtitles && node_fs_1.default.existsSync(assPath)) {
        const relativeAssPath = node_path_1.default.relative(process.cwd(), assPath).replace(/\\/g, "/");
        const assFilter = `ass=${relativeAssPath}`;
        if (musicInputIndex >= 0) {
            args.push("-filter_complex", `${concatFilter};${musicFilter};[outv]${assFilter}[outv_sub];[outa]${normalizeFilter}[mixed_narration];[mixed_narration][bg]amix=inputs=2:duration=longest:normalize=0[mixed]`, "-map", "[outv_sub]", "-map", "[mixed]");
        }
        else {
            args.push("-filter_complex", `${concatFilter};[outv]${assFilter}[outv_sub];[outa]${normalizeFilter}[mixed]`, "-map", "[outv_sub]", "-map", "[mixed]");
        }
    }
    else {
        if (musicInputIndex >= 0) {
            args.push("-filter_complex", `${concatFilter};${musicFilter};[outa]${normalizeFilter}[mixed_narration];[mixed_narration][bg]amix=inputs=2:duration=longest:normalize=0[mixed]`, "-map", "[outv]", "-map", "[mixed]");
        }
        else {
            args.push("-filter_complex", `${concatFilter};[outa]${normalizeFilter}[mixed]`, "-map", "[outv]", "-map", "[mixed]");
        }
    }
    args.push("-c:v", "libx264", "-preset", "fast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", outputPath);
    console.log("[ffmpeg] concatenating scenes");
    await runFFmpeg(args);
    const stats = node_fs_1.default.statSync(outputPath);
    if (!stats || stats.size <= 0)
        throw new Error("Rendered MP4 is empty or missing");
    return { outputPath, duration: stats.size, warnings };
}
async function validateRender(outputPath, expectedDuration, options = {}) {
    const checks = [];
    const warnings = [];
    let passed = true;
    const probe = await runFfprobe(["-v", "error", "-show_format", "-show_streams", "-of", "json", outputPath]).catch(() => null);
    if (!probe) {
        return { passed: false, checks: [{ name: "ffprobe", passed: false, detail: "ffprobe failed", severity: "failure" }], warnings: ["ffprobe failed"] };
    }
    const streams = probe.streams || [];
    const videoStream = streams.find((s) => s.codec_type === "video");
    const audioStream = streams.find((s) => s.codec_type === "audio");
    const format = probe.format || {};
    checks.push({ name: "video stream", passed: !!videoStream, detail: videoStream ? `${videoStream.codec_name} ${videoStream.width}x${videoStream.height}` : "missing", severity: "failure" });
    if (!videoStream)
        passed = false;
    else {
        if (options.width && videoStream.width !== options.width) {
            checks.push({ name: "width", passed: false, detail: `expected ${options.width} got ${videoStream.width}`, severity: "failure" });
            passed = false;
        }
        if (options.height && videoStream.height !== options.height) {
            checks.push({ name: "height", passed: false, detail: `expected ${options.height} got ${videoStream.height}`, severity: "failure" });
            passed = false;
        }
    }
    const duration = parseFloat(format.duration || "0");
    checks.push({ name: "duration", passed: duration > 0 && Math.abs(duration - expectedDuration) < expectedDuration * 0.5, detail: `${duration}s expected ~${expectedDuration}s`, severity: "failure" });
    if (!(duration > 0 && Math.abs(duration - expectedDuration) < expectedDuration * 0.5))
        passed = false;
    if (options.requireAudio !== false) {
        checks.push({ name: "audio stream", passed: !!audioStream, detail: audioStream ? audioStream.codec_name : "missing", severity: "failure" });
        if (!audioStream)
            passed = false;
    }
    const size = node_fs_1.default.existsSync(outputPath) ? node_fs_1.default.statSync(outputPath).size : 0;
    checks.push({ name: "non-empty", passed: size > 0, detail: `${size} bytes`, severity: "failure" });
    if (size <= 0)
        passed = false;
    if (audioStream) {
        try {
            const stderr = await new Promise((resolve, reject) => {
                const child = (0, node_child_process_1.spawn)(FFMPEG_BINARY, ["-i", outputPath, "-af", "silencedetect=n=-50dB:d=1", "-f", "null", "-"], { stdio: ["ignore", "pipe", "pipe"] });
                let out = "";
                child.stderr.on("data", (d) => out += d.toString());
                child.on("close", (code) => resolve(out));
                child.on("error", reject);
            });
            const silenceMatches = String(stderr).match(/silence_duration:([\d.]+)/g);
            if (silenceMatches && silenceMatches.length > 0) {
                const maxSilence = Math.max(...silenceMatches.map((m) => parseFloat(m.split(":")[1])));
                if (maxSilence > expectedDuration * 0.5) {
                    checks.push({ name: "audio silence", passed: false, detail: `long silence ${maxSilence}s`, severity: "warning" });
                    warnings.push("Audio contains extended silence");
                }
                else {
                    checks.push({ name: "audio silence", passed: true, detail: `max silence ${maxSilence}s` });
                }
            }
            else {
                checks.push({ name: "audio silence", passed: true, detail: "no extended silence detected" });
            }
        }
        catch {
            warnings.push("Audio silence detection failed");
        }
    }
    return { passed, checks, warnings };
}
