# Content roadmap (after v1)

Status: Units 4–6 approved and drafted (phase 10, 2026-12-10) · Owner: PM · Date: 2026-12-06

## Where v1 ends

| Unit                 | Lessons                                               | Items       |
| -------------------- | ----------------------------------------------------- | ----------- |
| 1 Alphabet           | 9 (`letters-a-th` … `letters-nn-y`)                   | 53 letters  |
| 2 Greetings & family | 3 (`greetings`, `family`, `grandparents`)             | 31 words    |
| 3 Simple sentences   | 3 (`how-are-you`, `this-is-my-family`, `who-is-this`) | 8 sentences |

A learner who finishes v1 can read the script slowly, recognise ~30 household words and
assemble a handful of `X آهي` ("X is") sentences. Spaced review (phase 8) now keeps all of it
alive, so new units can move faster without the learner forgetting the alphabet.

## Who we are writing for

The first learner is a **heritage speaker**: understands spoken Sindhi, cannot read it. That
shapes every choice below.

- **Reading what you already hear beats learning new words.** Prioritise words used at home
  daily, even if a textbook would teach them later.
- **We are the whole content team.** No outside reviewers or voice actors (decided
  2026-12-10). Every unit must be draftable, checkable and voiced by us alone, which is why
  spellings are checked against published references and all audio is TTS.
- **Hindi and English support.** Meanings in both; Devanagari Sindhi stays available for
  learners who read Hindi.

## Principles

1. **Small units.** 3–5 lessons per unit, 6–8 new items per lesson. A lesson is ~5 minutes.
2. **Words before sentences.** A sentence lesson uses only words taught earlier (validation
   already enforces this). Each unit ends with a sentence lesson that reuses the unit's words.
3. **Interleave reading and meaning.** Alternate vocab and sentence lessons; no two sentence
   lessons back to back.
4. **One grammar idea per unit**, carried by examples, not explanations (we have no grammar
   cards yet; see "Needs from engineering").
5. **Review budget.** At 6–8 new items a lesson and a 15-item review cap, one lesson a day keeps
   the daily review under ~10 minutes. Don't add lessons faster than ~7 per week to the live
   course, or the due pile outgrows the cap.

## Proposed units

Order is by usefulness to a heritage learner, then by grammar dependency.

| #   | Unit                | Lessons (draft)                                                                          | Grammar idea                        | Why here                                                 |
| --- | ------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------- | -------------------------------------------------------- |
| 4   | Pronouns & "to be"  | I/you/he/she · we/they · "am/is/are" (آهيان/آهين/آهي/آهيون/آهن) · sentences              | Subject–verb agreement              | Unlocks almost every later sentence                      |
| 5   | Home & kitchen      | rooms · objects · food staples · Sindhi dishes (sai bhaji, koki, dal pakwan) · sentences | `جو/جي/جا` ("of", by gender/number) | Words heard daily at home                                |
| 6   | Numbers & time      | 1–10 · 11–20 · days of the week · today/tomorrow/yesterday · sentences                   | Number + noun                       | Needed for routines and shopping                         |
| 7   | Daily routine       | wake/eat/go/come/sleep · verbs in present habitual · sentences                           | Present tense, gender endings       | First real verbs                                         |
| 8   | Extended family     | maternal vs paternal relatives (ماسي، چاچو، مامو…) · in-laws · sentences                 | Possessives `منهنجو/منهنجي`         | Heritage-specific; kinship terms are heard at home daily |
| 9   | Questions           | what/where/who/when/why · polite requests · sentences                                    | Question words, `؟`                 | Turns recognition into conversation                      |
| 10  | Festivals & culture | Cheti Chand, Diwali, Thadri · greetings for each · short sayings                         | — (consolidation)                   | Motivation; cultural words heard at home                 |

Units 4–6 are the next release ("v1.1"). Units 7–10 follow once v1.1 shows learners keep up
with review (see Success measures).

v1.1 draft (phase 10) trims the table above to fit 3–8 items per lesson: unit 4 has we/polite
"you", names and "what", plus five sentences ("they" waits for unit 7 with plurals); unit 5
has home, food, Sindhi kitchen and a `جو/جي` sentence lesson (`جا` waits for plurals); unit 6
has 1–10, the days and today/tomorrow/yesterday (11–20 waits for numeral items). All items
are unverified; open spellings carry a `note`.

## Release cadence

- One unit per release, ~every 2 weeks.
- Each release: author in `src/content/course.ts` → `pnpm content:check` → self-review →
  generate TTS → listen-check → `pnpm content:sync` → spot-check on hosted.
- Never reorder or delete shipped lessons that learners have finished; sync refuses anyway.
  Add new units after existing ones; fix typos in place.

## Our workflow (per unit)

1. **Draft.** Arabic, Devanagari, roman, English, Hindi for each item. Put any doubt in the
   item's `note`.
2. **Check spellings against references.** Every Arabic and Devanagari spelling must match at
   least two published sources (a Sindhi dictionary, a textbook, or a well-edited site such as
   Sindhi Wikipedia). Record the sources in the item's `note` when they disagree.
3. **Self-review.** `pnpm content:review` builds `out/content-review.html`; go through it with
   fresh eyes the next day and tick or correct each card. The learner understands spoken
   Sindhi, so meanings and phrasing are checked by ear.
4. **Voice.** `sindhi-tts generate` for the unit's items, then listen to each clip. A clip that
   sounds wrong is regenerated from the other script or left without audio (exercises still
   work; listen-and-pick is skipped for that item). Our own recordings are optional, never
   required.
5. **Mark and ship.** Set `verified: true` on items that passed steps 2–4, then
   `pnpm content:sync --dry-run` and `pnpm content:sync`.

## Needs from engineering

| Need                                                                                   | For units | Size |
| -------------------------------------------------------------------------------------- | --------- | ---- |
| ~~Grammar/tip cards~~ — done in phase 10 (`LessonSpec.tip`, first step of the lesson)  | 4, 5, 7   | S    |
| Numbers as items: digits ↔ Sindhi numerals (۱۲۳) ↔ word                                | 6         | S    |
| Gender/plural forms linked to one base word, so review doesn't treat them as unrelated | 5, 7, 8   | M    |
| Heritage skips (Roadmap)                                                               | 2, 4, 5   | M    |

Grammar cards shipped in phase 10, so nothing blocks units 4–6; the rest can follow unit by unit.

## Success measures

- **Retention:** ≥70% of review items right first time at box 2+ (if lower, new units are too
  fast or too big).
- **Review keeps up:** median learner clears their due list on ≥4 days a week.
- **Unit completion:** ≥60% of learners who start a unit finish it within 2 weeks.
- **Authoring load:** one unit drafted, checked and voiced by us in ≤1 day.

## Not planned

Typing exercises, speaking/pronunciation scoring, leaderboards, stories/long reading. Revisit
after unit 10.
