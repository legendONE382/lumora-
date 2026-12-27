#!/usr/bin/env python3
"""Synthesise a complete narration track with one loaded Piper voice.

The Node process starts this worker once per video. The worker reads a JSON
request from stdin, loads the voice once, synthesises every scene in order and
returns exact sentence/scene timings. This avoids reloading the ONNX model for
every scene and keeps one consistent performance across the video.
"""

from __future__ import annotations

import argparse
from dataclasses import replace
import json
import os
import re
import sys
import time
import wave

try:
    from piper_tts import PiperVoice, SynthesisConfig  # piper-tts >= 1.9
except ImportError:  # pragma: no cover - older deployments
    from piper import PiperVoice, SynthesisConfig  # type: ignore


ABBREVIATIONS = re.compile(
    r"\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e|No|Fig)\.", re.IGNORECASE
)


def split_sentences(text: str) -> list[str]:
    text = re.sub(r"\s+", " ", (text or "").strip())
    if not text:
        return []

    # Protect common abbreviations so "Dr. Smith" is not split into two
    # sentences and given an artificial pause.
    text = ABBREVIATIONS.sub(lambda match: match.group(0)[:-1] + "\u0001", text)
    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9\"'“])", text)
    parts = [part.replace("\u0001", ".") for part in parts]
    sentences: list[str] = []
    for part in parts:
        part = part.strip()
        if not part:
            continue
        if len(part) > 420:
            # Piper handles long text, but very long sentences make timing and
            # caption alignment poor. Split at the last natural clause boundary.
            chunks = re.split(r"(?<=[,;:])\s+", part)
            current = ""
            for chunk in chunks:
                candidate = f"{current} {chunk}".strip()
                if current and len(candidate) > 360:
                    sentences.append(current)
                    current = chunk
                else:
                    current = candidate
            if current:
                sentences.append(current)
        else:
            sentences.append(part)
    return sentences


def split_clauses(sentence: str) -> list[tuple[str, float]]:
    """Break long sentences at natural clauses and return a breath gap per unit."""
    if len(sentence) < 120:
        return [(sentence, 0.0)]

    parts = [part.strip() for part in re.split(r"(?<=[,;:])\s+", sentence) if part.strip()]
    units: list[str] = []
    for part in parts:
        if units and len(part) < 18:
            units[-1] = f"{units[-1]} {part}"
        else:
            units.append(part)
    if len(units) < 2:
        return [(sentence, 0.0)]

    result: list[tuple[str, float]] = []
    for index, unit in enumerate(units):
        gap = 0.0
        if index < len(units) - 1:
            if unit.endswith(";"):
                gap = 0.085
            elif unit.endswith(":"):
                gap = 0.075
            elif unit.endswith(","):
                gap = 0.055
        result.append((unit, gap))
    return result


def sentence_prosody(base: SynthesisConfig, text: str, index: int, total: int) -> SynthesisConfig:
    """Add small, deterministic prosody changes without leaving the model's range."""
    length_scale = float(base.length_scale or 1.0)
    noise_scale = float(base.noise_scale or 0.667)
    noise_w_scale = float(base.noise_w_scale or 0.8)

    if text.rstrip().endswith("?"):
        length_scale *= 1.04
    elif text.rstrip().endswith("!"):
        length_scale *= 0.98
    if index == 0:
        length_scale *= 1.01
    elif index == total - 1:
        length_scale *= 1.02
    if len(text) > 180:
        length_scale *= 0.99

    # A very small alternating variation prevents every sentence from having
    # an identical pitch contour while staying close to the trained defaults.
    noise_scale += 0.008 if index % 2 == 0 else -0.004
    noise_w_scale += 0.006 if index % 2 == 0 else -0.003

    return replace(
        base,
        # The Node planner selects the model-specific base tempo. Keep the
        # small expressive variation bounded so no genre can run away with it.
        length_scale=max(0.85, min(2.2, length_scale)),
        noise_scale=max(0.3, min(0.9, noise_scale)),
        noise_w_scale=max(0.3, min(0.95, noise_w_scale)),
    )


def silence_bytes(sample_rate: int, seconds: float) -> bytes:
    if seconds <= 0:
        return b""
    return b"\x00\x00" * max(0, int(round(sample_rate * seconds)))


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", required=True)
    parser.add_argument("--config", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--timing", required=True)
    parser.add_argument("--scene-dir", required=True)
    args = parser.parse_args()

    request = json.load(sys.stdin)
    scenes = request.get("scenes") or []
    if not scenes:
        raise ValueError("No scenes supplied to Piper worker")

    started = time.perf_counter()
    voice = PiperVoice.load(args.model, config_path=args.config)
    load_seconds = time.perf_counter() - started

    with open(args.config, "r", encoding="utf-8") as fh:
        model_config = json.load(fh)
    inference = model_config.get("inference") or {}

    params = request.get("params") or {}
    length_scale = float(params.get("lengthScale", inference.get("length_scale", 1.0)))
    noise_scale = float(params.get("noiseScale", inference.get("noise_scale", 0.667)))
    noise_w_scale = float(params.get("noiseWScale", inference.get("noise_w", 0.8)))
    volume = float(params.get("volume", 1.0))
    sentence_silence = max(0.0, float(params.get("sentenceSilence", 0.12)))
    scene_silence = max(0.0, float(params.get("sceneSilence", 0.18)))
    speaker_id = params.get("speakerId")
    if speaker_id is not None:
        speaker_id = int(speaker_id)

    syn_config = SynthesisConfig(
        speaker_id=speaker_id,
        length_scale=length_scale,
        noise_scale=noise_scale,
        noise_w_scale=noise_w_scale,
        # Normalise the finished track once in FFmpeg. Per-sentence
        # normalisation makes volume pump between sentences.
        normalize_audio=False,
        volume=volume,
        sentence_silence=0.0,  # silence is inserted explicitly for exact timing
    )

    sample_rate = int(voice.config.sample_rate)
    os.makedirs(args.scene_dir, exist_ok=True)
    continuous = bytearray()
    timing_scenes = []
    cursor_samples = 0
    synthesis_started = time.perf_counter()

    for scene in scenes:
        scene_id = str(scene.get("id") or f"scene_{len(timing_scenes) + 1}")
        text = str(scene.get("text") or "")
        sentences = split_sentences(text)
        if not sentences:
            raise ValueError(f"Scene {scene_id} has no speakable text")

        scene_start_sample = cursor_samples
        scene_bytes = bytearray()
        sentence_timings = []

        for sentence_index, sentence in enumerate(sentences):
            sentence_start = cursor_samples
            sentence_audio = bytearray()
            units = split_clauses(sentence)

            for unit_index, (unit, clause_gap) in enumerate(units):
                unit_config = sentence_prosody(syn_config, unit, sentence_index, len(sentences))
                chunks = list(voice.synthesize(unit, syn_config=unit_config))
                unit_audio = b"".join(chunk.audio_int16_bytes for chunk in chunks)
                if not unit_audio:
                    raise ValueError(f"Piper produced no audio for scene {scene_id}")
                sentence_audio.extend(unit_audio)
                if clause_gap > 0 and unit_index < len(units) - 1:
                    sentence_audio.extend(silence_bytes(sample_rate, clause_gap))

            if not sentence_audio:
                raise ValueError(f"Piper produced no audio for scene {scene_id}")
            sentence_audio_bytes = bytes(sentence_audio)
            continuous.extend(sentence_audio_bytes)
            scene_bytes.extend(sentence_audio_bytes)
            cursor_samples += len(sentence_audio_bytes) // 2
            sentence_end = cursor_samples
            sentence_timings.append(
                {
                    "text": sentence,
                    "start": round(sentence_start / sample_rate, 3),
                    "end": round(sentence_end / sample_rate, 3),
                }
            )

            # Vary the gap slightly by punctuation and sentence length. A
            # constant gap is one of the strongest "machine narration" cues.
            pause_seconds = sentence_silence
            if sentence.rstrip().endswith(("?", "!")):
                pause_seconds *= 1.2
            if len(sentence) > 140:
                pause_seconds *= 1.1
            pause_seconds = max(0.06, min(0.45, pause_seconds))
            pause = silence_bytes(sample_rate, pause_seconds)
            continuous.extend(pause)
            scene_bytes.extend(pause)
            cursor_samples += len(pause) // 2

        scene_pause = silence_bytes(sample_rate, scene_silence)
        continuous.extend(scene_pause)
        scene_bytes.extend(scene_pause)
        cursor_samples += len(scene_pause) // 2
        scene_end_sample = cursor_samples

        safe_scene_id = re.sub(r"[^A-Za-z0-9_-]", "_", scene_id)
        scene_path = os.path.join(args.scene_dir, f"{safe_scene_id}.wav")
        with wave.open(scene_path, "wb") as wav:
            wav.setnchannels(1)
            wav.setsampwidth(2)
            wav.setframerate(sample_rate)
            wav.writeframes(bytes(scene_bytes))

        timing_scenes.append(
            {
                "sceneId": scene_id,
                "start": round(scene_start_sample / sample_rate, 3),
                "end": round(scene_end_sample / sample_rate, 3),
                "sentences": sentence_timings,
                "path": scene_path,
            }
        )

    with wave.open(args.output, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(sample_rate)
        wav.writeframes(bytes(continuous))

    synthesis_seconds = time.perf_counter() - synthesis_started
    duration = len(continuous) / 2 / sample_rate
    timing = {
        "engine": "piper",
        "voiceId": request.get("voice", {}).get("voiceId", os.path.basename(args.model)),
        "sampleRate": sample_rate,
        "duration": round(duration, 3),
        "loadSeconds": round(load_seconds, 3),
        "synthesisSeconds": round(synthesis_seconds, 3),
        "realtimeFactor": round(synthesis_seconds / duration, 3) if duration else None,
        "scenes": timing_scenes,
    }
    with open(args.timing, "w", encoding="utf-8") as fh:
        json.dump(timing, fh, ensure_ascii=False, indent=2)

    print(json.dumps(timing))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:  # noqa: BLE001 - worker boundary must report cleanly
        print(f"piper_worker_error: {exc}", file=sys.stderr)
        raise SystemExit(1)
