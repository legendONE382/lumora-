"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runQualityGate = runQualityGate;
exports.saveQualityReport = saveQualityReport;
exports.loadQualityReport = loadQualityReport;
const node_path_1 = __importDefault(require("node:path"));
const node_fs_1 = __importDefault(require("node:fs"));
const node_child_process_1 = require("node:child_process");
const ffmpeg_1 = require("./ffmpeg");
function blackDetectFilter() {
    return "blackdetect=d=0.2:pix_th=0.10";
}
async function runBlackDetect(videoPath, duration) {
    return new Promise((resolve) => {
        const args = ["-v", "info", "-i", videoPath, "-af", blackDetectFilter(), "-f", "null", "-"];
        const child = (0, node_child_process_1.spawn)("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"] });
        let stderr = "";
        child.stderr.on("data", (d) => { stderr += d.toString(); });
        child.on("close", () => {
            const text = stderr;
            const matches = text.match(/black_duration:([\d.]+)/g);
            const sections = matches ? matches.length : 0;
            const maxBlackDuration = matches
                ? Math.max(...matches.map((m) => parseFloat(m.split(":")[1])))
                : 0;
            const hasBlack = sections > 0 && maxBlackDuration > duration * 0.1;
            resolve({ hasBlack, maxBlackDuration, sections });
        });
        child.on("error", () => resolve({ hasBlack: false, maxBlackDuration: 0, sections: 0 }));
    });
}
async function runSilenceDetect(audioPath) {
    return new Promise((resolve) => {
        const args = ["-v", "info", "-i", audioPath, "-af", "silencedetect=n=-50dB:d=1", "-f", "null", "-"];
        const child = (0, node_child_process_1.spawn)("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"] });
        let stderr = "";
        child.stderr.on("data", (d) => { stderr += d.toString(); });
        child.on("close", () => {
            const text = stderr;
            const matches = text.match(/silence_duration:([\d.]+)/g);
            const sections = matches ? matches.length : 0;
            const maxSilence = matches ? Math.max(...matches.map((m) => parseFloat(m.split(":")[1]))) : 0;
            resolve({ maxSilence, sections });
        });
        child.on("error", () => resolve({ maxSilence: 0, sections: 0 }));
    });
}
async function runQualityGate(projectId, scenes, outputPath, expectedDuration, options = {}) {
    const checks = [];
    const warnings = [];
    const failures = [];
    let passed = true;
    const { requireAudio = true, width = 1080, height = 1920, musicRequested = false, narrationPaths = {} } = options;
    const fileExists = node_fs_1.default.existsSync(outputPath);
    const size = fileExists ? node_fs_1.default.statSync(outputPath).size : 0;
    checks.push({ name: "output file exists", passed: fileExists, detail: `${size} bytes`, severity: "failure" });
    if (!fileExists) {
        passed = false;
        failures.push("output file missing");
    }
    let probe = null;
    if (fileExists) {
        try {
            probe = await (0, ffmpeg_1.runFfprobe)(["-v", "error", "-show_format", "-show_streams", "-of", "json", outputPath]);
        }
        catch (error) {
            checks.push({ name: "ffprobe", passed: false, detail: `ffprobe failed: ${error instanceof Error ? error.message : String(error)}`, severity: "failure" });
            passed = false;
            failures.push("ffprobe failed");
        }
    }
    if (probe) {
        const streams = probe.streams || [];
        const videoStream = streams.find((s) => s.codec_type === "video");
        const audioStream = streams.find((s) => s.codec_type === "audio");
        const format = probe.format || {};
        checks.push({ name: "video stream", passed: !!videoStream, detail: videoStream ? `${videoStream.codec_name} ${videoStream.width}x${videoStream.height}` : "missing", severity: "failure" });
        if (!videoStream) {
            passed = false;
            failures.push("no video stream");
        }
        else {
            const resOk = (!width || videoStream.width === width) && (!height || videoStream.height === height);
            checks.push({ name: "resolution", passed: resOk, detail: `${videoStream.width}x${videoStream.height} expected ${width}x${height}`, severity: "failure" });
            if (!resOk) {
                passed = false;
                failures.push("wrong resolution");
            }
        }
        const duration = parseFloat(format.duration || "0");
        const durationOk = duration > 0 && Math.abs(duration - expectedDuration) < expectedDuration * 0.5;
        checks.push({ name: "duration", passed: durationOk, detail: `${duration.toFixed(2)}s expected ~${expectedDuration}s`, severity: "failure" });
        if (!durationOk) {
            passed = false;
            failures.push("bad duration");
        }
        if (requireAudio) {
            checks.push({ name: "audio stream", passed: !!audioStream, detail: audioStream ? audioStream.codec_name : "missing", severity: "failure" });
            if (!audioStream) {
                passed = false;
                failures.push("no audio stream");
            }
        }
        const isMp4 = !!(format.format_name && String(format.format_name).includes("mov"));
        checks.push({ name: "encoding mp4", passed: isMp4, detail: format.format_name || "unknown", severity: "warning" });
        if (!isMp4)
            warnings.push("container may not be MP4");
    }
    for (let i = 0; i < scenes.length; i++) {
        const scene = scenes[i];
        const sceneIndex = scene._sceneIndex ?? i + 1;
        const sceneDir = node_path_1.default.join(node_path_1.default.dirname(outputPath), `scene-${sceneIndex}`);
        const hasVideo = node_fs_1.default.existsSync(node_path_1.default.join(sceneDir, "scene.mp4"));
        const hasImage = ["jpg", "jpeg", "png", "webp"].some((ext) => node_fs_1.default.existsSync(node_path_1.default.join(sceneDir, `scene.${ext}`)));
        const hasShots = !!scene.shots && scene.shots.length > 0;
        const covered = hasVideo || hasImage || hasShots;
        checks.push({ name: `scene ${scene.id} visual coverage`, passed: covered, detail: covered ? "covered" : "missing media", severity: "failure", sceneId: scene.id });
        if (!covered) {
            passed = false;
            failures.push(`scene ${scene.id} missing visual media`);
        }
        const narrationPath = narrationPaths[scene.id] || scene.audioPath;
        const hasNarration = !!(narrationPath && node_fs_1.default.existsSync(narrationPath));
        checks.push({ name: `scene ${scene.id} narration coverage`, passed: hasNarration, detail: hasNarration ? "present" : "missing", severity: "failure", sceneId: scene.id });
        if (!hasNarration) {
            passed = false;
            failures.push(`scene ${scene.id} missing narration`);
        }
    }
    const assetPaths = [];
    for (const scene of scenes) {
        if (scene.imageUrl)
            assetPaths.push(scene.imageUrl);
        if (scene.videoUrl)
            assetPaths.push(scene.videoUrl);
    }
    const duplicates = assetPaths.filter((p, i) => assetPaths.indexOf(p) !== i);
    if (duplicates.length) {
        checks.push({ name: "repeated assets", passed: false, detail: `${duplicates.length} repeated asset references`, severity: "warning" });
        warnings.push("Repeated visual assets detected across scenes");
    }
    else {
        checks.push({ name: "repeated assets", passed: true, severity: "warning" });
    }
    if (fileExists) {
        try {
            const black = await runBlackDetect(outputPath, expectedDuration);
            checks.push({ name: "black frames", passed: !black.hasBlack, detail: `${black.sections} sections, max ${black.maxBlackDuration.toFixed(2)}s`, severity: "failure" });
            if (black.hasBlack) {
                passed = false;
                failures.push("unintended black sections");
            }
        }
        catch {
            warnings.push("black frame detection failed");
        }
    }
    for (const scene of scenes) {
        const narrationPath = narrationPaths[scene.id] || scene.audioPath;
        if (narrationPath && node_fs_1.default.existsSync(narrationPath)) {
            try {
                const silence = await runSilenceDetect(narrationPath);
                const ok = silence.maxSilence < 2;
                checks.push({ name: `scene ${scene.id} narration silence`, passed: ok, detail: `max silence ${silence.maxSilence.toFixed(2)}s`, severity: "warning", sceneId: scene.id });
                if (!ok)
                    warnings.push(`scene ${scene.id} narration has extended silence`);
            }
            catch {
                warnings.push(`scene ${scene.id} silence detection failed`);
            }
        }
    }
    if (musicRequested && fileExists) {
        const audioStream = probe?.streams?.find((s) => s.codec_type === "audio");
        checks.push({ name: "music present", passed: !!audioStream, detail: audioStream ? "audio stream present" : "no audio", severity: "warning" });
        if (!audioStream)
            warnings.push("music requested but no audio stream found");
    }
    return {
        projectId,
        passed: passed && failures.length === 0,
        checks,
        warnings,
        failures,
        createdAt: new Date().toISOString(),
    };
}
function saveQualityReport(projectDir, report) {
    const reportPath = node_path_1.default.join(projectDir, "quality-report.json");
    node_fs_1.default.writeFileSync(reportPath, JSON.stringify(report, null, 2), "utf-8");
    return reportPath;
}
function loadQualityReport(projectDir) {
    const reportPath = node_path_1.default.join(projectDir, "quality-report.json");
    if (!node_fs_1.default.existsSync(reportPath))
        return null;
    try {
        return JSON.parse(node_fs_1.default.readFileSync(reportPath, "utf-8"));
    }
    catch {
        return null;
    }
}
