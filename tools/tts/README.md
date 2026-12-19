# sindhi-tts

Generates pronunciation audio for course items and uploads it to the public `audio` bucket in
Supabase Storage. Recorded clips, if we ever add any, always win over generated clips.

## Setup

```bash
cd tools/tts
uv sync                  # CLI, upload and recording import (small)
uv sync --extra model    # + Indic Parler-TTS for `spike` and `generate` (~2 GB of torch/model)
```

Secrets come from the repo root `.env.local` (see `.env.example`):

| Variable                              | Needed for                               |
| ------------------------------------- | ---------------------------------------- |
| `VITE_SUPABASE_URL`                   | everything except `spike`                |
| `SUPABASE_SECRET_KEY` (`sb_secret_…`) | `items`, `generate`, `import-recordings` |
| `HF_TOKEN` + accepted model terms     | `spike`, `generate`                      |

## Commands

```bash
uv run sindhi-tts spike                         # 20 test words × 2 scripts → out/spike/index.html
uv run sindhi-tts items --missing               # what still has no audio
uv run sindhi-tts items --csv > items.csv       # checklist of items and their audio
uv run sindhi-tts generate --script devanagari --dry-run
uv run sindhi-tts generate --script devanagari  # synthesise + upload missing clips
uv run sindhi-tts import-recordings ~/Desktop/recordings --dry-run
uv run sindhi-tts import-recordings ~/Desktop/recordings
```

## Workflow

1. **Spike.** Run `spike`, open `out/spike/index.html`, and rate each clip by ear
   from 1 to 5. Every word is read twice: once from Arabic script and once from Devanagari.
   Use "Copy results" to share the ratings.
2. **Decide.** If clips average 4 or higher, run `generate --script <the better script>`.
   Items rated 3 or lower: regenerate from the other script, or leave them without audio.
3. **Record (optional).** Name each file after the item key shown by `items`, e.g. `word-12.m4a`.
   Phone voice memos work. Then run `import-recordings`.
   Recorded clips are marked `audio_source = recorded`, and `generate` never overwrites them,
   even with `--force`.

## How uploads work

- File names include a hash of the audio (`words/12-3fa9c1d2e4.mp3`). A replaced clip gets a new
  URL, so a year-long CDN cache never serves stale audio.
- Each upload happens before the database row is pointed at the new file. The old file is deleted
  last. The app therefore never references a missing file.
- Only the secret key can write to the bucket. There are no storage policies for learners.

## Development

```bash
uv run pytest
uv run ruff check . && uv run ruff format --check .
```
