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

/**
 * Alignment packages SLT looks for, in the order its picker lists them. Each is
 * `assets/packages/<ID>/<ID>.alignment.sqlite`, put there by `npm run install-packages`. A package
 * that is not installed is skipped.
 */
export const KNOWN_PACKAGE_IDS = ['BSB', 'LSG', 'ASVD', 'ONAV', 'SCB'];

/** The Alignment package format this code reads (`package_info.format_version`) */
const SUPPORTED_FORMAT_VERSION = 1;

function packageUri(id: string): string {
  return `papi-extension://sourceLanguageTools/assets/packages/${id}/${id}.alignment.sqlite`;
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

type OpenPackage = { info: AlignmentPackageInfo; nonce: string };

/** Opens the installed Alignment packages and reads chapters from them */
export class AlignmentPackages {
  #packages = new Map<string, OpenPackage>();

  /** Opens every installed package. Packages that are missing or unreadable are skipped. */
  async open(): Promise<void> {
    await Promise.all(KNOWN_PACKAGE_IDS.map((id) => this.#openPackage(id)));
    logger.info(
      `Source Language Tools: ${this.#packages.size} Alignment package(s) installed: ${[
        ...this.#packages.keys(),
      ].join(', ')}`,
    );
  }

  /** Closes every open package */
  async dispose(): Promise<boolean> {
    const nonces = [...this.#packages.values()].map(({ nonce }) => nonce);
    this.#packages.clear();
    await Promise.all(nonces.map((nonce) => papi.database.closeDatabase(nonce)));
    return true;
  }

  getPackages(): AlignmentPackageInfo[] {
    return KNOWN_PACKAGE_IDS.flatMap((id) => {
      const openPackage = this.#packages.get(id);
      return openPackage ? [openPackage.info] : [];
    });
  }

  async getChapter(selector: AlignedChapterSelector): Promise<AlignedChapter | undefined> {
    const openPackage = this.#packages.get(selector.packageId);
    if (!openPackage) throw new Error(`Alignment package ${selector.packageId} is not installed`);
    const { nonce } = openPackage;
    const parameters = { $book: selector.book, $chapter: selector.chapter };
    const select = (query: string): Promise<SqlOutputRow[]> =>
      papi.database.select(nonce, `${CHAPTER_VERSES_CTE} ${query}`, parameters);

    const bookRows = await papi.database.select(
      nonce,
      'SELECT source_text, source_language FROM books WHERE book = $book',
      { $book: selector.book },
    );
    if (bookRows.length === 0) return undefined;

    const [verseRows, lineRows, sourceRows, translationRows, linkRows] = await Promise.all([
      select(`SELECT v.verse_id, v.chapter, v.verse, v.translation_labels, v.headings
        FROM verses v JOIN chapter_verses USING (verse_id) ORDER BY v.verse_id`),
      select(`SELECT l.line_id, l.verse_id, l.depth, l.title
        FROM lines l JOIN chapter_verses USING (verse_id) ORDER BY l.verse_id, l.seq`),
      select(`SELECT s.sid, s.line_id, s.surface, s.after, s.lemma, s.gloss, s.morph, s.language, s.role,
          s.phrase, s.sense_id, s.marble_word_id
        FROM source_tokens s JOIN lines l ON l.line_id = s.line_id
        JOIN chapter_verses USING (verse_id) ORDER BY s.line_id, s.seq`),
      select(`SELECT t.tid, t.line_id, t.pre, t.text, t.post, t.role, t.gap, t.glue,
          t.chapter, t.verse
        FROM translation_tokens t JOIN lines l ON l.line_id = t.line_id
        JOIN chapter_verses USING (verse_id) ORDER BY t.line_id, t.seq`),
      // A link joins words of one verse, so the links of the chapter's source words are complete
      select(`SELECT ls.link, ls.sid, NULL AS tid FROM link_sources ls
          JOIN source_tokens s ON s.sid = ls.sid JOIN lines l ON l.line_id = s.line_id
          JOIN chapter_verses USING (verse_id)
        UNION ALL
        SELECT lt.link, NULL AS sid, lt.tid FROM link_targets lt
          JOIN translation_tokens t ON t.tid = lt.tid JOIN lines l ON l.line_id = t.line_id
          JOIN chapter_verses USING (verse_id)`),
    ]);

    const lines = new Map<number, ClauseLine>();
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
      const verseId = asNumber(row.verse_id);
      const verseLines = linesByVerse.get(verseId) ?? [];
      verseLines.push(line);
      linesByVerse.set(verseId, verseLines);
    });

    sourceRows.forEach((row) => {
      const word: SourceWord = {
        id: asNumber(row.sid),
        text: asString(row.surface),
        after: asString(row.after),
        lemma: asString(row.lemma),
        gloss: asString(row.gloss),
        morph: asString(row.morph),
        language: asString(row.language),
        role: asOptionalString(row.role),
        phrase: asOptionalNumber(row.phrase),
        senseId: asOptionalString(row.sense_id),
        marbleWordId: asOptionalString(row.marble_word_id),
      };
      lines.get(asNumber(row.line_id))?.source.push(word);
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
      if (!isMissing(row.sid)) link.sourceWordIds.push(asNumber(row.sid));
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

  async #openPackage(id: string): Promise<void> {
    let nonce: string;
    try {
      nonce = await papi.database.openDatabase(packageUri(id), { readOnly: true });
    } catch {
      // Not installed
      return;
    }
    try {
      const rows = await papi.database.select(nonce, 'SELECT key, value FROM package_info');
      const values = new Map(rows.map((row) => [asString(row.key), asString(row.value)]));
      if (values.get('format') !== 'slt-alignment')
        throw new Error(`not an Alignment package (format ${values.get('format')})`);
      const formatVersion = Number(values.get('format_version'));
      if (formatVersion !== SUPPORTED_FORMAT_VERSION)
        throw new Error(
          `format version ${formatVersion}, but this version of SLT reads ${SUPPORTED_FORMAT_VERSION}`,
        );
      const packageId = values.get('translation_id') || id;
      this.#packages.set(id, {
        nonce,
        info: {
          id,
          name: values.get('translation_name') || packageId,
          shortName: `${packageId}+`,
          language: values.get('translation_language') || 'en',
          versification: values.get('translation_versification') || 'English',
          books: (values.get('books') || '').split(' ').filter(Boolean),
          sourceTextOt: values.get('source_text_ot') || '',
          sourceTextNt: values.get('source_text_nt') || '',
          licence: values.get('licence') || '',
        },
      });
    } catch (e) {
      logger.warn(`Source Language Tools: skipping package ${id}: ${getErrorMessage(e)}`);
      await papi.database.closeDatabase(nonce);
    }
  }
}
