import type {
  AlignedChapter,
  AlignedVerse,
  ClauseLine,
  SourceWord,
  TranslationWord,
} from 'source-language-tools';
import type { HighlightIndex } from './highlight.utils';

/** The word a context menu was opened on, with the clause line and verse it sits in */
export type WordAtPointer =
  | { kind: 'source'; word: SourceWord; line: ClauseLine; verse: AlignedVerse }
  | { kind: 'translation'; word: TranslationWord; line: ClauseLine; verse: AlignedVerse };

/** What Copy offers for a word; `phrase` is absent when the word belongs to no phrase */
export type CopyTexts = { word: string; phrase?: string; clause: string; verse: string };

/** Where to find each word of a chapter by its id */
export type WordLocations = {
  source: Map<number, { word: SourceWord; line: ClauseLine; verse: AlignedVerse }>;
  translation: Map<number, { word: TranslationWord; line: ClauseLine; verse: AlignedVerse }>;
};

export function buildWordLocations(chapter: AlignedChapter): WordLocations {
  const locations: WordLocations = { source: new Map(), translation: new Map() };
  chapter.verses.forEach((verse) =>
    verse.lines.forEach((line) => {
      line.source.forEach((word) => locations.source.set(word.id, { word, line, verse }));
      line.translation.forEach((word) => locations.translation.set(word.id, { word, line, verse }));
    }),
  );
  return locations;
}

/** Source text words as the line shows them: each followed by its spacing or punctuation */
function sourceLineText(words: SourceWord[]): string {
  return words
    .map((word) => `${word.text}${word.after}`)
    .join('')
    .trim();
}

/** Translation words as the line shows them, with a gap (…) where words are left out between */
function translationLineText(words: TranslationWord[]): string {
  return words
    .map((word, index) => {
      const space = index > 0 && !word.glue ? ' ' : '';
      return `${space}${word.gap ? '… ' : ''}${word.pre}${word.text}${word.post}`;
    })
    .join('')
    .trim();
}

/**
 * The written word a Source text word belongs to. In the Hebrew a prefix (בְּ, הַ, וְ) and a suffix
 * are units of their own, written without a space: the word runs from the first unit after a space
 * or maqaf to the next one, without the punctuation after it.
 */
function writtenWord(line: ClauseLine, word: SourceWord): string {
  const position = line.source.indexOf(word);
  let first = position;
  while (first > 0 && line.source[first - 1].after === '') first -= 1;
  let last = position;
  while (last < line.source.length - 1 && line.source[last].after === '') last += 1;
  return line.source
    .slice(first, last + 1)
    .map((unit) => unit.text)
    .join('');
}

/**
 * The translation words of a phrase in one line: from its first word to its last, with the unlinked
 * words in between ("the" in "In the beginning") but no words of another phrase
 */
function phraseSpan(
  words: TranslationWord[],
  isInPhrase: (word: TranslationWord) => boolean,
  isLinked: (word: TranslationWord) => boolean,
): TranslationWord[] {
  const first = words.findIndex(isInPhrase);
  if (first < 0) return [];
  const last = words.findLastIndex(isInPhrase);
  return words.slice(first, last + 1).filter((word) => isInPhrase(word) || !isLinked(word));
}

/** The chosen words of a verse, line by line, with a space where one line ends and the next starts */
function verseText<W>(
  verse: AlignedVerse,
  wordsOf: (line: ClauseLine) => W[],
  choose: (words: W[]) => W[],
  lineText: (words: W[]) => string,
): string {
  return verse.lines
    .map((line) => lineText(choose(wordsOf(line))))
    .filter((text) => text !== '')
    .join(' ');
}

/**
 * The texts Copy offers for a word, from the side it is on. A Source text word's phrase is its
 * clause constituent; a translation word's phrase is the translation words Linked to the phrases of
 * the Source text words it renders. The clause is the word's clause line, the verse all of them.
 */
export function getCopyTexts(
  target: WordAtPointer,
  chapter: AlignedChapter,
  index: HighlightIndex,
): CopyTexts {
  const { verse, line } = target;
  if (target.kind === 'source') {
    const { word } = target;
    const sourceWords = (clauseLine: ClauseLine) => clauseLine.source;
    return {
      word: writtenWord(line, word),
      phrase:
        word.phrase === undefined
          ? undefined
          : verseText(
              verse,
              sourceWords,
              (words) => words.filter((other) => other.phrase === word.phrase),
              sourceLineText,
            ),
      clause: sourceLineText(line.source),
      verse: verseText(verse, sourceWords, (words) => words, sourceLineText),
    };
  }

  const { word } = target;
  const linkedSourceIds = (translationWordId: number) =>
    (index.linksByTranslation.get(translationWordId) ?? []).flatMap(
      (linkIndex) => chapter.links[linkIndex].sourceWordIds,
    );
  const phrases = new Set(
    linkedSourceIds(word.id).flatMap((id) => {
      const phrase = index.sourceWords.get(id)?.phrase;
      return phrase === undefined ? [] : [phrase];
    }),
  );
  const isInPhrase = (other: TranslationWord) =>
    linkedSourceIds(other.id).some((id) => {
      const phrase = index.sourceWords.get(id)?.phrase;
      return phrase !== undefined && phrases.has(phrase);
    });
  const isLinked = (other: TranslationWord) => index.linksByTranslation.has(other.id);
  const translationWords = (clauseLine: ClauseLine) => clauseLine.translation;
  return {
    word: word.text,
    phrase:
      phrases.size === 0
        ? undefined
        : verseText(
            verse,
            translationWords,
            (words) => phraseSpan(words, isInPhrase, isLinked),
            translationLineText,
          ),
    clause: translationLineText(line.translation),
    verse: verseText(verse, translationWords, (words) => words, translationLineText),
  };
}

/** Hebrew cantillation marks (U+0591–U+05AF) and meteg (U+05BD); vowels, maqaf and sof pasuq stay */
const HEBREW_ACCENTS = /[\u0591-\u05AF\u05BD]/g;

/** Hebrew or Aramaic without its accents, for "Copy without accents" */
export function withoutAccents(text: string): string {
  return text.replace(HEBREW_ACCENTS, '');
}

/** The same texts without their accents */
export function copyTextsWithoutAccents(texts: CopyTexts): CopyTexts {
  return {
    word: withoutAccents(texts.word),
    phrase: texts.phrase === undefined ? undefined : withoutAccents(texts.phrase),
    clause: withoutAccents(texts.clause),
    verse: withoutAccents(texts.verse),
  };
}
