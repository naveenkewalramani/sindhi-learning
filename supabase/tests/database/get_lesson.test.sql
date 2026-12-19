-- get_lesson RPC. Self-contained: builds a small fixture course inside the transaction,
-- so editing the real course never breaks these tests. Run with: pnpm db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

-- Fixture units sort before the real course (negative sort_order), so get_lesson's
-- "lessons reached so far" distractor pool contains only fixture rows.
insert into public.units (slug, title_en, title_hi, sort_order) values
  ('test-unit-a', 'Test A', 'टेस्ट A', -2),
  ('test-unit-b', 'Test B', 'टेस्ट B', -1);

insert into public.lessons (unit_id, slug, title_en, title_hi, kind, sort_order)
select u.id, l.slug, l.slug, l.slug, l.kind::public.lesson_kind, l.ord
from (values
  ('test-unit-a', 'test-alphabet', 'alphabet', 1),
  ('test-unit-b', 'test-greetings', 'vocab', 1),
  ('test-unit-b', 'test-family', 'vocab', 2),
  ('test-unit-b', 'test-sentences', 'sentences', 3)
) as l (unit, slug, kind, ord)
join public.units u on u.slug = l.unit;

-- Letters are unique by spelling, so the alphabet lesson reuses six existing letters.
insert into public.lesson_items (lesson_id, sort_order, letter_id)
select (select id from public.lessons where slug = 'test-alphabet'), row_number() over (order by sort_order), id
from (select id, sort_order from public.letters order by sort_order limit 6) first_six;

insert into public.words (key, arabic, devanagari, roman, meaning_en, meaning_hi)
select 'test-' || n, 'ٽيسٽ' || n, 'टेस्ट' || n, 'test' || n, 'test word ' || n, 'परीक्षा ' || n
from generate_series(1, 10) as n;

insert into public.lesson_items (lesson_id, sort_order, word_id)
select le.id, v.ord, w.id
from (values
  ('test-greetings', 1, 'test-1'), ('test-greetings', 2, 'test-2'),
  ('test-greetings', 3, 'test-3'), ('test-greetings', 4, 'test-4'),
  ('test-family', 1, 'test-5'), ('test-family', 2, 'test-6'), ('test-family', 3, 'test-7'),
  ('test-sentences', 1, 'test-8'), ('test-sentences', 2, 'test-9'), ('test-sentences', 3, 'test-10')
) as v (lesson, ord, word)
join public.lessons le on le.slug = v.lesson
join public.words w on w.key = v.word;

insert into public.sentences (key, arabic, devanagari, roman, meaning_en, meaning_hi)
values ('test-sentence', 'ٽيسٽ8 ٽيسٽ9 ٽيسٽ10', 'टेस्ट8 टेस्ट9 टेस्ट10', 'test8 test9 test10', 'test', 'परीक्षा');
insert into public.sentence_tokens (sentence_id, position, word_id)
select s.id, v.pos, w.id
from (values (0, 'test-8'), (1, 'test-9'), (2, 'test-10')) as v (pos, word)
cross join public.sentences s
join public.words w on w.key = v.word
where s.key = 'test-sentence';
insert into public.lesson_items (lesson_id, sort_order, sentence_id)
select (select id from public.lessons where slug = 'test-sentences'), 4, id
from public.sentences where key = 'test-sentence';

update public.lessons
set tip = '{"en": [{"text": "Verbs go last: "}, {"sindhi": {"arabic": "آهي", "devanagari": "आहे", "roman": "aahe"}}], "hi": [{"text": "क्रिया आख़िर में"}]}'
where slug = 'test-family';

set local role anon;
select throws_ok(
  $$ select public.get_lesson((select id from public.lessons limit 1)) $$,
  '42501', null, 'anon cannot call get_lesson'
);
reset role;

-- Look up ids as the owner (anon/authenticated have no access to the temp table).
create temp table ids as
select
  (select id from public.lessons where slug = 'test-alphabet') as alphabet,
  (select id from public.lessons where slug = 'test-family') as family,
  (select id from public.lessons where slug = 'test-sentences') as sentences;
grant select on ids to authenticated;

set local role authenticated;

select is(public.get_lesson(-1), null, 'unknown lesson returns null');

select is(
  jsonb_array_length(public.get_lesson((select alphabet from ids)) -> 'items'),
  6, 'alphabet lesson returns its six letters as items'
);
select is(
  jsonb_array_length(public.get_lesson((select alphabet from ids)) -> 'words'),
  0, 'alphabet lesson pulls in no words (none taught yet)'
);
select is(
  public.get_lesson((select family from ids)) -> 'lesson' ->> 'kind',
  'vocab', 'lesson metadata is included'
);
select is(
  jsonb_array_length(public.get_lesson((select family from ids)) -> 'words'),
  7, 'family lesson distractor pool includes the earlier greetings words'
);
select is(
  public.get_lesson((select sentences from ids)) -> 'items' -> 3 ->> 'kind',
  'sentence', 'items come back in teaching order (sentence last)'
);
select is(
  jsonb_array_length(public.get_lesson((select sentences from ids)) -> 'sentences' -> 0 -> 'token_word_ids'),
  3, 'sentence carries its tile word ids'
);
select ok(
  coalesce((
    select bool_and(
      (public.get_lesson((select sentences from ids)) -> 'words') @> jsonb_build_array(jsonb_build_object('id', t.id))
    )
    from jsonb_array_elements(
      public.get_lesson((select sentences from ids)) -> 'sentences' -> 0 -> 'token_word_ids'
    ) as t (id)
  ), false),
  'every tile word is present in the words lookup'
);
select is(
  public.get_lesson((select family from ids)) -> 'lesson' -> 'tip' -> 'en' -> 1 -> 'sindhi' ->> 'roman',
  'aahe', 'a lesson''s grammar tip is returned with its Sindhi examples'
);
select is(
  public.get_lesson((select alphabet from ids)) -> 'lesson' -> 'tip',
  'null'::jsonb, 'lessons without a tip return tip: null'
);
reset role;

select throws_ok(
  $$ update public.lessons set tip = '{"en": [], "hi": [{"text": "x"}]}' where slug = 'test-alphabet' $$,
  '23514', null, 'a tip needs text in both languages'
);

select * from finish();
rollback;
