import type { SourceWord } from 'source-language-tools';

/**
 * MACULA morphology codes of words that seldom have an entry of their own. Hebrew: prepositions,
 * conjunctions, particles (article, object marker, negation …) and suffixes. Greek: the article,
 * conjunctions, prepositions and particles; a Greek P or R is a pronoun, so it is not small.
 */
const HEBREW_SMALL_WORD = /^[RCTS]/;
const GREEK_SMALL_WORD = /^(T|CONJ|PREP|PRT|COND)(-|$)/;

/**
 * A Hebrew suffix's gloss is not to be trusted: MACULA often splits a word's gloss so that the
 * suffix carries the word (רֹעִי: רֹעִ "[is].my", י "shepherd"; see the Alignment tool's
 * macula-issues.md)
 */
function hasTrustworthyGloss(word: SourceWord): boolean {
  return word.language === 'grc' || !word.morph.startsWith('S');
}

function isSmallWord(word: SourceWord): boolean {
  return (word.language === 'grc' ? GREEK_SMALL_WORD : HEBREW_SMALL_WORD).test(word.morph);
}

/** The letters of a word, lowercased: "Isaac," gives "isaac" */
function lettersOf(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}]/gu, '');
}

/** The words of a gloss: "[belonged].to" gives "belonged" and "to" */
function glossWords(gloss: string): string[] {
  return gloss
    .split(/[.\s_-]+/)
    .map(lettersOf)
    .filter(Boolean);
}

/**
 * The source word a click on a translation word hands to the Library, among the source words of the
 * Link it belongs to. A Link often groups a small word with a content word: לְיִצְחָק is linked to
 * "to Isaac" as one group. So the click goes to the source word whose gloss has the clicked word in
 * it ("Isaac" to יִצְחָק, "to" to לְ), leaving Hebrew suffixes out; failing that to the first word
 * that is not small; failing that to the first word.
 *
 * @param translationText - The clicked translation word, without its punctuation
 * @param linkedWords - The Link's source words, in text order
 * @returns The source word to show, or `undefined` if the Link has none
 */
export function pickLinkedSourceWord(
  translationText: string,
  linkedWords: SourceWord[],
): SourceWord | undefined {
  const clicked = lettersOf(translationText);
  // "Isaac's" is glossed "Isaac": compare without a possessive ending
  const clickedStem = lettersOf(translationText.replace(/['’]s$/i, ''));
  return (
    linkedWords.find(
      (word) =>
        hasTrustworthyGloss(word) &&
        glossWords(word.gloss).some((part) => part === clicked || part === clickedStem),
    ) ??
    linkedWords.find((word) => !isSmallWord(word)) ??
    linkedWords[0]
  );
}
