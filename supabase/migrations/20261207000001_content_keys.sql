-- Phase 7: content is authored in src/content/course.ts and synced by scripts/content.ts.
--
-- 1. Stable keys. Letters, words and sentences get a human-readable `key` (units and
--    lessons already have `slug`). The sync matches rows by key, so fixing a spelling
--    updates the row in place: same id, same learner progress and audio row.
--    Existing rows get placeholder keys; the first sync adopts them by spelling.
-- 2. Deferrable uniqueness. Reordering lessons or swapping two spellings passes
--    through a state where two rows briefly share a value. Checking these
--    constraints at commit lets the sync apply such a change in one transaction.

do $$
declare
  t text;
begin
  foreach t in array array['letters', 'words', 'sentences'] loop
    execute format('alter table public.%I add column key text', t);
    execute format('update public.%1$I set key = %2$L || id', t, 'legacy-' || t || '-');
    execute format('alter table public.%I alter column key set not null', t);
    execute format('alter table public.%1$I add constraint %1$s_key_key unique (key)', t);
    execute format(
      'alter table public.%1$I add constraint %1$s_key_format check (key ~ %2$L)',
      t, '^[a-z0-9]+(-[a-z0-9]+)*$'
    );
    execute format('comment on column public.%I.key is %L', t,
      'Stable id from src/content/course.ts; survives spelling fixes.');
  end loop;
end;
$$;

alter table public.letters
  drop constraint letters_arabic_key,
  add constraint letters_arabic_key unique (arabic) deferrable initially immediate,
  drop constraint letters_sort_order_key,
  add constraint letters_sort_order_key unique (sort_order) deferrable initially immediate;

alter table public.words
  drop constraint words_arabic_meaning_key,
  add constraint words_arabic_meaning_key unique (arabic, meaning_en) deferrable initially immediate;

alter table public.sentences
  drop constraint sentences_arabic_key,
  add constraint sentences_arabic_key unique (arabic) deferrable initially immediate;

alter table public.units
  drop constraint units_sort_order_key,
  add constraint units_sort_order_key unique (sort_order) deferrable initially immediate;

alter table public.lessons
  drop constraint lessons_unit_order_key,
  add constraint lessons_unit_order_key unique (unit_id, sort_order) deferrable initially immediate;
