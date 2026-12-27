import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import {
  Button,
  ContentZoomRoot,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Spinner,
  ToggleGroup,
  ToggleGroupItem,
} from 'platform-bible-react';
import { BookOpen, EllipsisVertical, X } from 'lucide-react';
import type {
  AlignedChapter,
  AlignedVerse,
  AlignmentPackageInfo,
  SourceWord,
  TranslationWord,
} from 'source-language-tools';
import { AlignedChapterView, HoveredWord, SltView } from './aligned-chapter.component';
import {
  buildHighlightIndex,
  computeFocus,
  computeHighlight,
  NO_FOCUS,
  NO_HIGHLIGHT,
} from '../utils/highlight.utils';
import {
  buildWordLocations,
  copyTextsWithoutAccents,
  CopyTexts,
  getCopyTexts,
  WordAtPointer,
} from '../utils/copy-text.utils';
import { getRoleNames, ROLES, roleKey, SltLocalizedStrings } from '../utils/strings.utils';
import { sourceWordTitle, translationWordTitle } from '../utils/word-title.utils';

export type SltState =
  | { kind: 'loading' }
  | { kind: 'noPackages' }
  | { kind: 'bookNotInPackage' }
  | { kind: 'error'; message: string }
  | { kind: 'chapter'; chapter: AlignedChapter };

export type SourceLanguageToolsProps = {
  localizedStrings: SltLocalizedStrings;
  packages: AlignmentPackageInfo[];
  selectedPackageId?: string;
  onSelectPackage: (packageId: string) => void;
  state: SltState;
  view: SltView;
  onChangeView: (view: SltView) => void;
  isRoleColouring: boolean;
  onChangeRoleColouring: (isRoleColouring: boolean) => void;
  isLegendShown: boolean;
  onChangeLegendShown: (isLegendShown: boolean) => void;
  /** Id of the verse that holds the current reference */
  currentVerseId?: number;
  /** True while the web view's tab is shown, so scrolling to the current verse can take effect */
  isViewVisible: boolean;
  /** MARBLE word ids of the words to outline: the occurrence most recently picked in the Library */
  focusedMarbleWordIds: readonly string[];
  onClickSourceWord: (word: SourceWord, verse: AlignedVerse) => void;
  onClickTranslationWord: (word: TranslationWord, verse: AlignedVerse) => void;
  onClickVerse: (verse: AlignedVerse) => void;
};

function RoleLegend({
  localizedStrings,
  onHide,
}: {
  localizedStrings: SltLocalizedStrings;
  onHide: () => void;
}) {
  return (
    <div className="slt-legend slt-role-colouring tw:flex tw:flex-wrap tw:items-center tw:gap-x-3 tw:gap-y-1 tw:border-b tw:px-2 tw:py-1 tw:text-xs">
      <span className="tw:text-muted-foreground">
        {localizedStrings['%sourceLanguageTools_legend_title%']}
      </span>
      {ROLES.map((role) => (
        <span key={role} className={`slt-word slt-r-${role}`}>
          {localizedStrings[roleKey(role)]}
        </span>
      ))}
      <Button
        variant="ghost"
        size="icon"
        className="tw:ms-auto tw:h-6 tw:w-6"
        aria-label={localizedStrings['%sourceLanguageTools_legend_hide%']}
        title={localizedStrings['%sourceLanguageTools_legend_hide%']}
        onClick={onHide}
      >
        <X className="tw:h-3 tw:w-3" />
      </Button>
    </div>
  );
}

/**
 * Source Language Tools: the Source text clause by clause beside an Aligned translation. Hovering a
 * word lights up the words it is Linked to, and (lighter) the other words of the chapter with the
 * same lemma. Clicking a word hands it to the Library. The words of an occurrence picked in the
 * Library are outlined, with their Links.
 */
export function SourceLanguageTools({
  localizedStrings,
  packages,
  selectedPackageId,
  onSelectPackage,
  state,
  view,
  onChangeView,
  isRoleColouring,
  onChangeRoleColouring,
  isLegendShown,
  onChangeLegendShown,
  currentVerseId,
  isViewVisible,
  focusedMarbleWordIds,
  onClickSourceWord,
  onClickTranslationWord,
  onClickVerse,
}: SourceLanguageToolsProps) {
  const [hovered, setHovered] = useState<HoveredWord | undefined>(undefined);
  const [isCopyrightOpen, setIsCopyrightOpen] = useState(false);
  // React's ref API requires null as the initial value
  // eslint-disable-next-line no-null/no-null
  const scrollRef = useRef<HTMLDivElement>(null);

  const chapter = state.kind === 'chapter' ? state.chapter : undefined;
  const highlightIndex = useMemo(() => chapter && buildHighlightIndex(chapter), [chapter]);
  const highlight = useMemo(
    () =>
      chapter && highlightIndex && hovered
        ? computeHighlight(chapter, highlightIndex, hovered)
        : NO_HIGHLIGHT,
    [chapter, highlightIndex, hovered],
  );
  const focus = useMemo(
    () =>
      chapter && highlightIndex
        ? computeFocus(chapter, highlightIndex, focusedMarbleWordIds)
        : NO_FOCUS,
    [chapter, highlightIndex, focusedMarbleWordIds],
  );
  useEffect(() => setHovered(undefined), [chapter]);

  // A verse clicked here is already in view: becoming the current verse must not scroll it away
  // from under the pointer
  const clickedVerseIdRef = useRef<number | undefined>(undefined);
  const clickSourceWord = useCallback(
    (word: SourceWord, verse: AlignedVerse) => {
      clickedVerseIdRef.current = verse.id;
      onClickSourceWord(word, verse);
    },
    [onClickSourceWord],
  );
  const clickTranslationWord = useCallback(
    (word: TranslationWord, verse: AlignedVerse) => {
      clickedVerseIdRef.current = verse.id;
      onClickTranslationWord(word, verse);
    },
    [onClickTranslationWord],
  );
  const clickVerse = useCallback(
    (verse: AlignedVerse) => {
      clickedVerseIdRef.current = verse.id;
      onClickVerse(verse);
    },
    [onClickVerse],
  );

  // Bring the current verse into view when the reference or the chapter changes, unless it was
  // clicked here. Hidden case: scrolling does nothing in a hidden tab, so the effect also runs when
  // the tab is shown again.
  useEffect(() => {
    if (!isViewVisible || currentVerseId === undefined) return;
    const wasClicked = clickedVerseIdRef.current === currentVerseId;
    clickedVerseIdRef.current = undefined;
    if (wasClicked) return;
    const element = scrollRef.current?.querySelector(`[data-verse-id="${currentVerseId}"]`);
    element?.scrollIntoView({ block: 'start' });
  }, [currentVerseId, chapter, view, isViewVisible]);

  const selectedPackage = packages.find(
    (alignmentPackage) => alignmentPackage.id === selectedPackageId,
  );
  const translationLabel = selectedPackage?.shortName ?? '';

  const roleNames = useMemo(() => getRoleNames(localizedStrings), [localizedStrings]);
  const titleOfSourceWord = useCallback(
    (word: SourceWord) => sourceWordTitle(word, roleNames, localizedStrings),
    [roleNames, localizedStrings],
  );
  const titleOfTranslationWord = useCallback(
    (word: TranslationWord) =>
      chapter && highlightIndex
        ? translationWordTitle(word, chapter, highlightIndex, roleNames, localizedStrings)
        : undefined,
    [chapter, highlightIndex, roleNames, localizedStrings],
  );

  const onHoverWord = useCallback((word: HoveredWord | undefined) => setHovered(word), []);

  // The word a right-click opened the menu on. A right-click anywhere else opens no menu.
  const wordLocations = useMemo(() => chapter && buildWordLocations(chapter), [chapter]);
  const [menuWord, setMenuWord] = useState<WordAtPointer | undefined>(undefined);
  const onContextMenu = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      const target = event.target instanceof Element ? event.target : undefined;
      const element = target?.closest<HTMLElement>('[data-slt-word]');
      const id = Number(element?.dataset.sltWordId);
      const kind = element?.dataset.sltWord;
      const source = kind === 'source' ? wordLocations?.source.get(id) : undefined;
      const translation = kind === 'translation' ? wordLocations?.translation.get(id) : undefined;
      if (source) setMenuWord({ kind: 'source', ...source });
      else if (translation) setMenuWord({ kind: 'translation', ...translation });
      else event.preventDefault();
    },
    [wordLocations],
  );
  const copyTexts: CopyTexts | undefined = useMemo(
    () =>
      menuWord && chapter && highlightIndex
        ? getCopyTexts(menuWord, chapter, highlightIndex)
        : undefined,
    [menuWord, chapter, highlightIndex],
  );
  const lookUpMenuWord = () => {
    if (menuWord?.kind === 'source') clickSourceWord(menuWord.word, menuWord.verse);
    else if (menuWord) clickTranslationWord(menuWord.word, menuWord.verse);
  };
  const copy = (text: string | undefined) => {
    if (text) navigator.clipboard.writeText(text).catch(() => {});
  };
  // The four levels Copy offers, for the texts as shown or without their accents
  const copyItems = (texts: CopyTexts | undefined) => (
    <>
      <ContextMenuItem onSelect={() => copy(texts?.word)}>
        {localizedStrings['%sourceLanguageTools_wordMenu_copyWord%']}
      </ContextMenuItem>
      <ContextMenuItem disabled={!texts?.phrase} onSelect={() => copy(texts?.phrase)}>
        {localizedStrings['%sourceLanguageTools_wordMenu_copyPhrase%']}
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => copy(texts?.clause)}>
        {localizedStrings['%sourceLanguageTools_wordMenu_copyClause%']}
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => copy(texts?.verse)}>
        {localizedStrings['%sourceLanguageTools_wordMenu_copyVerse%']}
      </ContextMenuItem>
    </>
  );

  let body: ReactNode;
  switch (state.kind) {
    case 'loading':
      body = (
        <div className="tw:flex tw:items-center tw:gap-2 tw:p-4 tw:text-muted-foreground">
          <Spinner className="tw:h-4 tw:w-4" />
          {localizedStrings['%sourceLanguageTools_loading%']}
        </div>
      );
      break;
    case 'noPackages':
      body = (
        <p className="tw:p-4 tw:text-muted-foreground">
          {localizedStrings['%sourceLanguageTools_noPackages%']}
        </p>
      );
      break;
    case 'bookNotInPackage':
      body = (
        <p className="tw:p-4 tw:text-muted-foreground">
          {localizedStrings['%sourceLanguageTools_bookNotInPackage%']}
        </p>
      );
      break;
    case 'error':
      body = (
        <p className="tw:p-4 tw:text-destructive">
          {localizedStrings['%sourceLanguageTools_error%']} {state.message}
        </p>
      );
      break;
    default:
      body = (
        <ContentZoomRoot>
          <ContextMenu>
            {/* Text stays selectable: the trigger would otherwise turn selection off */}
            <ContextMenuTrigger asChild className="tw:select-text" onContextMenu={onContextMenu}>
              <div>
                <AlignedChapterView
                  chapter={state.chapter}
                  view={view}
                  isRoleColouring={isRoleColouring}
                  highlight={highlight}
                  focus={focus}
                  titleOfSourceWord={titleOfSourceWord}
                  titleOfTranslationWord={titleOfTranslationWord}
                  currentVerseId={currentVerseId}
                  onHoverWord={onHoverWord}
                  onClickSourceWord={clickSourceWord}
                  onClickTranslationWord={clickTranslationWord}
                  onClickVerse={clickVerse}
                />
              </div>
            </ContextMenuTrigger>
            <ContextMenuContent>
              <ContextMenuItem onSelect={lookUpMenuWord}>
                {localizedStrings['%sourceLanguageTools_wordMenu_lookUp%']}
              </ContextMenuItem>
              <ContextMenuSub>
                <ContextMenuSubTrigger>
                  {localizedStrings['%sourceLanguageTools_wordMenu_copy%']}
                </ContextMenuSubTrigger>
                <ContextMenuSubContent>{copyItems(copyTexts)}</ContextMenuSubContent>
              </ContextMenuSub>
              {/* Only the Hebrew Source text has accents to leave out; a translation's are its spelling */}
              {menuWord?.kind === 'source' && chapter?.sourceLanguage === 'hbo' && (
                <ContextMenuSub>
                  <ContextMenuSubTrigger>
                    {localizedStrings['%sourceLanguageTools_wordMenu_copyWithoutAccents%']}
                  </ContextMenuSubTrigger>
                  <ContextMenuSubContent>
                    {copyItems(copyTexts && copyTextsWithoutAccents(copyTexts))}
                  </ContextMenuSubContent>
                </ContextMenuSub>
              )}
            </ContextMenuContent>
          </ContextMenu>
        </ContentZoomRoot>
      );
  }

  return (
    // The full height of the web view, so the toolbar and legend stay put and only the text scrolls
    <div className="tw:flex tw:h-screen tw:flex-col tw:bg-background tw:text-foreground">
      <div className="tw:flex tw:items-center tw:gap-2 tw:border-b tw:px-2 tw:py-1">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={view}
          aria-label={localizedStrings['%sourceLanguageTools_view_label%']}
          onValueChange={(next: string) => {
            if (next === 'source' || next === 'both' || next === 'translation') onChangeView(next);
          }}
        >
          <ToggleGroupItem value="source">
            {localizedStrings['%sourceLanguageTools_view_source%']}
          </ToggleGroupItem>
          <ToggleGroupItem value="both">
            {localizedStrings['%sourceLanguageTools_view_both%']}
          </ToggleGroupItem>
          <ToggleGroupItem value="translation" disabled={!selectedPackage}>
            {translationLabel || '…'}
          </ToggleGroupItem>
        </ToggleGroup>

        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={isRoleColouring ? 'roles' : 'plain'}
          aria-label={localizedStrings['%sourceLanguageTools_colouring_label%']}
          onValueChange={(next: string) => {
            if (next === 'roles' || next === 'plain') onChangeRoleColouring(next === 'roles');
          }}
        >
          <ToggleGroupItem value="plain">
            {localizedStrings['%sourceLanguageTools_colouring_plain%']}
          </ToggleGroupItem>
          <ToggleGroupItem value="roles">
            {localizedStrings['%sourceLanguageTools_colouring_roles%']}
          </ToggleGroupItem>
        </ToggleGroup>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="tw:gap-1">
              <BookOpen className="tw:h-4 tw:w-4" />
              {localizedStrings['%sourceLanguageTools_chooseTexts%']}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuLabel>
              {localizedStrings['%sourceLanguageTools_chooseTexts_alignedTranslation%']}
            </DropdownMenuLabel>
            <DropdownMenuRadioGroup value={selectedPackageId} onValueChange={onSelectPackage}>
              {packages.map((alignmentPackage) => (
                <DropdownMenuRadioItem key={alignmentPackage.id} value={alignmentPackage.id}>
                  {alignmentPackage.shortName} · {alignmentPackage.name}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            {/* TODO: install the Alignment packages the user is entitled to */}
            <DropdownMenuItem disabled>
              {localizedStrings['%sourceLanguageTools_chooseTexts_moreResources%']}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="tw:ms-auto tw:h-8 tw:w-8"
              aria-label={localizedStrings['%sourceLanguageTools_viewOptions%']}
              title={localizedStrings['%sourceLanguageTools_viewOptions%']}
            >
              <EllipsisVertical className="tw:h-4 tw:w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuCheckboxItem
              checked={isLegendShown}
              disabled={!isRoleColouring}
              onCheckedChange={(checked: boolean) => onChangeLegendShown(checked)}
            >
              {localizedStrings['%sourceLanguageTools_viewOptions_showLegend%']}
            </DropdownMenuCheckboxItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setIsCopyrightOpen(true)}>
              {localizedStrings['%sourceLanguageTools_viewOptions_copyright%']}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {isRoleColouring && isLegendShown && (
        <RoleLegend localizedStrings={localizedStrings} onHide={() => onChangeLegendShown(false)} />
      )}

      <div ref={scrollRef} className="tw:min-h-0 tw:flex-1 tw:overflow-y-auto">
        {body}
      </div>

      <Dialog open={isCopyrightOpen} onOpenChange={setIsCopyrightOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{localizedStrings['%sourceLanguageTools_copyright_title%']}</DialogTitle>
            <DialogDescription asChild>
              <div className="tw:space-y-2">
                {selectedPackage && (
                  <>
                    <p>
                      {selectedPackage.name} ({selectedPackage.shortName}):{' '}
                      {localizedStrings['%sourceLanguageTools_copyright_licence%']}{' '}
                      {selectedPackage.licence}
                    </p>
                    <p>
                      {localizedStrings['%sourceLanguageTools_copyright_sourceTexts%']}{' '}
                      {[selectedPackage.sourceTextOt, selectedPackage.sourceTextNt]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  </>
                )}
              </div>
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </div>
  );
}
