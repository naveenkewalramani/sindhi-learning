"""Command line. Business logic lives in pipeline.py / spike.py; this layer only wires
settings, prints, and exits with a status code."""

import csv
import sys
from enum import StrEnum
from pathlib import Path
from typing import Annotated

import typer
from rich.console import Console
from rich.table import Table

from sindhi_tts import config
from sindhi_tts.content import ContentRepo, SupabaseRepo
from sindhi_tts.pipeline import Report, generate, import_recordings, select_items
from sindhi_tts.synth import ModelNotInstalledError, ParlerSynthesizer, Synthesizer


class ScriptChoice(StrEnum):
    arabic = "arabic"
    devanagari = "devanagari"


class KindChoice(StrEnum):
    letter = "letter"
    word = "word"
    sentence = "sentence"


app = typer.Typer(help="Sindhi pronunciation audio for the learning app.", no_args_is_help=True)
console = Console()
err = Console(stderr=True)

DeviceOption = Annotated[
    str, typer.Option(help="Torch device for the speech model: cpu, or mps on Apple Silicon.")
]


def make_repo() -> ContentRepo:
    settings = config.supabase_settings(config.load_env())
    return SupabaseRepo(settings.url, settings.secret_key)


def make_synth(device: str) -> Synthesizer:
    config.export_hf_token(config.load_env())
    console.print("Loading speech model (first run downloads it)…")
    return ParlerSynthesizer(device=device)


def _fail(message: str) -> typer.Exit:
    err.print(f"[red]✖ {message}[/red]")
    return typer.Exit(1)


def _repo() -> ContentRepo:
    try:
        return make_repo()
    except config.ConfigError as error:
        raise _fail(str(error)) from error


def _synth(device: str) -> Synthesizer:
    try:
        return make_synth(device)
    except ModelNotInstalledError as error:
        raise _fail(str(error)) from error


def _print_report(report: Report, verb: str) -> None:
    console.print(f"[green]✔ {verb} {len(report.done)}[/green]")
    for name, reason in report.skipped:
        console.print(f"  [yellow]↷ {name}: {reason}[/yellow]")
    for name, reason in report.failed:
        console.print(f"  [red]✖ {name}: {reason}[/red]")


@app.command()
def items(
    missing: Annotated[bool, typer.Option(help="Only items without audio.")] = False,
    as_csv: Annotated[bool, typer.Option("--csv", help="CSV for a recording checklist.")] = False,
) -> None:
    """List course items with their recording file name (e.g. word-12) and audio status."""
    rows = [i for i in _repo().items() if not missing or i.audio_path is None]
    if as_csv:
        writer = csv.writer(sys.stdout)
        writer.writerow(["file_name", "arabic", "devanagari", "roman", "meaning", "audio"])
        for i in rows:
            writer.writerow([i.key, i.arabic, i.devanagari, i.roman, i.label, i.audio_source or ""])
        return
    table = Table(title=f"{len(rows)} items")
    for column in ("file name", "Sindhi", "roman", "meaning", "audio"):
        table.add_column(column)
    for i in rows:
        table.add_row(i.key, i.arabic, i.roman, i.label, i.audio_source or "—")
    console.print(table)


@app.command()
def spike(
    out: Annotated[Path, typer.Option(help="Where to write clips and the sheet.")] = Path(
        "out/spike"
    ),
    device: DeviceOption = "cpu",
) -> None:
    """Synthesise the test words in both scripts and write a listening sheet for parents.
    Nothing is uploaded."""
    from sindhi_tts.spike import run_spike

    synth = _synth(device)
    sheet = run_spike(synth, out, on_progress=lambda w: console.print(f"  ▶ {w}"))
    console.print(
        f"[green]✔ Open {sheet} in a browser and ask a native speaker to rate it.[/green]"
    )


@app.command(name="generate")
def generate_cmd(
    script: Annotated[
        ScriptChoice,
        typer.Option(help="Which spelling to feed the model. Pick the winner of the spike."),
    ],
    kind: Annotated[
        list[KindChoice] | None, typer.Option(help="Limit to letter / word / sentence.")
    ] = None,
    force: Annotated[bool, typer.Option(help="Also regenerate existing TTS clips.")] = False,
    limit: Annotated[int | None, typer.Option(min=1)] = None,
    dry_run: Annotated[bool, typer.Option(help="List what would be generated.")] = False,
    device: DeviceOption = "cpu",
) -> None:
    """Synthesise missing clips and upload them. Recorded clips are never replaced."""
    repo = _repo()
    kinds = [k.value for k in kind] if kind else None
    todo = select_items(repo.items(), kinds=kinds, force=force, limit=limit)
    if not todo:
        console.print("[green]✔ Every item already has audio.[/green]")
        return
    if dry_run:
        for item in todo:
            console.print(f"  {item.key}: {item.text(script.value)} ({item.roman})")
        console.print(f"{len(todo)} clip(s) would be generated.")
        return
    report = generate(
        repo,
        _synth(device),
        todo,
        script.value,
        on_progress=lambda i: console.print(f"  ▶ {i.key}"),
    )
    _print_report(report, "Generated")
    if report.failed:
        raise typer.Exit(1)


@app.command(name="import-recordings")
def import_cmd(
    directory: Annotated[
        Path, typer.Argument(exists=True, file_okay=False, help="Folder of recordings.")
    ],
    dry_run: Annotated[bool, typer.Option(help="Check file names without uploading.")] = False,
) -> None:
    """Upload recordings named like word-12.m4a. They replace TTS for that item."""
    repo = _repo()
    report = import_recordings(repo, directory, repo.items(), dry_run=dry_run)
    _print_report(report, "Would import" if dry_run else "Imported")
    if report.failed:
        raise typer.Exit(1)
