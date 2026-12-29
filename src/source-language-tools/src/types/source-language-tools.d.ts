declare module 'source-language-tools' {
  import type { DataProviderDataType, IDataProvider } from '@papi/core';

  /** An Alignment package that SLT can show: one Aligned translation linked to its Source texts */
  export type AlignmentPackageInfo = {
    /** Package id, for example `BSB` */
    id: string;
    /** Full name of the Aligned translation, for example `Berean Standard Bible` */
    name: string;
    /** Short name shown in the interface, for example `BSB+` */
    shortName: string;
    /** BCP 47 code of the Aligned translation's language */
    language: string;
    /** Paratext versification name of the Aligned translation, for example `English` */
    versification: string;
    /** USFM codes of the books in the package */
    books: string[];
    /** Source text of the Old Testament, for example `WLC` */
    sourceTextOt: string;
    /** Source text of the New Testament, for example `SBLGNT` */
    sourceTextNt: string;
    /** Licence of the package, for example `CC BY-SA 4.0` */
    licence: string;
  };

  /** A Hebrew/Aramaic morph or a Greek word of the Source text */
  export type SourceWord = {
    /** Id of the word within its package */
    id: number;
    text: string;
    /** Text after the word: a space, maqaf, punctuation or nothing */
    after: string;
    lemma: string;
    gloss: string;
    /** MACULA morphology code */
    morph: string;
    /** Language of the word: `hbo` (Hebrew), `arc` (Aramaic) or `grc` (Greek) */
    language: string;
    /** Syntactic role used for Role colouring (`v`, `s`, `o` ...) */
    role?: string;
    /** Clause constituent within the book */
    phrase?: number;
    /**
     * SDBH/SDBG meaning used here: a lexical meaning id (15 digits), or lexical/contextual meaning
     * ids joined by `/`
     */
    senseId?: string;
    /** MARBLE word id (14 digits) that identifies this occurrence in the Library */
    marbleWordId?: string;
  };

  /** A word of the Aligned translation */
  export type TranslationWord = {
    /** Id of the word within its package */
    id: number;
    /** Punctuation before the word */
    pre: string;
    text: string;
    /** Punctuation after the word */
    post: string;
    /** Role of the Source text words the word is linked to */
    role?: string;
    /** True where the translation's own word order jumps */
    gap: boolean;
    /** True when no space comes before the word */
    glue: boolean;
    /**
     * True for a word the translators supplied, which the translation marks with braces ({gave});
     * the braces are taken out of `pre` and `post`, and SLT shows the word in italics
     */
    isAdded?: boolean;
    /** Chapter in the Aligned translation's versification */
    chapter: number;
    /** Verse in the Aligned translation's versification */
    verse: number;
  };

  /** A clause line: Source text words with the matching piece of the Aligned translation */
  export type ClauseLine = {
    id: number;
    /** Indentation of an embedded clause */
    depth: number;
    /** A Psalm title shown on the line */
    title?: string;
    source: SourceWord[];
    translation: TranslationWord[];
  };

  /** One verse of the Source text as shown in SLT */
  export type AlignedVerse = {
    id: number;
    /** Chapter in the Source text's versification */
    chapter: number;
    /** Verse in the Source text's versification; empty for translation text without Source text */
    verse: string;
    /** Translation verse numbers on this row where they differ from the Source text's */
    translationLabels: string[];
    /** Section headings of the translation placed before this row */
    headings: string[];
    lines: ClauseLine[];
  };

  /** A Link: Source text words and the translation words that render them */
  export type AlignmentLink = {
    sourceWordIds: number[];
    translationWordIds: number[];
  };

  /** What SLT shows for one chapter of the Aligned translation */
  export type AlignedChapter = {
    packageId: string;
    book: string;
    /** Chapter in the Aligned translation's versification */
    chapter: number;
    /** `hbo` (Hebrew/Aramaic) or `grc` (Greek) */
    sourceLanguage: string;
    /** Name of the Source text, for example `WLC` */
    sourceText: string;
    /** The verses that hold any of the chapter's translation words, in Source text order */
    verses: AlignedVerse[];
    links: AlignmentLink[];
  };

  /** Selects one chapter of one Alignment package */
  export type AlignedChapterSelector = {
    packageId: string;
    /** USFM book code */
    book: string;
    /** Chapter in the Aligned translation's versification */
    chapter: number;
  };

  export type AlignmentDataTypes = {
    /** The installed Alignment packages. The selector is ignored */
    Packages: DataProviderDataType<undefined, AlignmentPackageInfo[], never>;
    /** One chapter of an Alignment package, or `undefined` if the package lacks that book */
    Chapter: DataProviderDataType<AlignedChapterSelector, AlignedChapter | undefined, never>;
  };

  export type IAlignmentDataProvider = IDataProvider<AlignmentDataTypes>;

  /** A word occurrence that SLT hands to the Library when the user clicks a word */
  export type WordOccurrence = {
    /** MARBLE word id of the Source text word (14 digits), when it has one */
    marbleWordId?: string;
    /**
     * SDBH/SDBG meaning used here: a lexical meaning id (15 digits), or lexical/contextual meaning
     * ids joined by `/`
     */
    senseId?: string;
    lemma: string;
    /** `hbo` or `grc` */
    sourceLanguage: string;
    /** USFM book code */
    book: string;
    /** Chapter and verse in the Source text's versification */
    chapter: number;
    verse: string;
  };
}

declare module 'papi-shared-types' {
  import type { IAlignmentDataProvider, WordOccurrence } from 'source-language-tools';

  export interface CommandHandlers {
    /**
     * Opens Source Language Tools, or brings it to the front if it is open.
     *
     * @param editorWebViewId The Scripture editor whose scroll group SLT should follow
     * @returns The id of the SLT web view, or `undefined` if it could not be shown
     */
    'sourceLanguageTools.open': (editorWebViewId?: string) => Promise<string | undefined>;
    /**
     * Shows the Library for a word occurrence that the user clicked in SLT, by handing it to
     * `platformLexicalTools.showWord`.
     */
    'sourceLanguageTools.showWordInLibrary': (occurrence: WordOccurrence) => Promise<void>;
  }

  export interface DataProviders {
    'sourceLanguageTools.alignments': IAlignmentDataProvider;
  }
}
