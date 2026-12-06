"""Test doubles shared by the test modules (imported as `fakes`)."""

from dataclasses import replace

import numpy as np

from sindhi_tts.content import Item

SAMPLE_RATE = 16_000


class FakeSynth:
    """A short tone wrapped in silence; fails for any text listed in `fail_on`."""

    sample_rate = SAMPLE_RATE

    def __init__(self, fail_on: tuple[str, ...] = ()) -> None:
        self.calls: list[str] = []
        self.fail_on = fail_on

    def synthesize(self, text: str) -> np.ndarray:
        self.calls.append(text)
        if text in self.fail_on:
            raise RuntimeError(f"model choked on {text}")
        t = np.arange(int(0.3 * SAMPLE_RATE)) / SAMPLE_RATE
        tone = 0.3 * np.sin(2 * np.pi * 440 * t)
        silence = np.zeros(int(0.5 * SAMPLE_RATE))
        return np.concatenate([silence, tone, silence]).astype(np.float32)


class FakeRepo:
    """In-memory Supabase: records every call in order."""

    def __init__(self, items: list[Item]) -> None:
        self._items = {i.key: i for i in items}
        self.files: dict[str, bytes] = {}
        self.log: list[tuple[str, str]] = []

    def items(self) -> list[Item]:
        return list(self._items.values())

    def upload(self, path: str, data: bytes, content_type: str) -> None:
        self.log.append(("upload", path))
        self.files[path] = data

    def set_audio(self, item: Item, path: str, source: str) -> None:
        self.log.append(("set_audio", f"{item.key}={path}"))
        self._items[item.key] = replace(item, audio_path=path, audio_source=source)  # type: ignore[arg-type]

    def remove(self, path: str) -> None:
        self.log.append(("remove", path))
        self.files.pop(path, None)

    def get(self, key: str) -> Item:
        return self._items[key]


def word(id: int, **kw) -> Item:
    base = dict(
        kind="word", id=id, arabic=f"ar{id}", devanagari=f"de{id}", roman=f"r{id}", label=f"m{id}"
    )
    return Item(**(base | kw))  # type: ignore[arg-type]
