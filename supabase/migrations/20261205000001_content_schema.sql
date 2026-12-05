-- Content schema: alphabet, vocabulary, sentences, and the course structure.
-- Content is read-only for learners; edited via Supabase dashboard / service role.

create type public.audio_source as enum ('tts', 'recorded');
create type public.lesson_kind as enum ('alphabet', 'vocab', 'sentences');

-- Shared trigger to maintain updated_at.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Letters
-- ---------------------------------------------------------------------------
create table public.letters (
  id            bigint generated always as identity primary key,
  arabic        text not null unique,
  devanagari    text not null,
  roman         text not null,          -- sound, e.g. 'bh'
  name          text not null,          -- letter name, e.g. 'bhe'
  sort_order    integer not null unique, -- position in the Sindhi alphabet
  audio_path    text,                   -- path inside the `audio` storage bucket
  audio_source  public.audio_source,
  verified      boolean not null default false, -- checked by a native speaker
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint letters_audio_consistent check ((audio_path is null) = (audio_source is null))
);

-- ---------------------------------------------------------------------------
-- Words
-- ---------------------------------------------------------------------------
create table public.words (
  id            bigint generated always as identity primary key,
  arabic        text not null,
  devanagari    text not null,
  roman         text not null,
  meaning_en    text not null,
  meaning_hi    text not null,
  audio_path    text,
  audio_source  public.audio_source,
  verified      boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- Same spelling can carry different meanings (homographs), so uniqueness includes meaning.
  constraint words_arabic_meaning_key unique (arabic, meaning_en),
  constraint words_audio_consistent check ((audio_path is null) = (audio_source is null))
);

-- ---------------------------------------------------------------------------
-- Sentences and their word tiles
-- ---------------------------------------------------------------------------
create table public.sentences (
  id            bigint generated always as identity primary key,
  arabic        text not null unique,
  devanagari    text not null,
  roman         text not null,
  meaning_en    text not null,
  meaning_hi    text not null,
  audio_path    text,
  audio_source  public.audio_source,
  verified      boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint sentences_audio_consistent check ((audio_path is null) = (audio_source is null))
);

-- Tiles reference words, so Arabic and Devanagari tiles always align 1:1.
create table public.sentence_tokens (
  sentence_id  bigint not null references public.sentences (id) on delete cascade,
  position     smallint not null check (position >= 0),
  word_id      bigint not null references public.words (id) on delete restrict,
  primary key (sentence_id, position)
);
create index sentence_tokens_word_id_idx on public.sentence_tokens (word_id);

-- ---------------------------------------------------------------------------
-- Course structure: units -> lessons -> lesson items
-- ---------------------------------------------------------------------------
create table public.units (
  id          bigint generated always as identity primary key,
  slug        text not null unique,
  title_en    text not null,
  title_hi    text not null,
  sort_order  integer not null unique,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.lessons (
  id          bigint generated always as identity primary key,
  unit_id     bigint not null references public.units (id) on delete cascade,
  slug        text not null unique,
  title_en    text not null,
  title_hi    text not null,
  kind        public.lesson_kind not null,
  sort_order  integer not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint lessons_unit_order_key unique (unit_id, sort_order)
);

-- One row per item taught in a lesson. Exactly one FK is set, so the database
-- guarantees every item exists (a polymorphic item_id column could not).
create table public.lesson_items (
  lesson_id    bigint not null references public.lessons (id) on delete cascade,
  sort_order   integer not null,
  letter_id    bigint references public.letters (id) on delete restrict,
  word_id      bigint references public.words (id) on delete restrict,
  sentence_id  bigint references public.sentences (id) on delete restrict,
  primary key (lesson_id, sort_order),
  constraint lesson_items_exactly_one_item check (num_nonnulls(letter_id, word_id, sentence_id) = 1)
);
create index lesson_items_letter_id_idx on public.lesson_items (letter_id) where letter_id is not null;
create index lesson_items_word_id_idx on public.lesson_items (word_id) where word_id is not null;
create index lesson_items_sentence_id_idx on public.lesson_items (sentence_id) where sentence_id is not null;

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
create trigger letters_set_updated_at before update on public.letters
  for each row execute function public.set_updated_at();
create trigger words_set_updated_at before update on public.words
  for each row execute function public.set_updated_at();
create trigger sentences_set_updated_at before update on public.sentences
  for each row execute function public.set_updated_at();
create trigger units_set_updated_at before update on public.units
  for each row execute function public.set_updated_at();
create trigger lessons_set_updated_at before update on public.lessons
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Access: signed-in learners can read content; nobody writes via the API.
-- Explicit grants rather than relying on platform default privileges.
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'letters', 'words', 'sentences', 'sentence_tokens', 'units', 'lessons', 'lesson_items'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format(
      'create policy "Signed-in users can read %1$s" on public.%1$I for select to authenticated using (true)',
      t
    );
  end loop;
end;
$$;
