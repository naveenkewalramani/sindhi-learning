from pathlib import Path

from fakes import FakeRepo, FakeSynth, word

from sindhi_tts.pipeline import MAX_CLIP_BYTES, generate, import_recordings, select_items


def test_select_skips_recorded_and_existing_unless_forced():
    fresh = word(1)
    tts = word(2, audio_path="words/2-a.mp3", audio_source="tts")
    recorded = word(3, audio_path="words/3-rec-a.m4a", audio_source="recorded")
    letter = word(4, kind="letter")

    assert select_items([fresh, tts, recorded]) == [fresh]
    assert select_items([fresh, tts, recorded], force=True) == [fresh, tts]
    assert select_items([fresh, letter], kinds=["letter"]) == [letter]
    assert select_items([word(5), word(6), word(7)], limit=2) == [word(5), word(6)]


def test_generate_uploads_before_repointing_and_removes_the_old_clip(synth: FakeSynth):
    old = word(2, audio_path="words/2-old.mp3", audio_source="tts")
    repo = FakeRepo([old])

    report = generate(repo, synth, [old], script="devanagari")

    assert report.done == ["word-2"]
    assert synth.calls == ["de2"]
    new_path = repo.get("word-2").audio_path
    assert new_path is not None and new_path.startswith("words/2-") and new_path != old.audio_path
    assert repo.get("word-2").audio_source == "tts"
    assert [op for op, _ in repo.log] == ["upload", "set_audio", "remove"]
    assert repo.log[2] == ("remove", "words/2-old.mp3")


def test_generate_uses_the_chosen_script(synth: FakeSynth):
    generate(FakeRepo([word(1)]), synth, [word(1)], script="arabic")
    assert synth.calls == ["ar1"]


def test_one_failure_does_not_stop_the_batch():
    repo = FakeRepo([word(1), word(2)])
    report = generate(repo, FakeSynth(fail_on=("de1",)), [word(1), word(2)], script="devanagari")
    assert report.done == ["word-2"]
    assert report.failed == [("word-1", "model choked on de1")]
    assert repo.get("word-1").audio_path is None


def test_items_without_text_in_the_script_are_skipped(synth: FakeSynth):
    report = generate(
        FakeRepo([word(1, devanagari=" ")]), synth, [word(1, devanagari=" ")], "devanagari"
    )
    assert report.skipped == [("word-1", "no devanagari text")]
    assert synth.calls == []


def test_import_recordings_matches_file_names_to_items(recordings: Path):
    (recordings / "word-1.m4a").write_bytes(b"voice memo")
    (recordings / "WORD-2.MP3").write_bytes(b"mp3")
    (recordings / "word-99.m4a").write_bytes(b"x")
    (recordings / "salam.m4a").write_bytes(b"x")
    (recordings / "word-3.flac").write_bytes(b"x")
    (recordings / ".DS_Store").write_bytes(b"x")
    repo = FakeRepo([word(1, audio_path="words/1-tts.mp3", audio_source="tts"), word(2), word(3)])

    report = import_recordings(repo, recordings, repo.items())

    assert report.done == ["WORD-2.MP3 → word-2 (r2)", "word-1.m4a → word-1 (r1)"]
    assert dict(report.skipped) == {
        "salam.m4a": "name must look like word-12.m4a",
        "word-3.flac": "unsupported type .flac",
        "word-99.m4a": "no word with id 99",
    }
    first = repo.get("word-1")
    assert first.audio_source == "recorded"
    assert first.audio_path is not None and first.audio_path.endswith(".m4a")
    assert ("remove", "words/1-tts.mp3") in repo.log


def test_import_dry_run_changes_nothing(recordings: Path):
    (recordings / "word-1.m4a").write_bytes(b"voice memo")
    repo = FakeRepo([word(1)])
    report = import_recordings(repo, recordings, repo.items(), dry_run=True)
    assert len(report.done) == 1
    assert repo.log == []


def test_import_refuses_files_over_the_bucket_limit(recordings: Path):
    (recordings / "word-1.wav").write_bytes(b"0" * (MAX_CLIP_BYTES + 1))
    repo = FakeRepo([word(1)])
    report = import_recordings(repo, recordings, repo.items())
    assert report.skipped == [("word-1.wav", "larger than 1 MB — trim the silence")]
    assert repo.log == []
