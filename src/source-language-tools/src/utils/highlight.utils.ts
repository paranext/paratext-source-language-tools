import type { AlignedChapter, SourceWord } from 'source-language-tools';

/**
 * What counts as the same lemma for hover highlighting, as in the Alignment tool. Pronouns also
 * agree in person, gender and number: MACULA gives every Hebrew and Aramaic suffix the lemma הוּא,
 * and αὐτός, ἐγώ, σύ, οὗτος, ὅς… cover all genders and numbers (the case does not count). Personal
 * pronouns and suffixes count as one: ־וֹ with הוּא (3ms), ־ָהּ with הִיא (3fs).
 *
 * Morphology codes are MACULA's ASCII codes, so native string methods are safe on them.
 */
export function lemmaKey(word: Pick<SourceWord, 'lemma' | 'morph'>): string {
  const { lemma, morph } = word;
  const hebrewPronoun = /^(?:Sp|Pp)([123][mfcb][spd])/.exec(morph);
  if (hebrewPronoun) return `pers ${hebrewPronoun[1]}`;
  const greekPronoun = /^[PFDRCKIXQ]-([123]?)[NGDAV]([SP])([MFN]?)/.exec(morph);
  if (greekPronoun) {
    const person = greekPronoun[1] || (morph.startsWith('P') ? '3' : '');
    return `${lemma} ${person}${greekPronoun[2]}${greekPronoun[3]}`;
  }
  return lemma;
}

/** Words to highlight: `strong` for the hovered word and its Links, `light` for the same lemma */
export type Highlight = {
  strongSource: Set<number>;
  strongTranslation: Set<number>;
  lightSource: Set<number>;
  lightTranslation: Set<number>;
};

export const NO_HIGHLIGHT: Highlight = {
  strongSource: new Set(),
  strongTranslation: new Set(),
  lightSource: new Set(),
  lightTranslation: new Set(),
};

/** Lookups built once per chapter for hover highlighting */
export type HighlightIndex = {
  linksBySource: Map<number, number[]>;
  linksByTranslation: Map<number, number[]>;
  sourceWords: Map<number, SourceWord>;
  sourceWordsByLemmaKey: Map<string, number[]>;
};

function pushTo<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const values = map.get(key);
  if (values) values.push(value);
  else map.set(key, [value]);
}

export function buildHighlightIndex(chapter: AlignedChapter): HighlightIndex {
  const index: HighlightIndex = {
    linksBySource: new Map(),
    linksByTranslation: new Map(),
    sourceWords: new Map(),
    sourceWordsByLemmaKey: new Map(),
  };
  chapter.links.forEach((link, linkIndex) => {
    link.sourceWordIds.forEach((id) => pushTo(index.linksBySource, id, linkIndex));
    link.translationWordIds.forEach((id) => pushTo(index.linksByTranslation, id, linkIndex));
  });
  chapter.verses.forEach((verse) =>
    verse.lines.forEach((line) =>
      line.source.forEach((word) => {
        index.sourceWords.set(word.id, word);
        if (word.lemma) pushTo(index.sourceWordsByLemmaKey, lemmaKey(word), word.id);
      }),
    ),
  );
  return index;
}

/**
 * The words to highlight when the pointer is on a word: the word and every word Linked to it, and
 * (lighter) the other Source text words of the chapter with the same lemma and their Links.
 *
 * For a Source text word the lemma is its own, not that of the words sharing its translation (בְּ
 * in בּוֹ "in him"); for a translation word, the lemmas of the words it renders.
 */
export function computeHighlight(
  chapter: AlignedChapter,
  index: HighlightIndex,
  hovered: { kind: 'source' | 'translation'; id: number },
): Highlight {
  const strongSource = new Set<number>();
  const strongTranslation = new Set<number>();
  const addLink = (linkIndex: number) => {
    const link = chapter.links[linkIndex];
    link.sourceWordIds.forEach((id) => strongSource.add(id));
    link.translationWordIds.forEach((id) => strongTranslation.add(id));
  };

  const hoveredLinks =
    (hovered.kind === 'source'
      ? index.linksBySource.get(hovered.id)
      : index.linksByTranslation.get(hovered.id)) ?? [];
  hoveredLinks.forEach(addLink);
  if (hovered.kind === 'source') strongSource.add(hovered.id);
  else strongTranslation.add(hovered.id);

  const lemmaSourceIds =
    hovered.kind === 'source'
      ? [hovered.id]
      : hoveredLinks.flatMap((linkIndex) => chapter.links[linkIndex].sourceWordIds);
  const keys = new Set<string>();
  lemmaSourceIds.forEach((id) => {
    const word = index.sourceWords.get(id);
    if (word?.lemma) keys.add(lemmaKey(word));
  });

  const lightSource = new Set<number>();
  const lightTranslation = new Set<number>();
  keys.forEach((key) =>
    (index.sourceWordsByLemmaKey.get(key) ?? []).forEach((id) => {
      if (strongSource.has(id)) return;
      lightSource.add(id);
      (index.linksBySource.get(id) ?? []).forEach((linkIndex) =>
        chapter.links[linkIndex].translationWordIds.forEach((translationId) => {
          if (!strongTranslation.has(translationId)) lightTranslation.add(translationId);
        }),
      );
    }),
  );

  return { strongSource, strongTranslation, lightSource, lightTranslation };
}

/** Words to outline because the Library pointed them out: an occurrence picked there */
export type Focus = { source: Set<number>; translation: Set<number> };

export const NO_FOCUS: Focus = { source: new Set(), translation: new Set() };

/**
 * The chapter's words to outline for the MARBLE word ids the Library pointed out: those Source text
 * words and every translation word Linked to them. Words of other chapters are simply not found.
 */
export function computeFocus(
  chapter: AlignedChapter,
  index: HighlightIndex,
  marbleWordIds: readonly string[],
): Focus {
  if (marbleWordIds.length === 0) return NO_FOCUS;
  const wanted = new Set(marbleWordIds);
  const source = new Set<number>();
  const translation = new Set<number>();
  index.sourceWords.forEach((word) => {
    if (!word.marbleWordId || !wanted.has(word.marbleWordId)) return;
    source.add(word.id);
    (index.linksBySource.get(word.id) ?? []).forEach((linkIndex) =>
      chapter.links[linkIndex].translationWordIds.forEach((id) => translation.add(id)),
    );
  });
  return { source, translation };
}
