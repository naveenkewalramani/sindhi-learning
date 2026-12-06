-- Access-control and integrity tests. Run with: pnpm db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

-- ---------------------------------------------------------------------------
-- Structure
-- ---------------------------------------------------------------------------
select ok(
  (select bool_and(rowsecurity) from pg_tables where schemaname = 'public'),
  'RLS is enabled on every public table'
);

-- ---------------------------------------------------------------------------
-- Signup trigger
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'asha@test.local', '{"full_name": "Asha"}'),
  ('22222222-2222-2222-2222-222222222222', 'ravi@test.local', '{}');

select is(
  (select display_name from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'Asha',
  'signup creates a profile carrying the display name'
);
select is(
  (select count(*)::int from public.profiles where id in (
    '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222'
  )),
  2,
  'every new user gets exactly one profile'
);

-- ---------------------------------------------------------------------------
-- Anonymous visitors
-- ---------------------------------------------------------------------------
set local role anon;

select throws_ok('select * from public.letters', '42501', null, 'anon cannot read content');
select throws_ok('select * from public.profiles', '42501', null, 'anon cannot read profiles');

reset role;

-- ---------------------------------------------------------------------------
-- Signed-in learner (Asha)
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}',
  true
);

select ok((select count(*) from public.letters) > 0, 'learner can read content');

select throws_ok(
  $$insert into public.words (arabic, devanagari, roman, meaning_en, meaning_hi)
    values ('x', 'x', 'x', 'x', 'x')$$,
  '42501', null, 'learner cannot add content'
);
select throws_ok('delete from public.letters', '42501', null, 'learner cannot delete content');

select is((select count(*)::int from public.profiles), 1, 'learner sees only their own profile');

select lives_ok(
  $$update public.profiles set script_pref = 'devanagari', show_roman = false
    where id = '11111111-1111-1111-1111-111111111111'$$,
  'learner can change their own preferences'
);

select throws_ok('update public.profiles set xp = 99999', '42501', null, 'learner cannot set their XP');
select throws_ok(
  'update public.profiles set streak_count = 365', '42501', null, 'learner cannot set their streak'
);

with hijack as (
  update public.profiles set display_name = 'hacked'
  where id = '22222222-2222-2222-2222-222222222222'
  returning 1
)
select is((select count(*)::int from hijack), 0, 'learner cannot edit another profile');

select throws_ok(
  $$insert into public.lesson_progress (user_id, lesson_id, best_score)
    values ('11111111-1111-1111-1111-111111111111', 1, 100)$$,
  '42501', null, 'learner cannot write progress directly'
);
select throws_ok(
  $$insert into public.profiles (id) values (gen_random_uuid())$$,
  '42501', null, 'learner cannot create profiles'
);

reset role;

-- ---------------------------------------------------------------------------
-- Data integrity
-- ---------------------------------------------------------------------------
select throws_ok(
  $$insert into public.lesson_items (lesson_id, sort_order)
    values ((select id from public.lessons order by id limit 1), 999)$$,
  '23514', null, 'a lesson item must reference exactly one letter, word, or sentence'
);
select throws_ok(
  $$update public.words set audio_path = 'words/x.mp3' where id = (select min(id) from public.words)$$,
  '23514', null, 'audio_path requires audio_source'
);

-- Holds for any valid course (src/content validates the same rule before syncing).
select is(
  (select count(*)::int from public.sentences s
   where (select count(*) from public.sentence_tokens t where t.sentence_id = s.id) < 2),
  0,
  'every sentence has at least two tiles'
);

select * from finish();
rollback;
