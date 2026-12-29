import type { ClauseLine } from 'source-language-tools';

/**
 * Marks the words the translators supplied, which the translation puts in braces ({gave}, {as
 * well}), and takes the braces out of the punctuation. A span may run on into the next clause line,
 * so it is followed through the verse in the translation's own word order. A span the translation
 * closes with "]" by mistake ("{He did this]" in Joshua 4:24) ends there too, and an empty pair,
 * which the translation puts inside large numbers ("42,{}360" in Ezra 2:64), is dropped.
 */
export function markAddedWords(verseLines: ClauseLine[]): void {
  const words = verseLines.flatMap((line) => line.translation).sort((a, b) => a.id - b.id);
  let isOpen = false;
  words.forEach((word) => {
    let pre = '';
    [...word.pre.replaceAll('{}', '')].forEach((character) => {
      if (character === '{') isOpen = true;
      else if (character === '}') isOpen = false;
      else pre += character;
    });
    if (isOpen) word.isAdded = true;
    let post = '';
    [...word.post.replaceAll('{}', '')].forEach((character) => {
      if (character === '}' || (character === ']' && isOpen)) isOpen = false;
      else post += character;
    });
    word.pre = pre;
    word.post = post;
  });
}
