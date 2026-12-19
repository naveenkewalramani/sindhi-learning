-- No outside reviewers (decided 2026-12-10): `verified` now means the item passed our own
-- check (spelling matched against published references, meaning and audio checked by ear).
comment on table public.letters is
  'Sindhi alphabet. One row per letter in both scripts. verified = passed our self-check.';
comment on table public.words is
  'Vocabulary in Arabic + Devanagari script with English and Hindi meanings. verified = passed our self-check.';
comment on column public.letters.verified is
  'True once spelling and sound passed our self-check (published references + listening).';
comment on column public.words.verified is
  'True once spelling and meanings passed our self-check (published references + listening).';
comment on column public.sentences.verified is
  'True once the sentence passed our self-check (published references + listening).';
