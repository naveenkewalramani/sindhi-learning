-- Human-readable descriptions, shown in the Supabase table editor for content reviewers.

comment on table public.letters is
  'Sindhi alphabet. One row per letter in both scripts. Set verified = true after a native speaker checks it.';
comment on table public.words is
  'Vocabulary in Arabic + Devanagari script with English and Hindi meanings. verified = checked by a native speaker.';
comment on table public.sentences is
  'Example sentences. Their word tiles live in sentence_tokens.';
comment on table public.sentence_tokens is
  'Word tiles for a sentence, in reading order (position 0 = first word).';
comment on table public.units is 'Course units, shown top to bottom on the home path by sort_order.';
comment on table public.lessons is 'Lessons inside a unit. kind = alphabet | vocab | sentences.';
comment on table public.lesson_items is
  'What a lesson teaches, in order. Exactly one of letter_id / word_id / sentence_id is set.';
comment on table public.profiles is
  'One row per learner (created at sign-up). Learners can change preferences, never xp/streak.';
comment on table public.lesson_progress is
  'Completed lessons per learner. Written only by server-side functions.';

comment on column public.letters.verified is 'True once a native speaker has checked spelling and sound.';
comment on column public.words.verified is 'True once a native speaker has checked spelling and meanings.';
comment on column public.sentences.verified is 'True once a native speaker has checked the sentence.';
comment on column public.letters.audio_path is 'Path inside the audio storage bucket, e.g. letters/bhe.mp3.';
comment on column public.words.audio_path is 'Path inside the audio storage bucket, e.g. words/salam.mp3.';
comment on column public.sentences.audio_path is 'Path inside the audio storage bucket.';
