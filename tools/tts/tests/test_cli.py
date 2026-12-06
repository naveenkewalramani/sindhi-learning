from pathlib import Path

from fakes import FakeRepo, FakeSynth, word
from typer.testing import CliRunner

from sindhi_tts import cli
from sindhi_tts.config import ConfigError
from sindhi_tts.synth import ModelNotInstalledError

runner = CliRunner()


def test_items_csv_lists_recording_file_names(mocker):
    mocker.patch.object(cli, "make_repo", return_value=FakeRepo([word(12), word(13)]))
    result = runner.invoke(cli.app, ["items", "--csv"])
    assert result.exit_code == 0
    assert "word-12,ar12,de12,r12,m12," in result.stdout


def test_generate_dry_run_lists_without_loading_the_model(mocker):
    mocker.patch.object(cli, "make_repo", return_value=FakeRepo([word(1)]))
    make_synth = mocker.patch.object(cli, "make_synth")
    result = runner.invoke(cli.app, ["generate", "--script", "devanagari", "--dry-run"])
    assert result.exit_code == 0
    assert "word-1: de1" in result.stdout
    make_synth.assert_not_called()


def test_generate_requires_choosing_a_script():
    result = runner.invoke(cli.app, ["generate"])
    assert result.exit_code != 0


def test_generate_uploads_and_reports(mocker):
    repo = FakeRepo([word(1)])
    mocker.patch.object(cli, "make_repo", return_value=repo)
    mocker.patch.object(cli, "make_synth", return_value=FakeSynth())
    result = runner.invoke(cli.app, ["generate", "--script", "arabic"])
    assert result.exit_code == 0, result.output
    assert "Generated 1" in result.stdout
    assert repo.get("word-1").audio_source == "tts"


def test_generate_exits_non_zero_when_an_item_fails(mocker):
    mocker.patch.object(cli, "make_repo", return_value=FakeRepo([word(1)]))
    mocker.patch.object(cli, "make_synth", return_value=FakeSynth(fail_on=("ar1",)))
    result = runner.invoke(cli.app, ["generate", "--script", "arabic"])
    assert result.exit_code == 1


def test_missing_secret_key_gives_a_clear_message(mocker):
    mocker.patch.object(cli, "make_repo", side_effect=ConfigError("SUPABASE_SECRET_KEY is not set"))
    result = runner.invoke(cli.app, ["items"])
    assert result.exit_code == 1
    assert "SUPABASE_SECRET_KEY is not set" in result.output


def test_missing_model_says_how_to_install_it(mocker):
    mocker.patch.object(cli, "make_repo", return_value=FakeRepo([word(1)]))
    mocker.patch.object(
        cli, "make_synth", side_effect=ModelNotInstalledError("Run: uv sync --extra model")
    )
    result = runner.invoke(cli.app, ["generate", "--script", "arabic"])
    assert result.exit_code == 1
    assert "uv sync --extra model" in result.output


def test_import_recordings_command(mocker, tmp_path: Path):
    (tmp_path / "word-1.m4a").write_bytes(b"voice")
    repo = FakeRepo([word(1)])
    mocker.patch.object(cli, "make_repo", return_value=repo)
    result = runner.invoke(cli.app, ["import-recordings", str(tmp_path)])
    assert result.exit_code == 0, result.output
    assert repo.get("word-1").audio_source == "recorded"
