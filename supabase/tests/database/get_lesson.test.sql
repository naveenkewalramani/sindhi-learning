-- get_lesson RPC. Relies on supabase/seed.sql content. Run with: pnpm db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

set local role anon;
select throws_ok(
  $$ select public.get_lesson((select id from public.lessons limit 1)) $$,
  '42501', null, 'anon cannot call get_lesson'
);
reset role;

-- Look up ids as the owner (anon/authenticated have no access to the temp table).
create temp table ids as
select
  (select id from public.lessons where slug = 'letters-a-th') as alphabet,
  (select id from public.lessons where slug = 'family') as family,
  (select id from public.lessons where slug = 'how-are-you') as sentences;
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

select * from finish();
rollback;
