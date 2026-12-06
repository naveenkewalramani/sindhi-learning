"""Generate missing clips and import parents' recordings. No CLI or network code here."""

import re
from collections.abc import Callable, Iterable
from contextlib import suppress
from dataclasses import dataclass, field
from pathlib import Path

from sindhi_tts.audio import clip_path, prepare_clip
from sindhi_tts.content import ContentRepo, Item, Kind, Script
from sindhi_tts.synth import Synthesizer

MAX_CLIP_BYTES = 1024 * 1024  # matches the bucket's file_size_limit

RECORDING_TYPES = {
    "mp3": "audio/mpeg",
    "m4a": "audio/mp4",
    "wav": "audio/wav",
    "ogg": "audio/ogg",
    "webm": "audio/webm",
}
RECORDING_NAME = re.compile(r"^(letter|word|sentence)-(\d+)\.([a-z0-9]+)$", re.IGNORECASE)


@dataclass
class Report:
    done: list[str] = field(default_factory=list)
    skipped: list[tuple[str, str]] = field(default_factory=list)
    failed: list[tuple[str, str]] = field(default_factory=list)


def needs_generation(item: Item, force: bool) -> bool:
    """Recorded clips are never replaced by TTS. Existing TTS only with --force."""
    if item.audio_source == "recorded":
        return False
    return force or item.audio_path is None


def select_items(
    items: Iterable[Item],
    kinds: Iterable[Kind] | None = None,
    force: bool = False,
    limit: int | None = None,
) -> list[Item]:
    wanted = set(kinds) if kinds else None
    chosen = [
        i for i in items if (wanted is None or i.kind in wanted) and needs_generation(i, force)
    ]
    return chosen[:limit] if limit is not None else chosen


def replace_clip(
    repo: ContentRepo, item: Item, path: str, data: bytes, content_type: str, source: str
) -> None:
    """Upload, then repoint the row, then delete the old file — in that order, so the
    app never points at a clip that doesn't exist."""
    repo.upload(path, data, content_type)
    repo.set_audio(item, path, source)  # type: ignore[arg-type]
    old = item.audio_path
    if old and old != path:
        # An orphaned file costs bytes, not correctness: never fail the import over it.
        with suppress(Exception):
            repo.remove(old)


def generate(
    repo: ContentRepo,
    synth: Synthesizer,
    items: list[Item],
    script: Script,
    on_progress: Callable[[Item], None] = lambda _: None,
) -> Report:
    report = Report()
    for item in items:
        on_progress(item)
        text = item.text(script).strip()
        if not text:
            report.skipped.append((item.key, f"no {script} text"))
            continue
        try:
            data = prepare_clip(synth.synthesize(text), synth.sample_rate)
            replace_clip(repo, item, clip_path(item, data, "mp3"), data, "audio/mpeg", "tts")
            report.done.append(item.key)
        except Exception as error:  # keep going: one bad item shouldn't stop the batch
            report.failed.append((item.key, str(error)))
    return report


def import_recordings(
    repo: ContentRepo, directory: Path, items: list[Item], dry_run: bool = False
) -> Report:
    """Files named like `word-12.m4a` (see `sindhi-tts items`) replace that item's audio."""
    by_key = {item.key: item for item in items}
    report = Report()
    for file in sorted(p for p in directory.iterdir() if p.is_file()):
        if file.name.startswith("."):
            continue
        match = RECORDING_NAME.match(file.name)
        if not match:
            report.skipped.append((file.name, "name must look like word-12.m4a"))
            continue
        kind, item_id, extension = match.group(1).lower(), match.group(2), match.group(3).lower()
        item = by_key.get(f"{kind}-{item_id}")
        if item is None:
            report.skipped.append((file.name, f"no {kind} with id {item_id}"))
            continue
        content_type = RECORDING_TYPES.get(extension)
        if content_type is None:
            report.skipped.append((file.name, f"unsupported type .{extension}"))
            continue
        data = file.read_bytes()
        if len(data) > MAX_CLIP_BYTES:
            report.skipped.append((file.name, "larger than 1 MB — trim the silence"))
            continue
        if not dry_run:
            path = clip_path(item, data, extension, recorded=True)
            try:
                replace_clip(repo, item, path, data, content_type, "recorded")
            except Exception as error:
                report.failed.append((file.name, str(error)))
                continue
        report.done.append(f"{file.name} → {item.key} ({item.roman})")
    return report
