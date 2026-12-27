import { useCallback, useMemo, useState } from 'react';
import papi, { logger } from '@papi/frontend';
import { useData, useLocalizedStrings, useSetting } from '@papi/frontend/react';
import type { WebViewProps } from '@papi/core';
import { getErrorMessage, isPlatformError } from 'platform-bible-utils';
import { useViewVisibility } from 'platform-bible-react';
import type {
  AlignedChapter,
  AlignedChapterSelector,
  AlignedVerse,
  SourceWord,
  TranslationWord,
} from 'source-language-tools';
import { SltState, SourceLanguageTools } from './components/source-language-tools.component';
import type { SltView } from './components/aligned-chapter.component';
import { SLT_STRING_KEYS } from './utils/strings.utils';
import { goToScrRefInVersification, useScrRefInVersification } from './utils/versification.utils';
import { pickLinkedSourceWord } from './utils/linked-source-word.utils';

const NO_PACKAGES: never[] = [];
const NO_WORDS: string[] = [];

/** The verse of the chapter that holds a reference in the Aligned translation's versification */
function findVerseId(chapter: AlignedChapter, chapterNum: number, verseNum: number) {
  const byTranslation = chapter.verses.find((verse) =>
    verse.lines.some((line) =>
      line.translation.some((word) => word.chapter === chapterNum && word.verse === verseNum),
    ),
  );
  if (byTranslation) return byTranslation.id;
  return chapter.verses.find(
    (verse) => verse.chapter === chapterNum && verse.verse === String(verseNum),
  )?.id;
}

/** The reference of a verse row in the Aligned translation's versification */
function translationReference(verse: AlignedVerse): { chapterNum: number; verseNum: number } {
  const firstWord = verse.lines.flatMap((line) => line.translation)[0];
  if (firstWord) return { chapterNum: firstWord.chapter, verseNum: firstWord.verse };
  return { chapterNum: verse.chapter, verseNum: Number.parseInt(verse.verse, 10) || 1 };
}

globalThis.webViewComponent = function SourceLanguageToolsWebView({
  useWebViewState,
  useWebViewScrollGroupScrRef,
}: WebViewProps) {
  const [localizedStrings] = useLocalizedStrings(useMemo(() => SLT_STRING_KEYS, []));
  const [scrRef, setScrRef, scrollGroupId, , sourceProjectId] = useWebViewScrollGroupScrRef();
  const isViewVisible = useViewVisibility();

  // Until the user picks a view, Simple mode shows the Aligned translation only, so as not to
  // intimidate, and Power mode shows the Source text beside it. It follows a change of mode.
  const [interfaceModePossiblyError] = useSetting('platform.interfaceMode', 'simple');
  const isPowerMode =
    !isPlatformError(interfaceModePossiblyError) && interfaceModePossiblyError === 'power';
  const [chosenView, setView] = useWebViewState<SltView | undefined>('view', undefined);
  const view: SltView = chosenView ?? (isPowerMode ? 'both' : 'translation');
  const [storedPackageId, setStoredPackageId] = useWebViewState<string>('packageId', 'BSB');
  const [isRoleColouring, setIsRoleColouring] = useWebViewState('isRoleColouring', true);
  const [isLegendShown, setIsLegendShown] = useWebViewState('isLegendShown', true);

  const [packagesPossiblyError, , isLoadingPackages] = useData(
    'sourceLanguageTools.alignments',
  ).Packages(undefined, NO_PACKAGES);
  const packages = isPlatformError(packagesPossiblyError) ? NO_PACKAGES : packagesPossiblyError;
  const selectedPackageId = packages.some(({ id }) => id === storedPackageId)
    ? storedPackageId
    : packages[0]?.id;

  // The scroll group's verse in the Aligned translation's versification, which the package's
  // translation rows use (English Malachi 4:1 is 3:19 in a translation that follows the Hebrew).
  // Until the first conversion arrives, the numbers are used as they are.
  const translationVersification = packages.find(
    ({ id }) => id === selectedPackageId,
  )?.versification;
  const translationScrRef =
    useScrRefInVersification(scrRef, sourceProjectId, translationVersification) ?? scrRef;
  const { book, chapterNum } = translationScrRef;
  const selector = useMemo<AlignedChapterSelector | undefined>(
    () =>
      selectedPackageId ? { packageId: selectedPackageId, book, chapter: chapterNum } : undefined,
    [selectedPackageId, book, chapterNum],
  );
  const [chapterPossiblyError, , isLoadingChapter] = useData(
    selector ? 'sourceLanguageTools.alignments' : undefined,
  ).Chapter(selector ?? { packageId: '', book, chapter: chapterNum }, undefined);

  const state: SltState = useMemo(() => {
    if (isLoadingPackages && packages.length === 0) return { kind: 'loading' };
    if (packages.length === 0) return { kind: 'noPackages' };
    if (isPlatformError(chapterPossiblyError))
      return { kind: 'error', message: chapterPossiblyError.message };
    if (isLoadingChapter && !chapterPossiblyError) return { kind: 'loading' };
    if (!chapterPossiblyError) return { kind: 'bookNotInPackage' };
    return { kind: 'chapter', chapter: chapterPossiblyError };
  }, [isLoadingPackages, packages.length, chapterPossiblyError, isLoadingChapter]);

  // The words of the occurrence most recently picked in the Library. Clicking a word here hands a
  // new word to the Library, so it puts that outline away until the next pick. Hidden case: this is
  // data, not layout, so it is up to date when the tab is shown again.
  const [focusedWordsPossiblyError] = useData('platformLexicalTools.library').FocusedWords(
    undefined,
    undefined,
  );
  const focusedWords = isPlatformError(focusedWordsPossiblyError)
    ? undefined
    : focusedWordsPossiblyError;
  const [dismissedFocusNumber, setDismissedFocusNumber] = useState(0);
  const focusedMarbleWordIds =
    focusedWords && focusedWords.requestNumber > dismissedFocusNumber
      ? focusedWords.marbleWordIds
      : NO_WORDS;
  const focusNumber = focusedWords?.requestNumber ?? 0;

  const chapter = state.kind === 'chapter' ? state.chapter : undefined;
  const currentVerseId = useMemo(
    () => chapter && findVerseId(chapter, chapterNum, translationScrRef.verseNum),
    [chapter, chapterNum, translationScrRef.verseNum],
  );

  // A verse row is numbered in the Aligned translation's versification; it goes to the scroll group
  // in the numbering of the project that set the group's reference.
  const onClickVerse = useCallback(
    (verse: AlignedVerse) => {
      const reference = translationReference(verse);
      goToScrRefInVersification(
        { book, chapterNum: reference.chapterNum, verseNum: reference.verseNum },
        translationVersification,
        scrollGroupId,
        sourceProjectId,
        setScrRef,
      ).catch((e) =>
        logger.warn(`Source Language Tools: could not go to the verse: ${getErrorMessage(e)}`),
      );
    },
    [book, translationVersification, scrollGroupId, sourceProjectId, setScrRef],
  );

  const showInLibrary = useCallback(
    (word: SourceWord, verse: AlignedVerse) => {
      if (!chapter) return;
      setDismissedFocusNumber(focusNumber);
      // The word's verse becomes the current verse, as a click on its number would make it
      if (verse.id !== currentVerseId) onClickVerse(verse);
      papi.commands
        .sendCommand('sourceLanguageTools.showWordInLibrary', {
          marbleWordId: word.marbleWordId,
          senseId: word.senseId,
          lemma: word.lemma,
          sourceLanguage: chapter.sourceLanguage,
          book: chapter.book,
          chapter: verse.chapter,
          verse: verse.verse,
        })
        .catch((e) => logger.warn(`Could not show the word in the Library: ${getErrorMessage(e)}`));
    },
    [chapter, focusNumber, currentVerseId, onClickVerse],
  );

  const onClickTranslationWord = useCallback(
    (word: TranslationWord, verse: AlignedVerse) => {
      if (!chapter) return;
      const link = chapter.links.find((candidate) =>
        candidate.translationWordIds.includes(word.id),
      );
      // A word without a Link has nothing to show in the Library, but its verse still becomes the
      // current verse
      if (!link) {
        if (verse.id !== currentVerseId) onClickVerse(verse);
        return;
      }
      const sourceWord = pickLinkedSourceWord(
        word.text,
        verse.lines
          .flatMap((line) => line.source)
          .filter((candidate) => link.sourceWordIds.includes(candidate.id)),
      );
      if (sourceWord) showInLibrary(sourceWord, verse);
    },
    [chapter, showInLibrary, currentVerseId, onClickVerse],
  );

  return (
    <SourceLanguageTools
      localizedStrings={localizedStrings}
      packages={packages}
      selectedPackageId={selectedPackageId}
      onSelectPackage={setStoredPackageId}
      state={state}
      view={view}
      onChangeView={setView}
      isRoleColouring={isRoleColouring}
      onChangeRoleColouring={setIsRoleColouring}
      isLegendShown={isLegendShown}
      onChangeLegendShown={setIsLegendShown}
      currentVerseId={currentVerseId}
      isViewVisible={isViewVisible}
      focusedMarbleWordIds={focusedMarbleWordIds}
      onClickSourceWord={showInLibrary}
      onClickTranslationWord={onClickTranslationWord}
      onClickVerse={onClickVerse}
    />
  );
};
