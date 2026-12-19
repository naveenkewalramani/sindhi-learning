-- Content sync: makes hosted content match src/content/course.ts.
-- Run through `pnpm content:sync`, which validates the course first and passes it as JSON:
--   psql -X -v ON_ERROR_STOP=1 -v content=<json> -v dry_run=<true|false> -f supabase/content/sync.sql
--
-- Rows are matched by key (letters, words, sentences) or slug (units, lessons).
-- Lesson items and sentence tiles are rebuilt from the file on every run.
-- Rows missing from the file are deleted, except two cases that abort the whole run:
--   * a lesson learners have progress on (deleting it would erase that progress)
--   * an item with a recorded clip (the recording would become unreachable)
-- If an item's text changes, its TTS clip is cleared so `sindhi-tts generate` remakes it.
-- Recorded clips are kept and listed for re-checking.
-- The audio columns are otherwise owned by tools/tts and never written here.

\set QUIET on
begin;
set constraints all deferred;

create temp table doc on commit drop as select :'content'::jsonb as j;

create temp table in_letters on commit drop as
select * from jsonb_to_recordset((select j -> 'letters' from doc)) as x (
  key text, arabic text, devanagari text, roman text, name text, sort_order integer, verified boolean
);
create temp table in_words on commit drop as
select * from jsonb_to_recordset((select j -> 'words' from doc)) as x (
  key text, arabic text, devanagari text, roman text, meaning_en text, meaning_hi text, verified boolean
);
create temp table in_sentences on commit drop as
select * from jsonb_to_recordset((select j -> 'sentences' from doc)) as x (
  key text, arabic text, devanagari text, roman text, meaning_en text, meaning_hi text, verified boolean
);
create temp table in_tokens on commit drop as
select * from jsonb_to_recordset((select j -> 'tokens' from doc)) as x (
  sentence_key text, position smallint, word_key text
);
create temp table in_units on commit drop as
select * from jsonb_to_recordset((select j -> 'units' from doc)) as x (
  slug text, title_en text, title_hi text, sort_order integer
);
create temp table in_lessons on commit drop as
select * from jsonb_to_recordset((select j -> 'lessons' from doc)) as x (
  slug text, unit_slug text, title_en text, title_hi text, kind text, sort_order integer, tip jsonb
);
create temp table in_items on commit drop as
select * from jsonb_to_recordset((select j -> 'items' from doc)) as x (
  lesson_slug text, sort_order integer, letter_key text, word_key text, sentence_key text
);

create temp table changes (kind text, key text, action text) on commit drop;

-- ---------------------------------------------------------------------------
-- 1. Adopt rows created before keys existed (or whose key was renamed) by spelling.
-- ---------------------------------------------------------------------------
update public.letters t set key = x.key
from in_letters x
where t.arabic = x.arabic and t.key <> x.key
  and not exists (select 1 from in_letters y where y.key = t.key)
  and not exists (select 1 from public.letters z where z.key = x.key);

update public.words t set key = x.key
from in_words x
where t.arabic = x.arabic and t.meaning_en = x.meaning_en and t.key <> x.key
  and not exists (select 1 from in_words y where y.key = t.key)
  and not exists (select 1 from public.words z where z.key = x.key);

update public.sentences t set key = x.key
from in_sentences x
where t.arabic = x.arabic and t.key <> x.key
  and not exists (select 1 from in_sentences y where y.key = t.key)
  and not exists (select 1 from public.sentences z where z.key = x.key);

-- ---------------------------------------------------------------------------
-- 2. Refuse to lose learner progress or recordings.
-- ---------------------------------------------------------------------------
do $$
declare
  v_lost text;
begin
  select string_agg(l.slug, ', ' order by l.slug) into v_lost
  from public.lessons l
  where l.slug not in (select slug from in_lessons)
    and (exists (select 1 from public.lesson_progress p where p.lesson_id = l.id)
      or exists (select 1 from public.lesson_completions c where c.lesson_id = l.id));
  if v_lost is not null then
    raise exception 'Refusing to delete lessons learners have progress on: %', v_lost
      using hint = 'Keep these slugs in src/content/course.ts (rename the title, not the slug).';
  end if;

  select string_agg(k, ', ' order by k) into v_lost from (
    select 'letter:' || key as k from public.letters
    where audio_source = 'recorded' and key not in (select key from in_letters)
    union all
    select 'word:' || key from public.words
    where audio_source = 'recorded' and key not in (select key from in_words)
    union all
    select 'sentence:' || key from public.sentences
    where audio_source = 'recorded' and key not in (select key from in_sentences)
  ) gone;
  if v_lost is not null then
    raise exception 'Refusing to delete items that have a recorded clip: %', v_lost
      using hint = 'Keep the key in src/content/course.ts. A spelling fix keeps the same key.';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Text changed: drop TTS clips (to regenerate), flag recorded ones (to re-check).
-- ---------------------------------------------------------------------------
insert into changes
select 'letter', t.key,
  case t.audio_source when 'tts' then 'tts clip cleared' else 'recorded clip: re-check' end
from public.letters t join in_letters x using (key)
where t.audio_source is not null
  and (t.arabic, t.devanagari, t.roman) is distinct from (x.arabic, x.devanagari, x.roman)
union all
select 'word', t.key,
  case t.audio_source when 'tts' then 'tts clip cleared' else 'recorded clip: re-check' end
from public.words t join in_words x using (key)
where t.audio_source is not null
  and (t.arabic, t.devanagari, t.roman) is distinct from (x.arabic, x.devanagari, x.roman)
union all
select 'sentence', t.key,
  case t.audio_source when 'tts' then 'tts clip cleared' else 'recorded clip: re-check' end
from public.sentences t join in_sentences x using (key)
where t.audio_source is not null
  and (t.arabic, t.devanagari, t.roman) is distinct from (x.arabic, x.devanagari, x.roman);

update public.letters t set audio_path = null, audio_source = null
from changes c where c.kind = 'letter' and c.key = t.key and c.action = 'tts clip cleared';
update public.words t set audio_path = null, audio_source = null
from changes c where c.kind = 'word' and c.key = t.key and c.action = 'tts clip cleared';
update public.sentences t set audio_path = null, audio_source = null
from changes c where c.kind = 'sentence' and c.key = t.key and c.action = 'tts clip cleared';

-- ---------------------------------------------------------------------------
-- 4. Upsert content. `where ... is distinct from` skips no-op updates, so
--    updated_at only moves when a row really changed.
-- ---------------------------------------------------------------------------
with r as (
  insert into public.letters as t (key, arabic, devanagari, roman, name, sort_order, verified)
  select key, arabic, devanagari, roman, name, sort_order, verified from in_letters
  on conflict (key) do update set
    arabic = excluded.arabic, devanagari = excluded.devanagari, roman = excluded.roman,
    name = excluded.name, sort_order = excluded.sort_order, verified = excluded.verified
  where (t.arabic, t.devanagari, t.roman, t.name, t.sort_order, t.verified)
    is distinct from (excluded.arabic, excluded.devanagari, excluded.roman, excluded.name,
                      excluded.sort_order, excluded.verified)
  returning t.key, xmax = 0 as inserted
)
insert into changes select 'letter', key, case when inserted then 'added' else 'updated' end from r;

with r as (
  insert into public.words as t (key, arabic, devanagari, roman, meaning_en, meaning_hi, verified)
  select key, arabic, devanagari, roman, meaning_en, meaning_hi, verified from in_words
  on conflict (key) do update set
    arabic = excluded.arabic, devanagari = excluded.devanagari, roman = excluded.roman,
    meaning_en = excluded.meaning_en, meaning_hi = excluded.meaning_hi, verified = excluded.verified
  where (t.arabic, t.devanagari, t.roman, t.meaning_en, t.meaning_hi, t.verified)
    is distinct from (excluded.arabic, excluded.devanagari, excluded.roman, excluded.meaning_en,
                      excluded.meaning_hi, excluded.verified)
  returning t.key, xmax = 0 as inserted
)
insert into changes select 'word', key, case when inserted then 'added' else 'updated' end from r;

with r as (
  insert into public.sentences as t (key, arabic, devanagari, roman, meaning_en, meaning_hi, verified)
  select key, arabic, devanagari, roman, meaning_en, meaning_hi, verified from in_sentences
  on conflict (key) do update set
    arabic = excluded.arabic, devanagari = excluded.devanagari, roman = excluded.roman,
    meaning_en = excluded.meaning_en, meaning_hi = excluded.meaning_hi, verified = excluded.verified
  where (t.arabic, t.devanagari, t.roman, t.meaning_en, t.meaning_hi, t.verified)
    is distinct from (excluded.arabic, excluded.devanagari, excluded.roman, excluded.meaning_en,
                      excluded.meaning_hi, excluded.verified)
  returning t.key, xmax = 0 as inserted
)
insert into changes select 'sentence', key, case when inserted then 'added' else 'updated' end from r;

with r as (
  insert into public.units as t (slug, title_en, title_hi, sort_order)
  select slug, title_en, title_hi, sort_order from in_units
  on conflict (slug) do update set
    title_en = excluded.title_en, title_hi = excluded.title_hi, sort_order = excluded.sort_order
  where (t.title_en, t.title_hi, t.sort_order)
    is distinct from (excluded.title_en, excluded.title_hi, excluded.sort_order)
  returning t.slug, xmax = 0 as inserted
)
insert into changes select 'unit', slug, case when inserted then 'added' else 'updated' end from r;

with r as (
  insert into public.lessons as t (unit_id, slug, title_en, title_hi, kind, sort_order, tip)
  select u.id, x.slug, x.title_en, x.title_hi, x.kind::public.lesson_kind, x.sort_order, x.tip
  from in_lessons x join public.units u on u.slug = x.unit_slug
  on conflict (slug) do update set
    unit_id = excluded.unit_id, title_en = excluded.title_en, title_hi = excluded.title_hi,
    kind = excluded.kind, sort_order = excluded.sort_order, tip = excluded.tip
  where (t.unit_id, t.title_en, t.title_hi, t.kind, t.sort_order, t.tip)
    is distinct from (excluded.unit_id, excluded.title_en, excluded.title_hi, excluded.kind,
                      excluded.sort_order, excluded.tip)
  returning t.slug, xmax = 0 as inserted
)
insert into changes select 'lesson', slug, case when inserted then 'added' else 'updated' end from r;

-- ---------------------------------------------------------------------------
-- 5. Rebuild tiles and lesson items from the file (nothing references these rows).
-- ---------------------------------------------------------------------------
delete from public.sentence_tokens where true;
insert into public.sentence_tokens (sentence_id, position, word_id)
select s.id, x.position, w.id
from in_tokens x
join public.sentences s on s.key = x.sentence_key
join public.words w on w.key = x.word_key;

delete from public.lesson_items where true;
insert into public.lesson_items (lesson_id, sort_order, letter_id, word_id, sentence_id)
select l.id, x.sort_order, le.id, w.id, s.id
from in_items x
join public.lessons l on l.slug = x.lesson_slug
left join public.letters le on le.key = x.letter_key
left join public.words w on w.key = x.word_key
left join public.sentences s on s.key = x.sentence_key;

-- ---------------------------------------------------------------------------
-- 6. Delete what the file no longer has (step 2 already ruled out data loss).
-- ---------------------------------------------------------------------------
with d as (
  delete from public.lessons where slug not in (select slug from in_lessons) returning slug
)
insert into changes select 'lesson', slug, 'deleted' from d;

with d as (
  delete from public.units where slug not in (select slug from in_units) returning slug
)
insert into changes select 'unit', slug, 'deleted' from d;

with d as (
  delete from public.sentences where key not in (select key from in_sentences)
  returning key, audio_path
)
insert into changes
select 'sentence', key, 'deleted' || coalesce(' (orphan clip ' || audio_path || ')', '') from d;

with d as (
  delete from public.words where key not in (select key from in_words)
  returning key, audio_path
)
insert into changes
select 'word', key, 'deleted' || coalesce(' (orphan clip ' || audio_path || ')', '') from d;

with d as (
  delete from public.letters where key not in (select key from in_letters)
  returning key, audio_path
)
insert into changes
select 'letter', key, 'deleted' || coalesce(' (orphan clip ' || audio_path || ')', '') from d;

-- Check the deferred constraints now, so a clash is reported against this statement.
set constraints all immediate;

\set QUIET off
\pset footer off
select kind, action, count(*) as n, string_agg(key, ', ' order by key) as keys
from changes group by kind, action order by kind, action;

select
  (select count(*) from public.letters) as letters,
  (select count(*) from public.words) as words,
  (select count(*) from public.sentences) as sentences,
  (select count(*) from public.lessons) as lessons,
  (select count(*) filter (where verified) from public.letters)
    + (select count(*) filter (where verified) from public.words)
    + (select count(*) filter (where verified) from public.sentences) as verified_items;

\if :dry_run
  rollback;
  \echo '↷ Dry run: rolled back, nothing changed.'
\else
  commit;
  \echo '✔ Content synced.'
\endif
