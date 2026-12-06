"""Clean up synthesised audio and encode it for the web."""

import hashlib
import io

import numpy as np
import soundfile as sf

from sindhi_tts.content import Item


def trim_silence(
    samples: np.ndarray, sample_rate: int, threshold_db: float = -40.0, pad_ms: int = 80
) -> np.ndarray:
    """Cut leading/trailing near-silence, keeping a short pad so words don't clip."""
    if samples.size == 0:
        return samples
    peak = float(np.max(np.abs(samples)))
    if peak == 0.0:
        return samples[:0]
    threshold = peak * 10 ** (threshold_db / 20)
    loud = np.flatnonzero(np.abs(samples) > threshold)
    pad = int(sample_rate * pad_ms / 1000)
    start = max(0, int(loud[0]) - pad)
    end = min(samples.size, int(loud[-1]) + pad + 1)
    return samples[start:end]


def normalize(samples: np.ndarray, peak: float = 0.9) -> np.ndarray:
    """Scale to a consistent loudness so clips don't jump in volume between items."""
    current = float(np.max(np.abs(samples))) if samples.size else 0.0
    if current == 0.0:
        return samples
    return (samples * (peak / current)).astype(np.float32)


def encode_mp3(samples: np.ndarray, sample_rate: int) -> bytes:
    """MP3 plays in every browser. A one-word clip is a few KB."""
    buffer = io.BytesIO()
    sf.write(buffer, samples, sample_rate, format="MP3")
    return buffer.getvalue()


def prepare_clip(samples: np.ndarray, sample_rate: int) -> bytes:
    cleaned = normalize(trim_silence(np.asarray(samples, dtype=np.float32), sample_rate))
    if cleaned.size == 0:
        raise ValueError("synthesised audio is silent")
    return encode_mp3(cleaned, sample_rate)


def clip_path(item: Item, data: bytes, extension: str, recorded: bool = False) -> str:
    """Storage path with a content hash: re-generating a clip gives it a new URL,
    so browsers and the CDN never serve the stale one."""
    digest = hashlib.sha256(data).hexdigest()[:10]
    tag = "rec-" if recorded else ""
    return f"{item.kind}s/{item.id}-{tag}{digest}.{extension}"
