-- complete_lesson: XP, streak, progress, idempotency, access. Run with: pnpm db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email) values
  ('33333333-3333-3333-3333-333333333333', 'mira@test.local'),
  ('44444444-4444-4444-4444-444444444444', 'dev@test.local');

-- Two fixture lessons, so the test does not depend on the real course.
insert into public.units (slug, title_en, title_hi, sort_order) values ('test-unit', 'T', 'T', -1);
insert into public.lessons (unit_id, slug, title_en, title_hi, kind, sort_order)
select u.id, l.slug, l.slug, l.slug, 'vocab', l.ord
from (values ('test-lesson', 1), ('test-other', 2)) as l (slug, ord)
cross join public.units u where u.slug = 'test-unit';

create temp table t as
select
  (select id from public.lessons where slug = 'test-lesson') as lesson,
  (select id from public.lessons where slug = 'test-other') as other,
  'aaaaaaaa-0000-0000-0000-000000000001'::uuid as run1,
  'aaaaaaaa-0000-0000-0000-000000000002'::uuid as run2,
  'aaaaaaaa-0000-0000-0000-000000000003'::uuid as run3;
grant select on t to authenticated, anon;

-- Anonymous visitors -------------------------------------------------------
set local role anon;
select throws_ok(
  $$ select public.complete_lesson((select run1 from t), (select lesson from t), 100, 'UTC') $$,
  '42501', null, 'anon cannot complete lessons'
);
reset role;

-- Signed in as Mira --------------------------------------------------------
set local role authenticated;
select set_config(
  'request.jwt.claims', '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}', true
);

select is(
  public.complete_lesson((select run1 from t), (select lesson from t), 80, 'Asia/Kolkata') ->> 'xp_earned',
  '18', 'first completion earns 10 + accuracy bonus'
);
select is(
  (select xp from public.profiles), 18, 'XP is added to the profile'
);
select is((select streak_count from public.profiles), 1, 'first active day starts a streak of 1');
select is(
  (select best_score::int from public.lesson_progress where lesson_id = (select lesson from t)),
  80, 'progress is recorded'
);

select is(
  public.complete_lesson((select run1 from t), (select lesson from t), 80, 'Asia/Kolkata') ->> 'xp_earned',
  '18', 'retrying the same completion reports the original result'
);
select is((select xp from public.profiles), 18, 'a retry never awards XP twice');

select is(
  public.complete_lesson((select run2 from t), (select lesson from t), 95, 'Asia/Kolkata') ->> 'xp_earned',
  '5', 'replaying a finished lesson earns 5 XP'
);
select is(
  (select best_score::int || '/' || attempts from public.lesson_progress where lesson_id = (select lesson from t)),
  '95/2', 'replay keeps the best score and counts the attempt'
);
select is((select streak_count from public.profiles), 1, 'same day does not extend the streak');

select throws_ok(
  $$ select public.complete_lesson(gen_random_uuid(), (select lesson from t), 101, 'UTC') $$,
  '22023', null, 'score above 100 is rejected'
);
select throws_ok(
  $$ select public.complete_lesson(gen_random_uuid(), -1, 50, 'UTC') $$,
  'P0002', null, 'unknown lesson is rejected'
);
select throws_ok(
  $$ insert into public.lesson_completions (id, user_id, lesson_id, score, xp_earned, first_completion, local_date)
     values (gen_random_uuid(), '33333333-3333-3333-3333-333333333333', (select lesson from t), 100, 999, true, current_date) $$,
  '42501', null, 'learners cannot write completions directly'
);
reset role;

-- Streak across days (owner moves the clock by editing last_active_date) ----
update public.profiles set last_active_date = (now() at time zone 'UTC')::date - 1
where id = '33333333-3333-3333-3333-333333333333';
set local role authenticated;
select set_config(
  'request.jwt.claims', '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}', true
);
select is(
  public.complete_lesson((select run3 from t), (select other from t), 100, 'not/a-zone') ->> 'streak',
  '2', 'activity on the next day extends the streak (unknown zone falls back to UTC)'
);
reset role;

update public.profiles set last_active_date = (now() at time zone 'UTC')::date - 3
where id = '33333333-3333-3333-3333-333333333333';
set local role authenticated;
select set_config(
  'request.jwt.claims', '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}', true
);
select is(
  public.complete_lesson(gen_random_uuid(), (select other from t), 100, 'UTC') ->> 'streak',
  '1', 'a missed day resets the streak'
);
reset role;

-- Another learner ----------------------------------------------------------
set local role authenticated;
select set_config(
  'request.jwt.claims', '{"sub": "44444444-4444-4444-4444-444444444444", "role": "authenticated"}', true
);
select throws_ok(
  $$ select public.complete_lesson((select run1 from t), (select lesson from t), 100, 'UTC') $$,
  '23505', null, 'cannot replay another learner''s completion id'
);
select is(
  (select count(*)::int from public.lesson_completions), 0, 'learners see only their own completions'
);
reset role;

select * from finish();
rollback;
