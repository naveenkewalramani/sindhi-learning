# Content roadmap (after v1)

Status: Draft for review · Owner: PM · Date: 2026-12-06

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

The first learner is a **heritage speaker**: understands spoken Sindhi, cannot read it, parents
are fluent. That shapes every choice below.

- **Reading what you already hear beats learning new words.** Prioritise words used at home
  daily, even if a textbook would teach them later.
- **Parents are the content team.** Every unit must be reviewable and recordable by them in one
  sitting (≈30–45 minutes).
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

| #   | Unit                | Lessons (draft)                                                                          | Grammar idea                        | Why here                                             |
| --- | ------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------- | ---------------------------------------------------- |
| 4   | Pronouns & "to be"  | I/you/he/she · we/they · "am/is/are" (آهيان/آهين/آهي/آهيون/آهن) · sentences              | Subject–verb agreement              | Unlocks almost every later sentence                  |
| 5   | Home & kitchen      | rooms · objects · food staples · Sindhi dishes (sai bhaji, koki, dal pakwan) · sentences | `جو/جي/جا` ("of", by gender/number) | Words heard daily at home                            |
| 6   | Numbers & time      | 1–10 · 11–20 · days of the week · today/tomorrow/yesterday · sentences                   | Number + noun                       | Needed for routines and shopping                     |
| 7   | Daily routine       | wake/eat/go/come/sleep · verbs in present habitual · sentences                           | Present tense, gender endings       | First real verbs                                     |
| 8   | Extended family     | maternal vs paternal relatives (ماسي، چاچو، مامو…) · in-laws · sentences                 | Possessives `منهنجو/منهنجي`         | Heritage-specific; parents will have strong opinions |
| 9   | Questions           | what/where/who/when/why · polite requests · sentences                                    | Question words, `؟`                 | Turns recognition into conversation                  |
| 10  | Festivals & culture | Cheti Chand, Diwali, Thadri · greetings for each · short sayings                         | — (consolidation)                   | Motivation; good for recording with parents          |

Units 4–6 are the next release ("v1.1"). Units 7–10 follow once v1.1 shows learners keep up
with review (see Success measures).

## Release cadence

- One unit per release, ~every 2 weeks.
- Each release: author in `src/content/course.ts` → `pnpm content:check` → parents review →
  record → `pnpm content:sync` → spot-check on hosted.
- Never reorder or delete shipped lessons that learners have finished; sync refuses anyway.
  Add new units after existing ones; fix typos in place.

## Parents' workflow (per unit)

1. **Draft (us).** Words with Arabic, Devanagari, roman, English, Hindi. Flag spellings we're
   unsure of in the review sheet.
2. **Review (parents).** `pnpm content:review` builds `out/content-review.html`. They tick or
   correct each row; corrections are saved in their browser and sent back as a screenshot or
   copy. One unit at a time keeps it under an hour.
3. **Fix (us).** Apply corrections, re-run `content:check`.
4. **Record (parents).** Record clips for the unit's words and sentences. Recorded clips
   override TTS and are protected from being overwritten by sync. Until a clip exists, TTS
   fills in (once the HF token is set up).
5. **Ship (us).** `pnpm content:sync --dry-run`, then `pnpm content:sync`.

Open question: recording tool. A phone voice memo + manual upload works for one unit but won't
scale. Propose a simple "record this word" page behind an admin flag (see below).

## Needs from engineering

| Need                                                                                               | For units              | Size |
| -------------------------------------------------------------------------------------------------- | ---------------------- | ---- |
| Recording page (admin only): list items without clips, record in browser, upload to `audio` bucket | 4+ (parents' workflow) | M    |
| Grammar/tip cards: a teach step with a short note (en/hi), no exercise                             | 4, 5, 7                | S    |
| Numbers as items: digits ↔ Sindhi numerals (۱۲۳) ↔ word                                            | 6                      | S    |
| Gender/plural forms linked to one base word, so review doesn't treat them as unrelated             | 5, 7, 8                | M    |
| Heritage skips (Roadmap)                                                                           | 2, 4, 5                | M    |

The grammar card is the only blocker for unit 4; the rest can follow unit by unit.

## Success measures

- **Retention:** ≥70% of review items right first time at box 2+ (if lower, new units are too
  fast or too big).
- **Review keeps up:** median learner clears their due list on ≥4 days a week.
- **Unit completion:** ≥60% of learners who start a unit finish it within 2 weeks.
- **Parents' load:** one unit's review + recording in ≤1 hour.

## Not planned

Typing exercises, speaking/pronunciation scoring, leaderboards, stories/long reading. Revisit
after unit 10.
