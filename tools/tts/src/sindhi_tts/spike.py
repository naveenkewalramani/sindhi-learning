"""TTS spike: synthesise a fixed word list in both scripts and build a rating sheet
for native listeners (spec §3 TTS spike: implosives ٻ ڄ ڏ ڳ, parents rate)."""

import html
import json
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

from sindhi_tts.audio import prepare_clip
from sindhi_tts.content import Script
from sindhi_tts.synth import Synthesizer


@dataclass(frozen=True)
class SpikeWord:
    arabic: str
    devanagari: str
    roman: str
    english: str
    focus: str = ""  # what this word tests


# UNVERIFIED: spellings and transliterations need a native speaker's check, like the seed.
SPIKE_WORDS: tuple[SpikeWord, ...] = (
    # The four implosives — the sounds most likely to go wrong.
    SpikeWord("ٻار", "ॿारु", "bbāru", "child", "implosive ٻ / ॿ"),
    SpikeWord("ٻه", "ॿ", "bba", "two", "implosive ٻ / ॿ"),
    SpikeWord("ڄڀ", "ॼभ", "jjibha", "tongue", "implosive ڄ / ॼ"),
    SpikeWord("ڄاڻ", "ॼाणु", "jjāṇu", "knowledge", "implosive ڄ / ॼ"),
    SpikeWord("ڏاڏو", "ॾाॾो", "ddāddo", "grandfather", "implosive ڏ / ॾ"),
    SpikeWord("ڏينهن", "ॾींहुं", "ddīnhun", "day", "implosive ڏ / ॾ"),
    SpikeWord("ڳالهه", "ॻाल्हि", "ggālhi", "talk", "implosive ڳ / ॻ"),
    SpikeWord("ڳوٺ", "ॻोठु", "ggoṭhu", "village", "implosive ڳ / ॻ"),
    # Aspirates and retroflexes that a Hindi/Urdu-trained model may flatten.
    SpikeWord("ڀاءُ", "भाउ", "bhāu", "brother", "aspirate ڀ / भ"),
    SpikeWord("ٺيڪ", "ठीक", "ṭhīk", "fine", "retroflex ٺ / ठ"),
    SpikeWord("ڊپ", "डपु", "ḍapu", "fear", "retroflex ڊ / ड"),
    SpikeWord("ڻ", "ण", "ṇa", "(letter ṇ)", "retroflex nasal ڻ / ण"),
    # Everyday words from the first lessons.
    SpikeWord("سلام", "सलाम", "salām", "hello"),
    SpikeWord("ها", "हा", "hā", "yes"),
    SpikeWord("نه", "न", "na", "no"),
    SpikeWord("مهرباني", "महरबानी", "meharbānī", "thank you"),
    SpikeWord("بابا", "बाबा", "bābā", "father"),
    SpikeWord("امان", "अमां", "amān", "mother"),
    # A whole sentence, to judge rhythm and intonation.
    SpikeWord("مان ٺيڪ آهيان", "मां ठीक आहियां", "mān ṭhīk āhiyān", "I am fine", "sentence"),
    SpikeWord(
        "توهان ڪيئن آهيو؟", "तव्हां कीअं आहियो?", "tavhān kīan āhiyo?", "How are you?", "sentence"
    ),
)

SCRIPTS: tuple[Script, ...] = ("arabic", "devanagari")


def run_spike(
    synth: Synthesizer,
    out_dir: Path,
    words: tuple[SpikeWord, ...] = SPIKE_WORDS,
    on_progress: Callable[[str], None] = lambda _: None,
) -> Path:
    """Writes one MP3 per word per script plus index.html. Returns the sheet's path."""
    out_dir.mkdir(parents=True, exist_ok=True)
    clips: dict[tuple[int, Script], str | None] = {}
    for n, word in enumerate(words, start=1):
        for script in SCRIPTS:
            text = word.arabic if script == "arabic" else word.devanagari
            on_progress(f"{word.roman} ({script})")
            name = f"{n:02d}-{script}.mp3"
            try:
                (out_dir / name).write_bytes(
                    prepare_clip(synth.synthesize(text), synth.sample_rate)
                )
                clips[(n, script)] = name
            except Exception:
                clips[(n, script)] = None  # shown as "failed" on the sheet
    sheet = out_dir / "index.html"
    sheet.write_text(render_sheet(words, clips), encoding="utf-8")
    return sheet


def render_sheet(words: tuple[SpikeWord, ...], clips: dict[tuple[int, Script], str | None]) -> str:
    esc = html.escape
    rows = []
    for n, word in enumerate(words, start=1):
        cells = []
        for script in SCRIPTS:
            clip = clips.get((n, script))
            player = (
                f'<audio controls preload="none" src="{esc(clip)}"></audio>'
                if clip
                else '<span class="failed">failed</span>'
            )
            options = "".join(f'<option value="{v}">{v}</option>' for v in range(1, 6))
            cells.append(
                f"<td>{player}<br><select data-id='{n}-{script}' aria-label='Rating {n} {script}'>"
                f'<option value="">rate…</option>{options}</select></td>'
            )
        rows.append(
            "<tr>"
            f"<td>{n}</td>"
            f'<td><span lang="sd-Arab" dir="rtl" class="ar">{esc(word.arabic)}</span><br>'
            f'<span lang="sd-Deva">{esc(word.devanagari)}</span></td>'
            f"<td><i>{esc(word.roman)}</i><br>{esc(word.english)}</td>"
            f"<td>{esc(word.focus)}</td>"
            f"{''.join(cells)}"
            f'<td><input data-note="{n}" aria-label="Note {n}"'
            ' placeholder="what sounded wrong?"></td>'
            "</tr>"
        )
    words_json = json.dumps([w.roman for w in words], ensure_ascii=False)
    return SHEET_TEMPLATE.replace("{{ROWS}}", "\n".join(rows)).replace("{{WORDS}}", words_json)


SHEET_TEMPLATE = """<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Sindhi TTS listening test</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 2rem; color: #1f2328; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border-bottom: 1px solid #e5e7eb; padding: .6rem;
           vertical-align: top; text-align: left; }
  .ar { font-size: 1.6rem; font-family: 'Noto Naskh Arabic', serif; }
  .failed { color: #b91c1c; }
  input { width: 14rem; }
  button { font: inherit; padding: .6rem 1.2rem; margin-top: 1rem; }
</style>
<h1>Sindhi pronunciation — listening test</h1>
<p>Play each clip and rate how a native speaker would hear it:
<b>1</b> can't understand · <b>2</b> understandable but wrong sounds ·
<b>3</b> clearly a foreign accent ·
<b>4</b> small slip · <b>5</b> sounds natural. Same words are read from Arabic and from Devanagari
script — tell us which version sounds better.</p>
<table>
  <thead><tr><th>#</th><th>Word</th><th>Meaning</th><th>Tests</th>
  <th>From Arabic script</th><th>From Devanagari</th><th>Notes</th></tr></thead>
  <tbody>
{{ROWS}}
  </tbody>
</table>
<button id="copy">Copy results</button> <span id="status" role="status"></span>
<script>
  const words = {{WORDS}};
  document.getElementById('copy').addEventListener('click', async () => {
    const lines = ['#,word,arabic,devanagari,note'];
    words.forEach((w, i) => {
      const n = i + 1;
      const get = (s) => document.querySelector(`[data-id="${n}-${s}"]`).value;
      const note = document.querySelector(`[data-note="${n}"]`).value.replaceAll('"', "'");
      lines.push(`${n},${w},${get('arabic')},${get('devanagari')},"${note}"`);
    });
    await navigator.clipboard.writeText(lines.join('\\n'));
    document.getElementById('status').textContent = 'Copied — paste it into a message.';
  });
</script>
</html>
"""
