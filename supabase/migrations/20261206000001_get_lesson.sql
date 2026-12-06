-- get_lesson: everything the lesson player needs, in one round trip (spec §3 Performance).
--
-- Returns null when the lesson does not exist. Shape:
--   lesson    { id, slug, title_en, title_hi, kind, unit_title_en, unit_title_hi }
--   items     [{ kind: 'letter' | 'word' | 'sentence', id }]  in teaching order
--   letters   letters taught in this lesson or any earlier one (distractor pool)
--   words     words taught in this lesson or any earlier one, plus words used by
--             their sentences (distractor pool + tile lookup)
--   sentences sentences taught in this lesson, with token_word_ids in reading order
--
-- Distractors come only from material the learner has reached, so wrong answers
-- never show script they have not been taught yet.
--
-- security invoker (the default): runs with the caller's rights, so the
-- content tables' RLS policies still apply.

create function public.get_lesson(p_lesson_id bigint)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with target as (
    select
      l.id, l.slug, l.title_en, l.title_hi, l.kind,
      l.sort_order, u.sort_order as unit_sort,
      u.title_en as unit_title_en, u.title_hi as unit_title_hi
    from public.lessons l
    join public.units u on u.id = l.unit_id
    where l.id = p_lesson_id
  ),
  -- This lesson and every lesson before it in course order.
  reached_items as (
    select li.*
    from public.lesson_items li
    join public.lessons l on l.id = li.lesson_id
    join public.units u on u.id = l.unit_id
    cross join target t
    where (u.sort_order, l.sort_order) <= (t.unit_sort, t.sort_order)
  ),
  word_ids as (
    select word_id as id from reached_items where word_id is not null
    union
    select st.word_id
    from public.sentence_tokens st
    join reached_items ri on ri.sentence_id = st.sentence_id
  )
  select jsonb_build_object(
    'lesson', (
      select jsonb_build_object(
        'id', t.id, 'slug', t.slug, 'title_en', t.title_en, 'title_hi', t.title_hi,
        'kind', t.kind, 'unit_title_en', t.unit_title_en, 'unit_title_hi', t.unit_title_hi
      )
      from target t
    ),
    'items', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'kind', case
            when li.letter_id is not null then 'letter'
            when li.word_id is not null then 'word'
            else 'sentence'
          end,
          'id', coalesce(li.letter_id, li.word_id, li.sentence_id)
        )
        order by li.sort_order
      )
      from public.lesson_items li
      where li.lesson_id = p_lesson_id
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
      where le.id in (select letter_id from reached_items)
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
      where s.id in (
        select li.sentence_id from public.lesson_items li where li.lesson_id = p_lesson_id
      )
    ), '[]'::jsonb)
  )
  where exists (select 1 from target);
$$;

comment on function public.get_lesson(bigint) is
  'Lesson player payload: items in teaching order plus distractor pool from lessons reached so far.';

-- Supabase grants execute on new functions to anon by default; learners only.
revoke execute on function public.get_lesson(bigint) from public, anon;
grant execute on function public.get_lesson(bigint) to authenticated;
