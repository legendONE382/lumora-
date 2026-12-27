#!/usr/bin/env python3
"""Reproducible Piper narration audition.

This script synthesises the same three scripts across voice models and
SynthesisConfig variations, then writes WAV files plus objective metrics. It
does not claim that any voice is more natural; a human must listen to the WAVs.

Run it inside the same virtual environment used by Lumora:

    PIPER_BINARY=/opt/piper/bin/python \
    PIPER_VOICE_DIR=/app/voices \
    python3 scripts/narration-audition.py

Candidate models can be supplied with --model:
    --model en_US-libritts_r-medium=voices/en_US-libritts_r-medium.onnx
    --model en_US-amy-medium=voices/en_US-amy-medium.onnx
"""

from __future__ import annotations

import argparse
import json
import os
import re
import time
import wave
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

try:
    from piper_tts import PiperVoice, SynthesisConfig
except ImportError:  # pragma: no cover
    from piper import PiperVoice, SynthesisConfig  # type: ignore

SCRIPTS = {
    "motivational": (
        "Being brave doesn't mean you're never afraid. It means you take a step even when you are. "
        "Think about the thing you've been putting off. You don't have to solve it all today. "
        "Just choose one small action you can take now, and take it. That's how confidence starts to grow."
    ),
    "educational": (
        "Think about what happens when sunlight reaches a leaf. The plant takes in water through its roots "
        "and carbon dioxide from the air. Using energy from sunlight, it produces glucose, which helps it grow."
    ),
    "documentary": (
        "Every morning, thousands of people begin their journey across Lagos. For many commuters, traffic is "
        "not just an inconvenience. It shapes when they leave home, when they arrive, and how much of the day "
        "they spend travelling."
    ),
}

VARIATIONS = {
    "baseline": {"lengthMultiplier": 1.0, "noiseOffset": 0.0, "noiseWOffset": 0.0, "sentenceSilence": 0.12},
    "measured": {"lengthMultiplier": 1.04, "noiseOffset": -0.02, "noiseWOffset": -0.02, "sentenceSilence": 0.16},
    "brisk": {"lengthMultiplier": 0.97, "noiseOffset": 0.0, "noiseWOffset": 0.0, "sentenceSilence": 0.08},
    "expressive": {"lengthMultiplier": 1.02, "noiseOffset": 0.03, "noiseWOffset": 0.02, "sentenceSilence": 0.18},
    "slow": {"lengthMultiplier": 1.10, "noiseOffset": -0.03, "noiseWOffset": -0.03, "sentenceSilence": 0.20},
}


@dataclass
class Model:
    name: str
    onnx: Path
    config: Path
    speaker_id: int | None = None


def default_models(voice_dir: Path) -> list[Model]:
    name = os.environ.get("PIPER_MODEL", "en_US-libritts_r-medium")
    onnx = voice_dir / f"{name}.onnx"
    config = voice_dir / f"{name}.onnx.json"
    if not onnx.exists():
        raise SystemExit(f"Default Piper model not found: {onnx}")
    return [Model(name, onnx, config)]


def parse_model(value: str) -> Model:
    if "=" not in value:
        raise SystemExit(f"--model must be name=/path/to/model.onnx: {value}")
    name, raw = value.split("=", 1)
    onnx = Path(raw)
    config = Path(f"{raw}.json")
    if not config.exists():
        config = onnx.with_suffix(onnx.suffix + ".json")
    if not onnx.exists() or not config.exists():
        raise SystemExit(f"Model files not found for {name}: {onnx}, {config}")
    return Model(name, onnx, config)


def split_sentences(text: str) -> list[str]:
    return [part.strip() for part in re.split(r"(?<=[.!?])\s+(?=[A-Z0-9\"'“])", text) if part.strip()]


def read_config(model: Model) -> dict:
    return json.loads(model.config.read_text(encoding="utf-8"))


def synthesis_config(model: Model, variation: dict) -> tuple[SynthesisConfig, dict]:
    config = read_config(model)
    inference = config.get("inference") or {}
    base_length = float(inference.get("length_scale", 1.0))
    base_noise = float(inference.get("noise_scale", 0.667))
    base_noise_w = float(inference.get("noise_w", 0.8))
    params = {
        "length_scale": round(base_length * variation["lengthMultiplier"], 4),
        "noise_scale": round(max(0.3, min(0.9, base_noise + variation["noiseOffset"])), 4),
        "noise_w_scale": round(max(0.3, min(0.95, base_noise_w + variation["noiseWOffset"])), 4),
        "sentence_silence": variation["sentenceSilence"],
    }
    return (
        SynthesisConfig(
            speaker_id=model.speaker_id,
            length_scale=params["length_scale"],
            noise_scale=params["noise_scale"],
            noise_w_scale=params["noise_w_scale"],
            # Silence is inserted by write_wav so metrics match the real worker.
            sentence_silence=0.0,
            normalize_audio=False,
        ),
        params,
    )


def write_wav(path: Path, chunks: Iterable, sample_rate: int, sentence_silence: float = 0.0) -> tuple[float, dict]:
    path.parent.mkdir(parents=True, exist_ok=True)
    frames = 0
    peak = 0.0
    square_sum = 0.0
    silent_samples = 0
    total_samples = 0
    with wave.open(str(path), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(sample_rate)
        first = True
        for chunk in chunks:
            pcm = chunk.audio_int16_bytes
            if not first and sentence_silence > 0:
                pause = b"\x00\x00" * int(round(sample_rate * sentence_silence))
                wav.writeframes(pause)
                frames += len(pause) // 2
                total_samples += len(pause) // 2
                silent_samples += len(pause) // 2
            first = False
            wav.writeframes(pcm)
            samples = len(pcm) // 2
            frames += samples
            if samples:
                import numpy as np

                audio = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768.0
                peak = max(peak, float(np.max(np.abs(audio))))
                square_sum += float(np.sum(audio * audio))
                silent_samples += int(np.sum(np.abs(audio) < 0.0056))
                total_samples += samples
    duration = frames / sample_rate if sample_rate else 0
    rms = (square_sum / total_samples) ** 0.5 if total_samples else 0
    return duration, {
        "peak": round(peak, 4),
        "rms": round(rms, 4),
        "silent_ratio": round(silent_samples / total_samples, 4) if total_samples else 1,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default=os.environ.get("AUDITION_OUTPUT", "tmp/narration-audition"))
    parser.add_argument("--voice-dir", default=os.environ.get("PIPER_VOICE_DIR", "voices"))
    parser.add_argument("--model", action="append", default=[], help="name=/path/to/model.onnx")
    parser.add_argument("--variation", action="append", default=[], choices=sorted(VARIATIONS))
    parser.add_argument("--script", action="append", default=[], choices=sorted(SCRIPTS))
    args = parser.parse_args()

    voice_dir = Path(args.voice_dir)
    models = [parse_model(value) for value in args.model] or default_models(voice_dir)
    variation_names = args.variation or list(VARIATIONS)
    script_names = args.script or list(SCRIPTS)
    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)

    results = []
    for model in models:
        started = time.perf_counter()
        voice = PiperVoice.load(str(model.onnx), config_path=str(model.config))
        load_seconds = time.perf_counter() - started
        for variation_name in variation_names:
            syn_config, params = synthesis_config(model, VARIATIONS[variation_name])
            for script_name in script_names:
                script_started = time.perf_counter()
                chunks = list(voice.synthesize(SCRIPTS[script_name], syn_config=syn_config))
                synth_seconds = time.perf_counter() - script_started
                file_path = output / f"{model.name}-{variation_name}-{script_name}.wav"
                duration, metrics = write_wav(file_path, chunks, voice.config.sample_rate, params["sentence_silence"])
                result = {
                    "model": model.name,
                    "variation": variation_name,
                    "script": script_name,
                    "params": params,
                    "load_seconds": round(load_seconds, 3),
                    "synthesis_seconds": round(synth_seconds, 3),
                    "audio_seconds": round(duration, 3),
                    "realtime_factor": round(synth_seconds / duration, 3) if duration else None,
                    "file": str(file_path),
                    **metrics,
                }
                results.append(result)
                print(
                    f"{model.name:28} {variation_name:10} {script_name:13} "
                    f"audio={duration:6.2f}s synth={synth_seconds:5.2f}s "
                    f"rtf={result['realtime_factor']} peak={metrics['peak']:.2f} rms={metrics['rms']:.3f}"
                )

    metrics_path = output / "metrics.json"
    metrics_path.write_text(json.dumps(results, indent=2), encoding="utf-8")
    print(f"\nWrote {len(results)} samples to {output}")
    print(f"Metrics: {metrics_path}")
    print("Listen to the WAVs before choosing a voice. Metrics cannot judge naturalness.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
