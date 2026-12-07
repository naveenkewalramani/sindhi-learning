-- Spaced review: enrolment, summary, get_review, complete_review. Self-contained fixtures.
-- Run with: pnpm db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, email) values
  ('55555555-5555-5555-5555-555555555555', 'rev@test.local'),
  ('66666666-6666-6666-6666-666666666666', 'other@test.local');

-- A fixture lesson with three words, sorted before the real course.
insert into public.units (slug, title_en, title_hi, sort_order) values ('test-unit', 'T', 'T', -1);
insert into public.lessons (unit_id, slug, title_en, title_hi, kind, sort_order)
select id, 'test-lesson', 'T', 'T', 'vocab', 1 from public.units where slug = 'test-unit';
insert into public.words (key, arabic, devanagari, roman, meaning_en, meaning_hi)
select 'test-' || n, 'ٽيسٽ' || n, 'टेस्ट' || n, 'test' || n, 'test word ' || n, 'परीक्षा ' || n
from generate_series(1, 3) as n;
insert into public.lesson_items (lesson_id, sort_order, word_id)
select (select id from public.lessons where slug = 'test-lesson'), row_number() over (order by key), id
from public.words where key like 'test-%';

create temp table t as
select
  (select id from public.lessons where slug = 'test-lesson') as lesson,
  (select id from public.words where key = 'test-1') as w1,
  (select id from public.words where key = 'test-2') as w2,
  (select id from public.words where key = 'test-3') as w3,
  (now() at time zone 'UTC')::date as today;
grant select on t to authenticated, anon;

-- Anonymous visitors ---------------------------------------------------------
set local role anon;
select throws_ok($$ select public.review_summary('UTC') $$, '42501', null, 'anon cannot read a summary');
select throws_ok(
  $$ select public.complete_review(gen_random_uuid(), '[{"kind":"word","id":1,"correct":true}]', 'UTC') $$,
  '42501', null, 'anon cannot complete reviews'
);
reset role;

-- Signed in ------------------------------------------------------------------
set local role authenticated;
select set_config(
  'request.jwt.claims', '{"sub": "55555555-5555-5555-5555-555555555555", "role": "authenticated"}', true
);

select is(public.review_summary('UTC') ->> 'learned', '0', 'nothing learned before any lesson');
select is(
  jsonb_array_length(public.get_review('UTC') -> 'items'), 0, 'no review items before any lesson'
);

select lives_ok(
  $$ select public.complete_lesson(gen_random_uuid(), (select lesson from t), 100, 'UTC') $$,
  'finishing a lesson succeeds'
);
select is(public.review_summary('UTC') ->> 'learned', '3', 'its three words are now scheduled');
select is(public.review_summary('UTC') ->> 'due', '0', 'but not due until tomorrow');
select is(
  public.review_summary('UTC') ->> 'next_due_on', ((select today from t) + 1)::text,
  'next review is tomorrow'
);
select is(
  (select count(*)::int from public.review_items where box = 1), 3, 'new items start in box 1'
);
reset role;

-- Move the clock: make everything due today (as the owner).
update public.review_items set due_on = (select today from t)
where user_id = '55555555-5555-5555-5555-555555555555';

set local role authenticated;
select set_config(
  'request.jwt.claims', '{"sub": "55555555-5555-5555-5555-555555555555", "role": "authenticated"}', true
);
select is(public.review_summary('UTC') ->> 'due', '3', 'items are due once their day comes');
select is(jsonb_array_length(public.get_review('UTC') -> 'items'), 3, 'get_review returns the due items');
select is(jsonb_array_length(public.get_review('UTC', 2) -> 'items'), 2, 'get_review respects the limit');
select ok(
  jsonb_array_length(public.get_review('UTC') -> 'words') >= 3,
  'the payload includes the words to show and as distractors'
);

select is(
  public.complete_review(
    'bbbbbbbb-0000-0000-0000-000000000001',
    jsonb_build_array(
      jsonb_build_object('kind', 'word', 'id', (select w1 from t), 'correct', true),
      jsonb_build_object('kind', 'word', 'id', (select w2 from t), 'correct', true),
      jsonb_build_object('kind', 'word', 'id', (select w3 from t), 'correct', false)
    ),
    'UTC'
  ) ->> 'xp_earned',
  '2', 'one XP per item right first time'
);
select is(
  (select box || ' ' || (due_on - (select today from t)) from public.review_items
   where word_id = (select w1 from t)),
  '2 3', 'a right answer moves the item to box 2, due in 3 days'
);
select is(
  (select box || ' ' || (due_on - (select today from t)) || ' ' || lapses from public.review_items
   where word_id = (select w3 from t)),
  '1 1 1', 'a wrong answer keeps box 1, due tomorrow, and counts a lapse'
);
select is(
  public.complete_review(
    'bbbbbbbb-0000-0000-0000-000000000001',
    jsonb_build_array(jsonb_build_object('kind', 'word', 'id', (select w1 from t), 'correct', true)),
    'UTC'
  ) ->> 'reviewed',
  '3', 'retrying the same review reports the original result'
);
select is(
  (select box from public.review_items where word_id = (select w1 from t)), 2::smallint,
  'a retry never moves an item twice'
);
select is(public.review_summary('UTC') ->> 'due', '0', 'nothing is due after reviewing');

select throws_ok(
  $$ select public.complete_review(gen_random_uuid(), '[{"kind":"verb","id":1,"correct":true}]', 'UTC') $$,
  '22023', null, 'unknown item kinds are rejected'
);
select throws_ok(
  $$ select public.complete_review(gen_random_uuid(), '[{"kind":"word","id":-1,"correct":true}]', 'UTC') $$,
  'P0002', null, 'items without a schedule are rejected'
);
reset role;

-- Another learner ------------------------------------------------------------
set local role authenticated;
select set_config(
  'request.jwt.claims', '{"sub": "66666666-6666-6666-6666-666666666666", "role": "authenticated"}', true
);
select is(
  (select count(*)::int from public.review_items), 0, 'learners see only their own schedule'
);
reset role;

select * from finish();
rollback;
