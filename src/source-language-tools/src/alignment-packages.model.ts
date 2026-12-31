import papi, { logger } from '@papi/backend';
import type { SqlOutputRow, SqlValue } from '@papi/core';
import { getErrorMessage } from 'platform-bible-utils';
import type {
  AlignedChapter,
  AlignedChapterSelector,
  AlignedVerse,
  AlignmentLink,
  AlignmentPackageInfo,
  ClauseLine,
  SourceWord,
  TranslationWord,
} from 'source-language-tools';
import { markAddedWords } from './utils/added-words.utils';

/**
 * Aligned translations SLT looks for, in the order its picker lists them. Each has one Alignment
 * package per Source text, `assets/packages/<ID>/<ID>.<SOURCE>.alignment.sqlite`, put there by `npm
 * run install-packages`. A package that is not installed is skipped.
 */
export const KNOWN_PACKAGE_IDS = ['BSB', 'WEB', 'LSG', 'ASVD', 'ONAV', 'SCB'];

/**
 * Source texts SLT looks for. Each is `assets/packages/<SOURCE>/<SOURCE>.source.sqlite`, shared by
 * every Aligned translation aligned to it.
 */
export const KNOWN_SOURCE_TEXT_IDS = ['WLC', 'SBLGNT'];

/** The Alignment package format this code reads (`package_info.format_version`) */
const SUPPORTED_ALIGNMENT_FORMAT_VERSION = 2;
/** The Source text package format this code reads */
const SUPPORTED_SOURCE_FORMAT_VERSION = 1;

const PACKAGES_URI = 'papi-extension://sourceLanguageTools/assets/packages';

function alignmentPackageUri(id: string, sourceTextId: string): string {
  return `${PACKAGES_URI}/${id}/${id}.${sourceTextId}.alignment.sqlite`;
}

function sourcePackageUri(sourceTextId: string): string {
  return `${PACKAGES_URI}/${sourceTextId}/${sourceTextId}.source.sqlite`;
}

/** True for SQL NULL (which arrives as `null`) and for a missing column */
function isMissing(value: SqlValue): value is undefined {
  return typeof value !== 'string' && typeof value !== 'number';
}

function asString(value: SqlValue): string {
  return isMissing(value) ? '' : String(value);
}

function asOptionalString(value: SqlValue): string | undefined {
  return isMissing(value) || value === '' ? undefined : String(value);
}

function asNumber(value: SqlValue): number {
  return isMissing(value) ? 0 : Number(value);
}

function asOptionalNumber(value: SqlValue): number | undefined {
  return isMissing(value) ? undefined : Number(value);
}

function asStringArray(value: SqlValue): string[] {
  if (typeof value !== 'string' || !value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

/**
 * The verses shown for one chapter of the Aligned translation: every verse that holds one of its
 * words, plus the untranslated Source text verses of the same chapter number. A verse belongs to
 * one chapter only, the translation's, where the versifications differ (Malachi 4:1-6 in English is
 * Malachi 3:19-24 in the WLC).
 */
const CHAPTER_VERSES_CTE = `
WITH chapter_verses AS (
  SELECT l.verse_id FROM translation_tokens t JOIN lines l ON l.line_id = t.line_id
  WHERE t.book = $book AND t.chapter = $chapter
  UNION
  SELECT v.verse_id FROM verses v WHERE v.book = $book AND v.chapter = $chapter
    AND NOT EXISTS (SELECT 1 FROM lines l JOIN translation_tokens t ON t.line_id = l.line_id
      WHERE l.verse_id = v.verse_id)
)`;

/** An open Alignment package: one Aligned translation against one Source text */
type OpenAlignment = {
  nonce: string;
  sourceTextId: string;
  testament: string;
  books: string[];
  hasOwnGlosses: boolean;
};

/** An Aligned translation with its open Alignment packages */
type OpenTranslation = { info: AlignmentPackageInfo; alignments: OpenAlignment[] };

/** An open Source text package */
type OpenSourceText = { nonce: string };

/** Reads package_info into a map, and checks its format and format version */
async function readPackageInfo(
  nonce: string,
  format: string,
  supportedVersion: number,
): Promise<Map<string, string>> {
  const rows = await papi.database.select(nonce, 'SELECT key, value FROM package_info');
  const values = new Map(rows.map((row) => [asString(row.key), asString(row.value)]));
  if (values.get('format') !== format)
    throw new Error(`not a ${format} package (format ${values.get('format')})`);
  const formatVersion = Number(values.get('format_version'));
  if (formatVersion !== supportedVersion)
    throw new Error(
      `format version ${formatVersion}, but this version of SLT reads ${supportedVersion}`,
    );
  return values;
}

/** Opens a read-only database, or returns undefined when the file is not installed */
async function openIfInstalled(uri: string): Promise<string | undefined> {
  try {
    return await papi.database.openDatabase(uri, { readOnly: true });
  } catch {
    return undefined;
  }
}

/**
 * Opens the installed Source text and Alignment packages and reads chapters from them. An Alignment
 * package holds the clause skeleton, the translation's words and the Links, and names Source text
 * words by MACULA id; the words themselves come from the Source text package (ADR 0004).
 */
export class AlignmentPackages {
  #translations = new Map<string, OpenTranslation>();

  #sourceTexts = new Map<string, OpenSourceText>();

  /** Per Alignment package and book: whether it was built against the installed Source text */
  #bookMatches = new Map<string, Promise<boolean>>();

  /** Opens every installed package. Packages that are missing or unreadable are skipped. */
  async open(): Promise<void> {
    await Promise.all(KNOWN_SOURCE_TEXT_IDS.map((id) => this.#openSourceText(id)));
    await Promise.all(KNOWN_PACKAGE_IDS.map((id) => this.#openTranslation(id)));
    logger.info(
      `Source Language Tools: Source texts installed: ${[...this.#sourceTexts.keys()].join(
        ', ',
      )}; Aligned translations installed: ${[...this.#translations.keys()].join(', ')}`,
    );
  }

  /** Closes every open package */
  async dispose(): Promise<boolean> {
    const nonces = [
      ...[...this.#translations.values()].flatMap(({ alignments }) =>
        alignments.map(({ nonce }) => nonce),
      ),
      ...[...this.#sourceTexts.values()].map(({ nonce }) => nonce),
    ];
    this.#translations.clear();
    this.#sourceTexts.clear();
    this.#bookMatches.clear();
    await Promise.all(nonces.map((nonce) => papi.database.closeDatabase(nonce)));
    return true;
  }

  getPackages(): AlignmentPackageInfo[] {
    return KNOWN_PACKAGE_IDS.flatMap((id) => {
      const translation = this.#translations.get(id);
      return translation ? [translation.info] : [];
    });
  }

  async getChapter(selector: AlignedChapterSelector): Promise<AlignedChapter | undefined> {
    const translation = this.#translations.get(selector.packageId);
    if (!translation) throw new Error(`Alignment package ${selector.packageId} is not installed`);
    const alignment = translation.alignments.find(({ books }) => books.includes(selector.book));
    if (!alignment) return undefined;
    const sourceText = this.#sourceTexts.get(alignment.sourceTextId);
    if (!sourceText || !(await this.#bookMatchesSourceText(alignment, sourceText, selector.book)))
      return undefined;

    const { nonce } = alignment;
    const parameters = { $book: selector.book, $chapter: selector.chapter };
    const select = (query: string): Promise<SqlOutputRow[]> =>
      papi.database.select(nonce, `${CHAPTER_VERSES_CTE} ${query}`, parameters);

    const bookRows = await papi.database.select(
      nonce,
      'SELECT source_text, source_language FROM books WHERE book = $book',
      { $book: selector.book },
    );
    if (bookRows.length === 0) return undefined;

    const [verseRows, lineRows, translationRows] = await Promise.all([
      select(`SELECT v.verse_id, v.chapter, v.verse, v.translation_labels, v.headings
        FROM verses v JOIN chapter_verses USING (verse_id) ORDER BY v.verse_id`),
      select(`SELECT l.line_id, l.verse_id, l.depth, l.title, l.line_key
        FROM lines l JOIN chapter_verses USING (verse_id) ORDER BY l.verse_id, l.seq`),
      select(`SELECT t.tid, t.line_id, t.pre, t.text, t.post, t.role, t.gap, t.glue,
          t.chapter, t.verse
        FROM translation_tokens t JOIN lines l ON l.line_id = t.line_id
        JOIN chapter_verses USING (verse_id) ORDER BY t.line_id, t.seq`),
    ]);

    const lines = new Map<number, ClauseLine>();
    const linesByKey = new Map<string, ClauseLine>();
    const linesByVerse = new Map<number, ClauseLine[]>();
    lineRows.forEach((row) => {
      const line: ClauseLine = {
        id: asNumber(row.line_id),
        depth: asNumber(row.depth),
        title: asOptionalString(row.title),
        source: [],
        translation: [],
      };
      lines.set(line.id, line);
      const lineKey = asOptionalString(row.line_key);
      if (lineKey) linesByKey.set(lineKey, line);
      const verseId = asNumber(row.verse_id);
      const verseLines = linesByVerse.get(verseId) ?? [];
      verseLines.push(line);
      linesByVerse.set(verseId, verseLines);
    });

    const lineKeys = JSON.stringify([...linesByKey.keys()]);
    const sourceRows = await papi.database.select(
      sourceText.nonce,
      `SELECT s.sid, s.token_id, s.line_key, s.surface, s.after, s.lemma, s.gloss, s.morph,
          s.language, s.role, s.phrase, s.sense_id, s.marble_word_id
        FROM source_tokens s WHERE s.line_key IN (SELECT value FROM json_each($lineKeys))
        ORDER BY s.line_key, s.seq`,
      { $lineKeys: lineKeys },
    );
    const tokenIds = JSON.stringify(sourceRows.map((row) => asString(row.token_id)));
    const [glossRows, linkRows] = await Promise.all([
      alignment.hasOwnGlosses
        ? papi.database.select(
            nonce,
            `SELECT token_id, gloss FROM source_glosses
              WHERE token_id IN (SELECT value FROM json_each($tokenIds))`,
            { $tokenIds: tokenIds },
          )
        : Promise.resolve([]),
      // A link joins words of one verse, so the links of the chapter's words are complete
      papi.database.select(
        nonce,
        `${CHAPTER_VERSES_CTE}, chapter_links AS (
          SELECT ls.link FROM link_sources ls
            WHERE ls.token_id IN (SELECT value FROM json_each($tokenIds))
          UNION
          SELECT lt.link FROM link_targets lt
            JOIN translation_tokens t ON t.tid = lt.tid JOIN lines l ON l.line_id = t.line_id
            JOIN chapter_verses USING (verse_id)
        )
        SELECT ls.link, ls.token_id, NULL AS tid FROM link_sources ls JOIN chapter_links USING (link)
        UNION ALL
        SELECT lt.link, NULL AS token_id, lt.tid FROM link_targets lt JOIN chapter_links USING (link)`,
        { ...parameters, $tokenIds: tokenIds },
      ),
    ]);
    const ownGlosses = new Map(
      glossRows.map((row) => [asString(row.token_id), asString(row.gloss)]),
    );

    const sourceWordIds = new Map<string, number>();
    sourceRows.forEach((row) => {
      const tokenId = asString(row.token_id);
      const word: SourceWord = {
        id: asNumber(row.sid),
        text: asString(row.surface),
        after: asString(row.after),
        lemma: asString(row.lemma),
        gloss: ownGlosses.get(tokenId) ?? asString(row.gloss),
        morph: asString(row.morph),
        language: asString(row.language),
        role: asOptionalString(row.role),
        phrase: asOptionalNumber(row.phrase),
        senseId: asOptionalString(row.sense_id),
        marbleWordId: asOptionalString(row.marble_word_id),
      };
      sourceWordIds.set(tokenId, word.id);
      linesByKey.get(asString(row.line_key))?.source.push(word);
    });

    translationRows.forEach((row) => {
      const word: TranslationWord = {
        id: asNumber(row.tid),
        pre: asString(row.pre),
        text: asString(row.text),
        post: asString(row.post),
        role: asOptionalString(row.role),
        gap: asNumber(row.gap) === 1,
        glue: asNumber(row.glue) === 1,
        chapter: asNumber(row.chapter),
        verse: asNumber(row.verse),
      };
      lines.get(asNumber(row.line_id))?.translation.push(word);
    });

    linesByVerse.forEach((verseLines) => markAddedWords(verseLines));

    const verses: AlignedVerse[] = verseRows.map((row) => ({
      id: asNumber(row.verse_id),
      chapter: asNumber(row.chapter),
      verse: asString(row.verse),
      translationLabels: asStringArray(row.translation_labels),
      headings: asStringArray(row.headings),
      lines: linesByVerse.get(asNumber(row.verse_id)) ?? [],
    }));

    const linksById = new Map<number, AlignmentLink>();
    linkRows.forEach((row) => {
      const linkId = asNumber(row.link);
      const link = linksById.get(linkId) ?? { sourceWordIds: [], translationWordIds: [] };
      const sourceWordId = isMissing(row.token_id)
        ? undefined
        : sourceWordIds.get(asString(row.token_id));
      if (sourceWordId !== undefined) link.sourceWordIds.push(sourceWordId);
      if (!isMissing(row.tid)) link.translationWordIds.push(asNumber(row.tid));
      linksById.set(linkId, link);
    });

    return {
      packageId: selector.packageId,
      book: selector.book,
      chapter: selector.chapter,
      sourceText: asString(bookRows[0].source_text),
      sourceLanguage: asString(bookRows[0].source_language),
      verses,
      links: [...linksById.values()],
    };
  }

  /**
   * True when the Alignment package was built against the installed Source text package's version
   * of the book. A book whose content hashes disagree is not shown: its lines would not match.
   */
  #bookMatchesSourceText(
    alignment: OpenAlignment,
    sourceText: OpenSourceText,
    book: string,
  ): Promise<boolean> {
    const key = `${alignment.nonce}|${book}`;
    let match = this.#bookMatches.get(key);
    if (!match) {
      match = (async () => {
        const [expected, actual] = await Promise.all([
          papi.database.select(
            alignment.nonce,
            'SELECT source_content_hash AS hash FROM books WHERE book = $book',
            { $book: book },
          ),
          papi.database.select(
            sourceText.nonce,
            'SELECT content_hash AS hash FROM books WHERE book = $book',
            { $book: book },
          ),
        ]);
        const matches =
          expected.length > 0 &&
          actual.length > 0 &&
          asString(expected[0].hash) === asString(actual[0].hash);
        if (!matches)
          logger.warn(
            `Source Language Tools: ${book} of the ${alignment.sourceTextId} Alignment package was not built against the installed ${alignment.sourceTextId} Source text package; not showing it`,
          );
        return matches;
      })();
      this.#bookMatches.set(key, match);
    }
    return match;
  }

  async #openSourceText(id: string): Promise<void> {
    const nonce = await openIfInstalled(sourcePackageUri(id));
    if (!nonce) return;
    try {
      await readPackageInfo(nonce, 'slt-source', SUPPORTED_SOURCE_FORMAT_VERSION);
      this.#sourceTexts.set(id, { nonce });
    } catch (e) {
      logger.warn(`Source Language Tools: skipping Source text ${id}: ${getErrorMessage(e)}`);
      await papi.database.closeDatabase(nonce);
    }
  }

  async #openTranslation(id: string): Promise<void> {
    const opened = await Promise.all(
      KNOWN_SOURCE_TEXT_IDS.map(async (sourceTextId) => {
        const nonce = await openIfInstalled(alignmentPackageUri(id, sourceTextId));
        if (!nonce) return undefined;
        try {
          if (!this.#sourceTexts.has(sourceTextId))
            throw new Error(`the ${sourceTextId} Source text package is not installed`);
          const values = await readPackageInfo(
            nonce,
            'slt-alignment',
            SUPPORTED_ALIGNMENT_FORMAT_VERSION,
          );
          const glossRows = await papi.database.select(
            nonce,
            'SELECT EXISTS (SELECT 1 FROM source_glosses) AS has_glosses',
          );
          const alignment: OpenAlignment = {
            nonce,
            sourceTextId,
            testament: values.get('testament') || '',
            books: (values.get('books') || '').split(' ').filter(Boolean),
            hasOwnGlosses: asNumber(glossRows[0]?.has_glosses) === 1,
          };
          return { alignment, values };
        } catch (e) {
          logger.warn(
            `Source Language Tools: skipping ${id}.${sourceTextId}: ${getErrorMessage(e)}`,
          );
          await papi.database.closeDatabase(nonce);
          return undefined;
        }
      }),
    );
    const found = opened.filter((item) => item !== undefined);
    if (found.length === 0) return;
    const { values } = found[0];
    const alignments = found.map(({ alignment }) => alignment);
    const sourceTextOf = (testament: string) =>
      alignments.find((alignment) => alignment.testament === testament)?.sourceTextId ?? '';
    const packageId = values.get('translation_id') || id;
    this.#translations.set(id, {
      alignments,
      info: {
        id,
        name: values.get('translation_name') || packageId,
        shortName: `${packageId}+`,
        language: values.get('translation_language') || 'en',
        versification: values.get('translation_versification') || 'English',
        books: alignments.flatMap(({ books }) => books),
        sourceTextOt: sourceTextOf('OT'),
        sourceTextNt: sourceTextOf('NT'),
        licence: values.get('licence') || '',
      },
    });
  }
}
