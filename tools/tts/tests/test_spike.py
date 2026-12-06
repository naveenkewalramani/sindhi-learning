from pathlib import Path

from fakes import FakeSynth

from sindhi_tts.spike import SPIKE_WORDS, SpikeWord, run_spike


def test_spike_covers_all_four_implosives():
    focus = " ".join(w.focus for w in SPIKE_WORDS)
    for letter in ("ٻ", "ڄ", "ڏ", "ڳ"):
        assert letter in focus


def test_spike_writes_a_clip_per_script_and_a_rating_sheet(tmp_path: Path):
    words = (
        SpikeWord("ٻار", "ॿारु", "bbāru", "child", "implosive"),
        SpikeWord("ها", "हा", "hā", "yes"),
    )
    synth = FakeSynth(fail_on=("हा",))

    sheet = run_spike(synth, tmp_path, words)

    assert sorted(p.name for p in tmp_path.glob("*.mp3")) == [
        "01-arabic.mp3",
        "01-devanagari.mp3",
        "02-arabic.mp3",
    ]
    page = sheet.read_text(encoding="utf-8")
    assert 'src="01-arabic.mp3"' in page and "ॿारु" in page
    assert "failed" in page  # 02-devanagari
    assert '["bbāru", "hā"]' in page


def test_sheet_escapes_text(tmp_path: Path):
    sheet = run_spike(FakeSynth(), tmp_path, (SpikeWord("<b>", "<i>", "x", "<script>"),))
    page = sheet.read_text(encoding="utf-8")
    assert "<script>" not in page.split("<tbody>")[1].split("</tbody>")[0]
