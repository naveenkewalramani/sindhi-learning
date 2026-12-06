import numpy as np
import pytest
from fakes import SAMPLE_RATE, FakeSynth, word

from sindhi_tts.audio import clip_path, encode_mp3, normalize, prepare_clip, trim_silence


def test_trim_silence_keeps_the_sound_and_a_short_pad():
    samples = FakeSynth().synthesize("x")
    trimmed = trim_silence(samples, SAMPLE_RATE, pad_ms=80)
    tone_seconds, pad_seconds = 0.3, 0.08
    assert trimmed.size == pytest.approx((tone_seconds + 2 * pad_seconds) * SAMPLE_RATE, abs=50)


def test_trim_silence_of_pure_silence_is_empty():
    assert trim_silence(np.zeros(1000, dtype=np.float32), SAMPLE_RATE).size == 0


def test_normalize_scales_to_target_peak():
    out = normalize(np.array([0.1, -0.2, 0.05], dtype=np.float32), peak=0.9)
    assert float(np.max(np.abs(out))) == pytest.approx(0.9)


def test_encode_mp3_produces_an_mp3():
    data = encode_mp3(FakeSynth().synthesize("x"), SAMPLE_RATE)
    # ID3 tag or an MPEG frame sync
    assert data[:3] == b"ID3" or (data[0] == 0xFF and data[1] & 0xE0 == 0xE0)


def test_prepare_clip_rejects_silence():
    with pytest.raises(ValueError, match="silent"):
        prepare_clip(np.zeros(16_000, dtype=np.float32), SAMPLE_RATE)


def test_clip_path_changes_with_content_so_caches_never_serve_stale_audio():
    item = word(12)
    a = clip_path(item, b"one", "mp3")
    assert a.startswith("words/12-") and a.endswith(".mp3")
    assert clip_path(item, b"one", "mp3") == a
    assert clip_path(item, b"two", "mp3") != a
    assert "-rec-" in clip_path(item, b"one", "m4a", recorded=True)
