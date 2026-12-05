-- Learner schema: profiles and lesson progress.
-- Each learner sees and edits only their own rows. XP/streak/progress are
-- written only by security-definer functions (added in phase 5), never directly.

create type public.script_kind as enum ('arabic', 'devanagari');
create type public.support_lang as enum ('en', 'hi');
create type public.learner_track as enum ('beginner', 'heritage');

create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  display_name      text check (char_length(display_name) <= 80),
  script_pref       public.script_kind not null default 'arabic',
  support_lang      public.support_lang not null default 'en',
  track             public.learner_track,          -- null until onboarding completes
  show_roman        boolean not null default true, -- romanized pronunciation hint
  xp                integer not null default 0 check (xp >= 0),
  streak_count      integer not null default 0 check (streak_count >= 0),
  last_active_date  date,
  onboarded_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create table public.lesson_progress (
  user_id       uuid not null references public.profiles (id) on delete cascade,
  lesson_id     bigint not null references public.lessons (id) on delete cascade,
  best_score    smallint not null check (best_score between 0 and 100),
  attempts      integer not null default 1 check (attempts >= 1),
  completed_at  timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index lesson_progress_lesson_id_idx on public.lesson_progress (lesson_id);

-- ---------------------------------------------------------------------------
-- Create a profile automatically when someone signs up.
-- security definer: runs as owner because the auth schema inserts the user.
-- Empty search_path + qualified names prevents search_path hijacking.
-- ---------------------------------------------------------------------------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), 80)
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Access control
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.lesson_progress enable row level security;

revoke all on public.profiles from anon, authenticated;
revoke all on public.lesson_progress from anon, authenticated;

-- Profiles: read own row; update only preference columns (not xp/streak).
-- Column-level grants work because the table-level UPDATE grant was revoked above.
grant select on public.profiles to authenticated;
grant update (display_name, script_pref, support_lang, track, show_roman, onboarded_at)
  on public.profiles to authenticated;

create policy "Users can read own profile" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "Users can update own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Progress: read own rows only. Writes go through complete_lesson() (phase 5).
grant select on public.lesson_progress to authenticated;

create policy "Users can read own progress" on public.lesson_progress
  for select to authenticated
  using ((select auth.uid()) = user_id);
