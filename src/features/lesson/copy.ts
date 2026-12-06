import type { ChoiceExerciseType } from '../../engine'
import type { SupportLang } from '../../lib/sindhi'

/** Instructions and UI hints in the learner's support language (spec: Decisions → Support languages). */
const en = {
  instructions: {
    'letter-to-sound': 'What sound does this letter make?',
    'sound-to-letter': 'Which letter makes this sound?',
    'word-to-meaning': 'What does this word mean?',
    'meaning-to-word': 'Pick the Sindhi word',
    'listen-pick': 'What do you hear?',
  } satisfies Record<ChoiceExerciseType, string>,
  buildSentence: 'Build this sentence in Sindhi',
  newLetter: 'New letter',
  newWord: 'New word',
  newSentence: 'New sentence',
  sound: 'Sound',
  letterName: 'Name',
  continue: 'Continue',
  check: 'Check',
  correct: 'Correct!',
  incorrect: 'Not quite',
  correctAnswer: 'Correct answer',
  quit: 'Quit lesson',
  play: 'Play sound',
  tileBank: 'Word tiles',
  yourAnswer: 'Your answer',
  removeTile: 'Remove',
  progress: 'Lesson progress',
  complete: 'Lesson complete!',
  accuracy: 'Accuracy',
  mistakes: 'Mistakes',
  backHome: 'Back to lessons',
  again: 'Practice again',
  showHint: 'Show pronunciation hint',
  loadError: 'We couldn’t load this lesson. Check your connection and try again.',
  notFound: 'This lesson doesn’t exist.',
  retry: 'Try again',
}

type Copy = typeof en

const hi: Copy = {
  instructions: {
    'letter-to-sound': 'यह अक्षर कौन-सी ध्वनि देता है?',
    'sound-to-letter': 'कौन-सा अक्षर यह ध्वनि देता है?',
    'word-to-meaning': 'इस शब्द का अर्थ क्या है?',
    'meaning-to-word': 'सिंधी शब्द चुनें',
    'listen-pick': 'आपने क्या सुना?',
  },
  buildSentence: 'यह वाक्य सिंधी में बनाएँ',
  newLetter: 'नया अक्षर',
  newWord: 'नया शब्द',
  newSentence: 'नया वाक्य',
  sound: 'ध्वनि',
  letterName: 'नाम',
  continue: 'आगे बढ़ें',
  check: 'जाँचें',
  correct: 'सही!',
  incorrect: 'पूरी तरह सही नहीं',
  correctAnswer: 'सही उत्तर',
  quit: 'पाठ छोड़ें',
  play: 'ध्वनि सुनें',
  tileBank: 'शब्द टाइलें',
  yourAnswer: 'आपका उत्तर',
  removeTile: 'हटाएँ',
  progress: 'पाठ की प्रगति',
  complete: 'पाठ पूरा हुआ!',
  accuracy: 'सटीकता',
  mistakes: 'गलतियाँ',
  backHome: 'पाठों पर लौटें',
  again: 'फिर से अभ्यास करें',
  showHint: 'उच्चारण संकेत दिखाएँ',
  loadError: 'यह पाठ लोड नहीं हो सका। अपना कनेक्शन जाँचें और फिर से कोशिश करें।',
  notFound: 'यह पाठ मौजूद नहीं है।',
  retry: 'फिर से कोशिश करें',
}

export const lessonCopy: Record<SupportLang, Copy> = { en, hi }
export type LessonCopy = Copy
