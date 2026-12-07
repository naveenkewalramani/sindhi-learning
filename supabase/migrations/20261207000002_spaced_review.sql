-- Phase 8: spaced-repetition review.
--
-- Every letter, word and sentence a learner meets in a finished lesson gets a
-- schedule (Leitner boxes). A review session asks for the items that are due:
--   right first time -> next box, due after a longer interval (1, 3, 7, 14, 30, 60 days)
--   wrong            -> back to box 1, due tomorrow
-- Dates are the learner's calendar day (time zone from the browser), like streaks.
-- XP, streak and schedules are written only by security-definer functions.

-- ---------------------------------------------------------------------------
-- Private helpers (not exposed through the Data API)
-- ---------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- The learner's calendar date. Unknown zones fall back to UTC rather than failing a save.
create function private.local_today(p_tz text)
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone coalesce(
    (select name from pg_catalog.pg_timezone_names where name = p_tz), 'UTC'
  ))::date;
$$;
revoke execute on function private.local_today(text) from public, anon;
grant execute on function private.local_today(text) to authenticated;

-- Days until the next review for an item now in `p_box`.
create function private.review_interval(p_box smallint)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_box when 1 then 1 when 2 then 3 when 3 then 7 when 4 then 14 when 5 then 30 else 60 end;
$$;
revoke execute on function private.review_interval(smallint) from public, anon, authenticated;

-- Adds XP and updates the streak for activity on p_today (spec: progress rules).
--   already active today -> unchanged (at least 1); active yesterday -> +1; otherwise -> 1
-- The UPDATE locks the profile row, so concurrent saves cannot interleave.
create function private.record_activity(p_user uuid, p_xp integer, p_today date)
returns public.profiles
language sql
set search_path = ''
as $$
  update public.profiles
  set xp = xp + p_xp,
      streak_count = case
        -- ">=" also covers a learner whose clock moved back a day (travel, tz change).
        when last_active_date >= p_today then greatest(streak_count, 1)
        when last_active_date = p_today - 1 then streak_count + 1
        else 1
      end,
      last_active_date = greatest(coalesce(last_active_date, p_today), p_today)
  where id = p_user
  returning *;
$$;
revoke execute on function private.record_activity(uuid, integer, date) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Schedules: one row per learner per item. Exactly one item column is set,
-- so the database guarantees the item exists (cascades with content deletes).
-- ---------------------------------------------------------------------------
create table public.review_items (
  id                bigint generated always as identity primary key,
  user_id           uuid not null references public.profiles (id) on delete cascade,
  letter_id         bigint references public.letters (id) on delete cascade,
  word_id           bigint references public.words (id) on delete cascade,
  sentence_id       bigint references public.sentences (id) on delete cascade,
  box               smallint not null default 1 check (box between 1 and 6),
  due_on            date not null,
  reviews           integer not null default 0 check (reviews >= 0),
  lapses            integer not null default 0 check (lapses >= 0),
  last_reviewed_on  date,
  created_at        timestamptz not null default now(),
  constraint review_items_exactly_one_item check (num_nonnulls(letter_id, word_id, sentence_id) = 1)
);
create unique index review_items_user_letter_key on public.review_items (user_id, letter_id)
  where letter_id is not null;
create unique index review_items_user_word_key on public.review_items (user_id, word_id)
  where word_id is not null;
create unique index review_items_user_sentence_key on public.review_items (user_id, sentence_id)
  where sentence_id is not null;
create index review_items_due_idx on public.review_items (user_id, due_on);
create index review_items_letter_idx on public.review_items (letter_id) where letter_id is not null;
create index review_items_word_idx on public.review_items (word_id) where word_id is not null;
create index review_items_sentence_idx on public.review_items (sentence_id) where sentence_id is not null;

alter table public.review_items enable row level security;
revoke all on public.review_items from anon, authenticated;
grant select on public.review_items to authenticated;
create policy "Users can read own review schedule" on public.review_items
  for select to authenticated using ((select auth.uid()) = user_id);

comment on table public.review_items is
  'Spaced-repetition schedule per learner and item. Written only by complete_lesson / complete_review.';

-- Finished review sessions; the id comes from the client so retries never double-count.
create table public.review_sessions (
  id             uuid primary key,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  item_count     integer not null check (item_count > 0),
  correct_count  integer not null check (correct_count >= 0),
  xp_earned      integer not null check (xp_earned >= 0),
  local_date     date not null,
  completed_at   timestamptz not null default now()
);
create index review_sessions_user_idx on public.review_sessions (user_id, completed_at desc);

alter table public.review_sessions enable row level security;
revoke all on public.review_sessions from anon, authenticated;
grant select on public.review_sessions to authenticated;
create policy "Users can read own review sessions" on public.review_sessions
  for select to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- complete_lesson: same contract as phase 5; now also enrols the lesson's items
-- for review (due tomorrow) and shares the streak logic with complete_review.
-- ---------------------------------------------------------------------------
create or replace function public.complete_lesson(
  p_completion_id uuid,
  p_lesson_id bigint,
  p_score integer,
  p_tz text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user     uuid := (select auth.uid());
  v_today    date;
  v_profile  public.profiles;
  v_existing public.lesson_completions;
  v_first    boolean;
  v_xp       integer;
  v_best     smallint;
begin
  if v_user is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_completion_id is null then
    raise exception 'completion id is required' using errcode = '22023';
  end if;
  if p_score is null or p_score not between 0 and 100 then
    raise exception 'score must be between 0 and 100' using errcode = '22023';
  end if;
  if not exists (select 1 from public.lessons where id = p_lesson_id) then
    raise exception 'lesson % not found', p_lesson_id using errcode = 'P0002';
  end if;

  v_today := private.local_today(p_tz);

  -- Lock the learner's profile: serialises concurrent completions (two tabs, a
  -- retry racing the original) so streak and XP updates never interleave.
  select * into strict v_profile from public.profiles where id = v_user for update;

  -- Retry of a completion that already succeeded: report it again, change nothing.
  select * into v_existing from public.lesson_completions where id = p_completion_id;
  if found then
    if v_existing.user_id <> v_user or v_existing.lesson_id <> p_lesson_id then
      raise exception 'completion id already used' using errcode = '23505';
    end if;
    select best_score into v_best
    from public.lesson_progress where user_id = v_user and lesson_id = p_lesson_id;
    return jsonb_build_object(
      'xp_earned', v_existing.xp_earned,
      'total_xp', v_profile.xp,
      'streak', v_profile.streak_count,
      'first_completion', v_existing.first_completion,
      'best_score', v_best
    );
  end if;

  v_first := not exists (
    select 1 from public.lesson_progress where user_id = v_user and lesson_id = p_lesson_id
  );
  v_xp := case when v_first then 10 + p_score / 10 else 5 end;

  insert into public.lesson_completions
    (id, user_id, lesson_id, score, xp_earned, first_completion, local_date)
  values
    (p_completion_id, v_user, p_lesson_id, p_score, v_xp, v_first, v_today);

  insert into public.lesson_progress (user_id, lesson_id, best_score)
  values (v_user, p_lesson_id, p_score)
  on conflict (user_id, lesson_id) do update
    set best_score = greatest(public.lesson_progress.best_score, excluded.best_score),
        attempts = public.lesson_progress.attempts + 1
  returning best_score into v_best;

  -- New items start in box 1, due tomorrow. Items already scheduled keep their schedule.
  insert into public.review_items (user_id, letter_id, word_id, sentence_id, due_on)
  select v_user, li.letter_id, li.word_id, li.sentence_id, v_today + 1
  from public.lesson_items li
  where li.lesson_id = p_lesson_id
  on conflict do nothing;

  v_profile := private.record_activity(v_user, v_xp, v_today);

  return jsonb_build_object(
    'xp_earned', v_xp,
    'total_xp', v_profile.xp,
    'streak', v_profile.streak_count,
    'first_completion', v_first,
    'best_score', v_best
  );
end;
$$;

-- Learners who finished lessons before this migration: their items are due now.
insert into public.review_items (user_id, letter_id, word_id, sentence_id, due_on)
select lp.user_id, li.letter_id, li.word_id, li.sentence_id, current_date
from public.lesson_progress lp
join public.lesson_items li on li.lesson_id = lp.lesson_id
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- review_summary: what Home shows. security invoker: RLS limits it to the caller.
-- ---------------------------------------------------------------------------
create function public.review_summary(p_tz text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with today as (select private.local_today(p_tz) as d)
  select jsonb_build_object(
    -- count(ri.id), not count(*): the left join yields one all-null row when nothing is learned.
    'due', count(ri.id) filter (where ri.due_on <= today.d),
    'learned', count(ri.id),
    'next_due_on', min(ri.due_on) filter (where ri.due_on > today.d)
  )
  from today
  left join public.review_items ri on ri.user_id = (select auth.uid());
$$;

comment on function public.review_summary(text) is
  'Due and learned item counts for the signed-in learner, by their calendar day.';
revoke execute on function public.review_summary(text) from public, anon;
grant execute on function public.review_summary(text) to authenticated;

-- ---------------------------------------------------------------------------
-- get_review: the next due items in lesson-payload shape, so the client reuses the
-- lesson player. Most overdue first, then weakest box. Distractors come from
-- everything the learner has learned (never unseen script).
-- ---------------------------------------------------------------------------
create function public.get_review(p_tz text, p_limit integer default 15)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with learned as (
    select * from public.review_items where user_id = (select auth.uid())
  ),
  due as (
    select *
    from learned
    where due_on <= private.local_today(p_tz)
    order by due_on, box, id
    limit greatest(1, least(coalesce(p_limit, 15), 30))
  ),
  word_ids as (
    select word_id as id from learned where word_id is not null
    union
    select st.word_id
    from public.sentence_tokens st
    join due d on d.sentence_id = st.sentence_id
  )
  select jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'kind', case
            when d.letter_id is not null then 'letter'
            when d.word_id is not null then 'word'
            else 'sentence'
          end,
          'id', coalesce(d.letter_id, d.word_id, d.sentence_id)
        )
        order by d.due_on, d.box, d.id
      )
      from due d
    ), '[]'::jsonb),
    'letters', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', le.id, 'arabic', le.arabic, 'devanagari', le.devanagari,
          'roman', le.roman, 'name', le.name, 'audio_path', le.audio_path
        )
        order by le.sort_order
      )
      from public.letters le
      where le.id in (select letter_id from learned)
    ), '[]'::jsonb),
    'words', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', w.id, 'arabic', w.arabic, 'devanagari', w.devanagari, 'roman', w.roman,
          'meaning_en', w.meaning_en, 'meaning_hi', w.meaning_hi, 'audio_path', w.audio_path
        )
        order by w.id
      )
      from public.words w
      where w.id in (select id from word_ids)
    ), '[]'::jsonb),
    'sentences', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', s.id, 'arabic', s.arabic, 'devanagari', s.devanagari, 'roman', s.roman,
          'meaning_en', s.meaning_en, 'meaning_hi', s.meaning_hi, 'audio_path', s.audio_path,
          'token_word_ids', coalesce((
            select jsonb_agg(st.word_id order by st.position)
            from public.sentence_tokens st
            where st.sentence_id = s.id
          ), '[]'::jsonb)
        )
        order by s.id
      )
      from public.sentences s
      where s.id in (select sentence_id from due)
    ), '[]'::jsonb)
  );
$$;

comment on function public.get_review(text, integer) is
  'Due review items (lesson-player payload shape) for the signed-in learner.';
revoke execute on function public.get_review(text, integer) from public, anon;
grant execute on function public.get_review(text, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- complete_review: applies first-try results to the schedule, awards XP
-- (one per item right first time, at least 1) and counts toward the streak.
-- p_results: [{ "kind": "letter" | "word" | "sentence", "id": 12, "correct": true }]
-- Results for items the learner has no schedule for are ignored.
-- ---------------------------------------------------------------------------
create function public.complete_review(p_review_id uuid, p_results jsonb, p_tz text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user     uuid := (select auth.uid());
  v_today    date;
  v_profile  public.profiles;
  v_existing public.review_sessions;
  v_count    integer;
  v_correct  integer;
  v_xp       integer;
begin
  if v_user is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_review_id is null then
    raise exception 'review id is required' using errcode = '22023';
  end if;
  if p_results is null or jsonb_typeof(p_results) <> 'array'
     or jsonb_array_length(p_results) not between 1 and 50 then
    raise exception 'results must be an array of 1 to 50 items' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_results) as r (kind text, id bigint, correct boolean)
    where r.kind not in ('letter', 'word', 'sentence') or r.kind is null
       or r.id is null or r.correct is null
  ) then
    raise exception 'each result needs kind, id and correct' using errcode = '22023';
  end if;

  v_today := private.local_today(p_tz);
  select * into strict v_profile from public.profiles where id = v_user for update;

  select * into v_existing from public.review_sessions where id = p_review_id;
  if found then
    if v_existing.user_id <> v_user then
      raise exception 'review id already used' using errcode = '23505';
    end if;
    return jsonb_build_object(
      'xp_earned', v_existing.xp_earned,
      'total_xp', v_profile.xp,
      'streak', v_profile.streak_count,
      'reviewed', v_existing.item_count,
      'correct', v_existing.correct_count
    );
  end if;

  with results as (
    select distinct on (r.kind, r.id) r.kind, r.id, r.correct
    from jsonb_to_recordset(p_results) as r (kind text, id bigint, correct boolean)
    order by r.kind, r.id, r.correct  -- a duplicate counts as wrong if any copy was wrong
  ),
  updated as (
    update public.review_items ri
    set box = case when r.correct then least(ri.box + 1, 6) else 1 end,
        due_on = v_today + case
          when r.correct then private.review_interval(least(ri.box + 1, 6)::smallint)
          else 1
        end,
        reviews = ri.reviews + 1,
        lapses = ri.lapses + case when r.correct then 0 else 1 end,
        last_reviewed_on = v_today
    from results r
    where ri.user_id = v_user
      and case r.kind
        when 'letter' then ri.letter_id = r.id
        when 'word' then ri.word_id = r.id
        else ri.sentence_id = r.id
      end
    returning r.correct
  )
  select count(*), count(*) filter (where correct) into v_count, v_correct from updated;

  if v_count = 0 then
    raise exception 'none of these items are scheduled for review' using errcode = 'P0002';
  end if;

  v_xp := greatest(v_correct, 1);
  insert into public.review_sessions (id, user_id, item_count, correct_count, xp_earned, local_date)
  values (p_review_id, v_user, v_count, v_correct, v_xp, v_today);

  v_profile := private.record_activity(v_user, v_xp, v_today);

  return jsonb_build_object(
    'xp_earned', v_xp,
    'total_xp', v_profile.xp,
    'streak', v_profile.streak_count,
    'reviewed', v_count,
    'correct', v_correct
  );
end;
$$;

comment on function public.complete_review(uuid, jsonb, text) is
  'Applies a review session to the schedule; awards XP and updates the streak. Idempotent per review id.';
revoke execute on function public.complete_review(uuid, jsonb, text) from public, anon;
grant execute on function public.complete_review(uuid, jsonb, text) to authenticated;
