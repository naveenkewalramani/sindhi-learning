"""Course items that can carry audio, and where their clips live."""

from dataclasses import dataclass
from typing import Literal, Protocol

Kind = Literal["letter", "word", "sentence"]
Script = Literal["arabic", "devanagari"]
AudioSource = Literal["tts", "recorded"]

KINDS: tuple[Kind, ...] = ("letter", "word", "sentence")
TABLES: dict[Kind, str] = {"letter": "letters", "word": "words", "sentence": "sentences"}
BUCKET = "audio"


@dataclass(frozen=True)
class Item:
    kind: Kind
    id: int
    arabic: str
    devanagari: str
    roman: str
    label: str  # English meaning, or the letter's name
    audio_path: str | None = None
    audio_source: AudioSource | None = None

    @property
    def key(self) -> str:
        """Stable handle, also the file name parents use for recordings: word-12."""
        return f"{self.kind}-{self.id}"

    def text(self, script: Script) -> str:
        return self.arabic if script == "arabic" else self.devanagari


class ContentRepo(Protocol):
    """Everything the pipeline needs from Supabase; tests pass an in-memory fake."""

    def items(self) -> list[Item]: ...

    def upload(self, path: str, data: bytes, content_type: str) -> None: ...

    def set_audio(self, item: Item, path: str, source: AudioSource) -> None: ...

    def remove(self, path: str) -> None: ...


class SupabaseRepo:
    """ContentRepo backed by the hosted project, using the service-role (secret) key."""

    def __init__(self, url: str, secret_key: str) -> None:
        from supabase import create_client

        self._client = create_client(url, secret_key)

    def items(self) -> list[Item]:
        items: list[Item] = []
        label_column = {"letter": "name", "word": "meaning_en", "sentence": "meaning_en"}
        for kind in KINDS:
            label = label_column[kind]
            rows = (
                self._client.table(TABLES[kind])
                .select(f"id, arabic, devanagari, roman, {label}, audio_path, audio_source")
                .order("id")
                .execute()
                .data
            )
            items.extend(
                Item(
                    kind=kind,
                    id=row["id"],
                    arabic=row["arabic"],
                    devanagari=row["devanagari"],
                    roman=row["roman"],
                    label=row[label],
                    audio_path=row["audio_path"],
                    audio_source=row["audio_source"],
                )
                for row in rows
            )
        return items

    def upload(self, path: str, data: bytes, content_type: str) -> None:
        # Paths contain a content hash, so a year-long cache is safe: new audio = new URL.
        self._client.storage.from_(BUCKET).upload(
            path,
            data,
            {"content-type": content_type, "cache-control": "31536000", "upsert": "true"},
        )

    def set_audio(self, item: Item, path: str, source: AudioSource) -> None:
        self._client.table(TABLES[item.kind]).update(
            {"audio_path": path, "audio_source": source}
        ).eq("id", item.id).execute()

    def remove(self, path: str) -> None:
        self._client.storage.from_(BUCKET).remove([path])
