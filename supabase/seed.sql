-- Development seed: a small slice of the course so every screen has real data.
-- All rows are verified = false. A native speaker must review spelling,
-- Devanagari transliteration, and meanings before anything ships.

-- ---------------------------------------------------------------------------
-- Letters: first six of the Sindhi alphabet (includes implosive ٻ / ॿ)
-- ---------------------------------------------------------------------------
insert into public.letters (arabic, devanagari, roman, name, sort_order) values
  ('ا', 'अ', 'a',  'alif', 1),
  ('ب', 'ब', 'b',  'be',   2),
  ('ٻ', 'ॿ', 'bb', 'bbe',  3),
  ('ڀ', 'भ', 'bh', 'bhe',  4),
  ('ت', 'त', 't',  'te',   5),
  ('ٿ', 'थ', 'th', 'the',  6);

-- ---------------------------------------------------------------------------
-- Words: greetings, family, and the words in the sample sentence
-- ---------------------------------------------------------------------------
insert into public.words (arabic, devanagari, roman, meaning_en, meaning_hi) values
  ('سلام',    'सलाम',    'salām',     'hello',     'नमस्ते'),
  ('ها',      'हा',      'hā',        'yes',       'हाँ'),
  ('نه',      'न',       'na',        'no',        'नहीं'),
  ('مهرباني', 'महरबानी', 'meharbānī', 'thank you', 'धन्यवाद'),
  ('بابا',    'बाबा',    'bābā',      'father',    'पिता'),
  ('امان',    'अमां',    'amān',      'mother',    'माँ'),
  ('ڀاءُ',    'भाउ',     'bhāu',      'brother',   'भाई'),
  ('مان',     'मां',     'mān',       'I',         'मैं'),
  ('ٺيڪ',     'ठीक',     'ṭhīk',      'fine',      'ठीक'),
  ('آهيان',   'आहियां',  'āhiyān',    'am',        'हूँ');

-- ---------------------------------------------------------------------------
-- Sentences + tiles
-- ---------------------------------------------------------------------------
insert into public.sentences (arabic, devanagari, roman, meaning_en, meaning_hi) values
  ('مان ٺيڪ آهيان', 'मां ठीक आहियां', 'mān ṭhīk āhiyān', 'I am fine', 'मैं ठीक हूँ');

insert into public.sentence_tokens (sentence_id, position, word_id)
select s.id, t.position, w.id
from public.sentences s
cross join (values (0, 'مان'), (1, 'ٺيڪ'), (2, 'آهيان')) as t (position, arabic)
join public.words w on w.arabic = t.arabic
where s.arabic = 'مان ٺيڪ آهيان';

-- ---------------------------------------------------------------------------
-- Course structure
-- ---------------------------------------------------------------------------
insert into public.units (slug, title_en, title_hi, sort_order) values
  ('alphabet-1', 'Alphabet: first letters', 'वर्णमाला: पहले अक्षर', 1),
  ('greetings-family', 'Greetings & family', 'अभिवादन और परिवार', 2);

insert into public.lessons (unit_id, slug, title_en, title_hi, kind, sort_order)
select u.id, l.slug, l.title_en, l.title_hi, l.kind::public.lesson_kind, l.sort_order
from (values
  ('alphabet-1', 'letters-a-th',      'Letters ا – ٿ',     'अक्षर ا – ٿ',       'alphabet',  1),
  ('greetings-family', 'greetings',   'Greetings',          'अभिवादन',           'vocab',     1),
  ('greetings-family', 'family',      'Family',             'परिवार',            'vocab',     2),
  ('greetings-family', 'how-are-you', 'How are you?',       'आप कैसे हैं?',      'sentences', 3)
) as l (unit_slug, slug, title_en, title_hi, kind, sort_order)
join public.units u on u.slug = l.unit_slug;

-- Letters lesson: all six letters in alphabet order.
insert into public.lesson_items (lesson_id, sort_order, letter_id)
select (select id from public.lessons where slug = 'letters-a-th'), le.sort_order, le.id
from public.letters le;

-- Vocab lessons.
insert into public.lesson_items (lesson_id, sort_order, word_id)
select le.id, v.sort_order, w.id
from (values
  ('greetings', 1, 'سلام'), ('greetings', 2, 'ها'), ('greetings', 3, 'نه'), ('greetings', 4, 'مهرباني'),
  ('family', 1, 'بابا'), ('family', 2, 'امان'), ('family', 3, 'ڀاءُ')
) as v (lesson_slug, sort_order, arabic)
join public.lessons le on le.slug = v.lesson_slug
join public.words w on w.arabic = v.arabic;

-- Sentence lesson: teach the three words, then the sentence.
insert into public.lesson_items (lesson_id, sort_order, word_id, sentence_id)
select le.id, v.sort_order, w.id, s.id
from (values
  (1, 'مان', null), (2, 'ٺيڪ', null), (3, 'آهيان', null), (4, null, 'مان ٺيڪ آهيان')
) as v (sort_order, word_arabic, sentence_arabic)
cross join public.lessons le
left join public.words w on w.arabic = v.word_arabic
left join public.sentences s on s.arabic = v.sentence_arabic
where le.slug = 'how-are-you';
