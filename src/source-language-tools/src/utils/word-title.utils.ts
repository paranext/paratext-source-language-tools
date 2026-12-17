import type { AlignedChapter, SourceWord, TranslationWord } from 'source-language-tools';
import type { HighlightIndex } from './highlight.utils';
import { describeForm } from './morphology.utils';
import { isRole, type Role, type SltLocalizedStrings } from './strings.utils';

/*
 * A word's tooltip. "verb" names both a part of speech and a syntactic role, so the analysis line
 * starts with the part of speech ("Verb: Qal perf 3ms") and the role line says it is a role
 * ("Role: verb").
 */

const ROLE_LINE_KEY = '%sourceLanguageTools_roleLine%';

function roleLine(
  role: string | undefined,
  roleNames: Readonly<Record<Role, string>>,
  localizedStrings: SltLocalizedStrings,
): string | undefined {
  if (!isRole(role)) return undefined;
  const template = localizedStrings[ROLE_LINE_KEY] ?? '{role}';
  return template.replace('{role}', roleNames[role]);
}

/** The lemma with its gloss, then the form in words */
function sourceWordLines(word: SourceWord, localizedStrings: SltLocalizedStrings): string[] {
  const form = describeForm(word, localizedStrings);
  return [word.gloss ? `${word.lemma} · ${word.gloss}` : word.lemma, ...(form ? [form] : [])];
}

function joinLines(lines: (string | undefined)[]): string | undefined {
  const shown = lines.filter((line) => line !== undefined && line !== '');
  return shown.length > 0 ? shown.join('\n') : undefined;
}

export function sourceWordTitle(
  word: SourceWord,
  roleNames: Readonly<Record<Role, string>>,
  localizedStrings: SltLocalizedStrings,
): string | undefined {
  return joinLines([
    ...sourceWordLines(word, localizedStrings),
    roleLine(word.role, roleNames, localizedStrings),
  ]);
}

/**
 * A translation word's tooltip: each Source text word it is linked to, in text order, then the
 * role. This is how the analysis is reached when only the Aligned translation is shown, which is
 * where Simple mode starts.
 */
export function translationWordTitle(
  word: TranslationWord,
  chapter: AlignedChapter,
  index: HighlightIndex,
  roleNames: Readonly<Record<Role, string>>,
  localizedStrings: SltLocalizedStrings,
): string | undefined {
  const sourceIds = new Set(
    (index.linksByTranslation.get(word.id) ?? []).flatMap(
      (linkIndex) => chapter.links[linkIndex].sourceWordIds,
    ),
  );
  // Source word ids follow the text order
  const lines = [...sourceIds]
    .sort((a, b) => a - b)
    .flatMap((id) => {
      const sourceWord = index.sourceWords.get(id);
      return sourceWord ? sourceWordLines(sourceWord, localizedStrings) : [];
    });
  return joinLines([...lines, roleLine(word.role, roleNames, localizedStrings)]);
}
