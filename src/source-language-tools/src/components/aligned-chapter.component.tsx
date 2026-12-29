import { Fragment, memo } from 'react';
import type { CSSProperties, FocusEvent, KeyboardEvent, MouseEvent, ReactNode } from 'react';
import type {
  AlignedChapter,
  AlignedVerse,
  ClauseLine,
  SourceWord,
  TranslationWord,
} from 'source-language-tools';
import type { Focus, Highlight } from '../utils/highlight.utils';
import { isRole } from '../utils/strings.utils';

/** What SLT shows: the Source text only, both side by side, or the Aligned translation only */
export type SltView = 'source' | 'both' | 'translation';

export type HoveredWord = { kind: 'source' | 'translation'; id: number };

export type AlignedChapterProps = {
  chapter: AlignedChapter;
  view: SltView;
  isRoleColouring: boolean;
  highlight: Highlight;
  /** Words to outline: an occurrence picked in the Library, with its Links */
  focus: Focus;
  /** A Source text word's tooltip */
  titleOfSourceWord: (word: SourceWord) => string | undefined;
  /** A translation word's tooltip */
  titleOfTranslationWord: (word: TranslationWord) => string | undefined;
  /** Id of the verse that holds the current reference, if it is in this chapter */
  currentVerseId?: number;
  onHoverWord: (word: HoveredWord | undefined) => void;
  onClickSourceWord: (word: SourceWord, verse: AlignedVerse) => void;
  onClickTranslationWord: (word: TranslationWord, verse: AlignedVerse) => void;
  onClickVerse: (verse: AlignedVerse) => void;
};

function highlightClass(isStrong: boolean, isLight: boolean): string {
  if (isStrong) return ' slt-hl';
  if (isLight) return ' slt-hl2';
  return '';
}

/**
 * The highlight of the space (and any punctuation) between two words: it joins a run of highlighted
 * words into one band, so it is highlighted only when both words are; the lighter of the two wins.
 */
function gapHighlightClass(
  before: number | undefined,
  after: number | undefined,
  strong: Set<number>,
  light: Set<number>,
): string {
  if (before === undefined || after === undefined) return '';
  if (strong.has(before) && strong.has(after)) return ' slt-hl';
  const isLit = (id: number) => strong.has(id) || light.has(id);
  return isLit(before) && isLit(after) ? ' slt-hl2' : '';
}

/**
 * The line under the space (and any punctuation) between two words of the occurrence picked in the
 * Library: drawn only when both words are in it, so the line runs unbroken under the occurrence.
 */
function gapFocusClass(
  before: number | undefined,
  after: number | undefined,
  focused: Set<number>,
): string {
  return before !== undefined && after !== undefined && focused.has(before) && focused.has(after)
    ? ' slt-focus'
    : '';
}

function roleClass(role: string | undefined): string {
  return isRole(role) ? ` slt-r-${role}` : '';
}

/** Activates a word on Enter or Space, so words can be used from the keyboard */
function onWordKeyDown(event: KeyboardEvent<HTMLSpanElement>, activate: () => void): void {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  activate();
}

type LineProps = Omit<
  AlignedChapterProps,
  'chapter' | 'currentVerseId' | 'onClickVerse' | 'isRoleColouring'
> & {
  line: ClauseLine;
  verse: AlignedVerse;
  sourceLanguage: string;
  verseLabel?: ReactNode;
};

function Line({
  line,
  verse,
  view,
  highlight,
  focus,
  titleOfSourceWord,
  titleOfTranslationWord,
  sourceLanguage,
  verseLabel,
  onHoverWord,
  onClickSourceWord,
  onClickTranslationWord,
}: LineProps) {
  const isHebrew = sourceLanguage === 'hbo';
  const style: CSSProperties & { '--slt-depth': number } = { '--slt-depth': line.depth };
  return (
    <div className="slt-line" style={style}>
      {view !== 'translation' && (
        <div
          className={`slt-source ${isHebrew ? 'slt-hebrew' : 'slt-greek'}`}
          dir={isHebrew ? 'rtl' : 'ltr'}
          lang={isHebrew ? 'hbo' : 'grc'}
        >
          {line.source.map((word, index) => (
            <Fragment key={word.id}>
              <span
                role="button"
                tabIndex={0}
                className={`slt-word${roleClass(word.role)}${highlightClass(
                  highlight.strongSource.has(word.id),
                  highlight.lightSource.has(word.id),
                )}${focus.source.has(word.id) ? ' slt-focus' : ''}`}
                title={titleOfSourceWord(word)}
                data-slt-word="source"
                data-slt-word-id={word.id}
                onMouseEnter={() => onHoverWord({ kind: 'source', id: word.id })}
                onFocus={() => onHoverWord({ kind: 'source', id: word.id })}
                onClick={() => onClickSourceWord(word, verse)}
                onKeyDown={(event) => onWordKeyDown(event, () => onClickSourceWord(word, verse))}
              >
                {word.text}
              </span>
              {word.after && (
                <span
                  className={`slt-gap-text${gapHighlightClass(
                    word.id,
                    line.source[index + 1]?.id,
                    highlight.strongSource,
                    highlight.lightSource,
                  )}${gapFocusClass(word.id, line.source[index + 1]?.id, focus.source)}`}
                >
                  {word.after}
                </span>
              )}
            </Fragment>
          ))}
        </div>
      )}
      <div className="slt-ref">{verseLabel}</div>
      {view !== 'source' && (
        <div className="slt-translation">
          {line.title && <span className="slt-title">{line.title} </span>}
          {line.translation.map((word, index) => {
            // A gap (…) marks words left out between these two, so it breaks the band
            const before = word.gap ? undefined : line.translation[index - 1]?.id;
            const gapBefore = `${gapHighlightClass(
              before,
              word.id,
              highlight.strongTranslation,
              highlight.lightTranslation,
            )}${gapFocusClass(before, word.id, focus.translation)}`;
            const next = line.translation[index + 1];
            const after = next && !next.gap ? next.id : undefined;
            const gapAfter = `${gapHighlightClass(
              word.id,
              after,
              highlight.strongTranslation,
              highlight.lightTranslation,
            )}${gapFocusClass(word.id, after, focus.translation)}`;
            return (
              <Fragment key={word.id}>
                {index > 0 && !word.glue && <span className={`slt-gap-text${gapBefore}`}> </span>}
                {word.gap && <span className="slt-gap">… </span>}
                {word.pre && <span className={`slt-gap-text${gapBefore}`}>{word.pre}</span>}
                <span
                  role="button"
                  tabIndex={0}
                  className={`slt-word${roleClass(word.role)}${highlightClass(
                    highlight.strongTranslation.has(word.id),
                    highlight.lightTranslation.has(word.id),
                  )}${focus.translation.has(word.id) ? ' slt-focus' : ''}${
                    word.isAdded ? ' slt-added' : ''
                  }`}
                  title={titleOfTranslationWord(word)}
                  data-slt-word="translation"
                  data-slt-word-id={word.id}
                  onMouseEnter={() => onHoverWord({ kind: 'translation', id: word.id })}
                  onFocus={() => onHoverWord({ kind: 'translation', id: word.id })}
                  onClick={() => onClickTranslationWord(word, verse)}
                  onKeyDown={(event) =>
                    onWordKeyDown(event, () => onClickTranslationWord(word, verse))
                  }
                >
                  {word.text}
                </span>
                {word.post && <span className={`slt-gap-text${gapAfter}`}>{word.post}</span>}
              </Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * One chapter of an Aligned translation beside its Source text, cut into clause lines. Each Source
 * text line is aligned to the middle of the page, with the matching piece of the translation beside
 * it, as in the Alignment tool.
 */
export const AlignedChapterView = memo(function AlignedChapterView({
  chapter,
  currentVerseId,
  onClickVerse,
  isRoleColouring,
  ...lineProps
}: AlignedChapterProps) {
  const { view } = lineProps;
  return (
    <div
      className={`slt-chapter slt-view-${view}${isRoleColouring ? ' slt-role-colouring' : ''}`}
      onMouseLeave={() => lineProps.onHoverWord(undefined)}
      onBlur={(event: FocusEvent<HTMLDivElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget)) lineProps.onHoverWord(undefined);
      }}
    >
      {chapter.verses.map((verse) => {
        const verseLabel = verse.verse ? (
          <button
            type="button"
            className="slt-verse-number"
            onClick={(event: MouseEvent) => {
              event.stopPropagation();
              onClickVerse(verse);
            }}
          >
            {verse.chapter === chapter.chapter ? verse.verse : `${verse.chapter}:${verse.verse}`}
            {verse.translationLabels.length > 0 && (
              <span className="slt-translation-label">{verse.translationLabels.join(', ')}</span>
            )}
          </button>
        ) : undefined;
        return (
          <section
            key={verse.id}
            className={`slt-verse${verse.id === currentVerseId ? ' slt-current' : ''}`}
            data-verse-id={verse.id}
          >
            {view !== 'source' &&
              verse.headings.map((heading) => (
                <div key={heading} className="slt-line slt-heading-line">
                  <div className="slt-ref" />
                  <h3 className="slt-heading">{heading}</h3>
                </div>
              ))}
            {verse.lines.map((line, index) => (
              <Line
                key={line.id}
                line={line}
                verse={verse}
                sourceLanguage={chapter.sourceLanguage}
                verseLabel={index === 0 ? verseLabel : undefined}
                {...lineProps}
              />
            ))}
          </section>
        );
      })}
    </div>
  );
});
