# Bundled Piper voices

## `en_US-libritts_r-medium` (default)

- Source: [rhasspy/piper-voices — libritts_r medium](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/libritts_r/medium)
- Dataset: LibriTTS-R, [OpenSLR 141](https://www.openslr.org/141/), licensed **CC BY 4.0** ([licence text](https://creativecommons.org/licenses/by/4.0/))
- Voice conversion: Piper project (`rhasspy/piper-voices`)
- Speakers: 904. The default speaker is `0` (`Ivy`); set `PIPER_SPEAKER_ID` to use another.
- Model checksum: `bb2c2776cffbfd736c7c497f620c0ca6` (MD5, matches `voices.json`)
- Config checksum: `c740db18a0dab11b13ce0292ea1196c6` (MD5, matches `voices.json`)

Attribution: LibriTTS-R is by the LibriTTS-R authors, distributed under CC BY 4.0. The Piper ONNX conversion is part of the `rhasspy/piper-voices` collection. See `en_US-libritts_r-medium.MODEL_CARD` for the upstream card.

## `en_US-amy-medium` (retained for older plans)

- Source: [rhasspy/piper-voices — amy medium](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/amy/medium)
- Dataset: Mycroft AI Mimic 3 voices. See the upstream card for the dataset licence; commercial use requires attribution/share-alike terms.
- Kept as a fallback for projects created before the LibriTTS-R default.
