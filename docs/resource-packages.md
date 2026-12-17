# Resource packages

SLT and the Library display **Resource packages**. These are read-only SQLite databases built by the **Alignment tool** (`C:\GitHub\alignment`, private repo `rdeblois1960/alignment`) and opened through Paratext 10's database service (`papi.database`, read-only for extension assets). See [ADR 0001](adr/0001-display-prebuilt-resource-packages.md) for why.

There are three kinds: **Alignment packages** and **Dictionary packages**, which are specified below, and **Background resource packages**, which are not designed yet.

## Alignment package (`<ID>.alignment.sqlite`, format version 1)

One file per **Aligned translation**, for example `BSB.alignment.sqlite`. It holds the clause lines of the **Source text** (WLC for the Old Testament, SBLGNT for the New Testament), the translation's words beside them, and every **Link**.

It is built by `clause-view/export_packages.py <ID>` in the Alignment tool, which writes it to `packages/<ID>/` together with:

- a `.xz` copy;
- a `.sha256` file for each;
- `build-info.json`, recording the Alignment tool commit, the build time and a check report;
- `LICENSE.md` and `SOURCE.md`.

The exporter takes the clause layout from the viewer data (`clause-view/data-*/<BOOK>.js`) and the precise links from the Scripture Burrito alignment (`<ID>-alignment-sb*/`). The OT uses the `data-<x>` folder and the NT uses `data-<x>-sblgnt`. The exporter stops if it meets a GNT5 or Rahlfs-Hanhart word, so encumbered text can't slip in.

### Tables

| Table                          | One row per                        | Main columns                                                                                                                                                                                                                                                                                                    |
| ------------------------------ | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package_info`                 | setting (key/value)                | `format` = `slt-alignment`, `format_version`, `translation_id`, `translation_name`, `translation_language`, `translation_versification` (a Paratext versification name, e.g. `English`), `source_text_ot`, `source_text_nt`, `books`, `licence`, `alignment_commit`, `alignment_working_tree_dirty`, `built_at` |
| `books`                        | book                               | `book` (USFM code), `book_num` (1–66), `testament`, `source_text` (`WLC`/`SBLGNT`), `source_language` (`hbo`/`grc`), `lexicon` (`sdbh`/`sdbg`)                                                                                                                                                                  |
| `verses`                       | row in the clause view             | `verse_id`, `book`, `chapter`, `verse`, `seq`, `translation_labels`, `headings` (both JSON arrays)                                                                                                                                                                                                              |
| `lines`                        | clause line                        | `line_id`, `verse_id`, `seq`, `depth` (indent), `title` (a Psalm title shown on the line)                                                                                                                                                                                                                       |
| `source_tokens`                | Hebrew/Aramaic morph or Greek word | `sid`, `token_id`, `line_id`, `seq`, `surface`, `after`, `lemma`, `gloss`, `morph`, `role`, `phrase`, `hover_group`, `sense_id`, `marble_word_id`, `language`                                                                                                                                                   |
| `translation_tokens`           | translation word                   | `tid`, `token_id`, `book`, `chapter`, `verse`, `line_id`, `seq`, `pre`, `text`, `post`, `role`, `phrase`, `hover_group`, `gap`, `glue`, `link_flag`                                                                                                                                                             |
| `links`                        | Link                               | `link`, `link_ref`, `book`, `origin`, `status`, `rule`                                                                                                                                                                                                                                                          |
| `link_sources`, `link_targets` | word of a Link                     | (`link`, `sid`) and (`link`, `tid`)                                                                                                                                                                                                                                                                             |

### Meaning of the columns

**`verses`**

- `chapter` and `verse` are in the **Source text's** versification, and `verse` is a string.
- An empty `verse` marks a row of translation text that has no Source text.
- `translation_labels` lists the translation verse numbers shown on the row, where they differ from the source verse.
- `headings` holds the translation's section headings placed before the row.

**`source_tokens`**

- `token_id` is the MACULA id: `o…` for a WLC morph, `n…` for an SBLGNT word.
- In the OT a pronominal suffix is a token of its own, so "his" can link to just the suffix.
- `after` is the text after the word (a space, maqaf, punctuation, or nothing).
- `role` is the syntactic role used for Role colouring: `v`, `s`, `o`, `o2`, `p`, `pp`, `adv` and so on, or NULL.
- `phrase` numbers the clause constituent within the book. Hovering lights up all words of one phrase.
- `hover_group` numbers the set of words linked to each other, directly or indirectly, within the book. It is a precomputed shortcut for hover highlighting; the precise links are in the `links` tables.
- `sense_id` is the SDBH/SDBG meaning used in this verse: a lexical meaning id (15 digits), or a lexical meaning id and a contextual meaning id joined by `/` (`001155001001000/001155001001009`). It is NULL where there is none, for example on suffixes.
- `marble_word_id` (14 digits: book, chapter, verse, and an even word number) identifies the word in `lexical.db` and in the Library. Halving the last five digits gives the word number that `lexical.db` uses. It is NULL for the about 180 SBLGNT words that have no GNT5 counterpart.
- `language` is the word's language from MACULA: `hbo` (Hebrew), `arc` (Aramaic, MACULA's `lang="A"`) or `grc` (Greek). A Hebrew morphology code names its stem with a letter that means something else in Aramaic (`p` is Piel in Hebrew and Pael in Aramaic), so SLT needs it to describe a verb.
- `morph` is the MACULA morphology code. It provides the person, gender and number that pronoun agreement in hover highlighting needs.

**`translation_tokens`**

- `token_id` is the Burrito token id `BBCCCVVVWWW` (MARBLE book number, chapter, verse, token).
- `chapter` and `verse` are in the **translation's** versification (`package_info.translation_versification`). Use them to find the rows for an incoming reference.
- `pre` and `post` are the punctuation attached to the word.
- `role` and `phrase` are those of the source words the word is linked to, used for colouring.
- `gap` = 1 shows a break where the translation's own word order jumps.
- `glue` = 1 means no space before the word.
- `link_flag` records how the word got its link: 0 from the UBS mapping (or no link), 1 inferred, 2 corrected by hand, 3 unlinked by hand.
- `line_id` is NULL for the rare words not placed on a line.

**`links`**

- `link_ref` is the Burrito record id.
- `origin`/`status` is `manual`/`created` (from the UBS mapping), `automatic`/`needsReview` (inferred, with the inference `rule`), or `manual`/`approved` (corrected by hand).

### Typical queries

- **Rows for a chapter:** `verses` → `lines` → `source_tokens` / `translation_tokens`, ordered by `seq` (indexes `verses_ref`, `lines_verse`, `*_line`).
- **Rows for a translation reference:** look up `translation_tokens` by (`book`, `chapter`, `verse`) to get their `line_id`s.
- **What a word is linked to:** `link_sources` / `link_targets` through `link` (indexes `link_sources_sid` and `link_targets_tid`).

### Size (BSB, format version 1)

The BSB package holds 607,217 source tokens, 726,115 translation tokens and 396,943 Links. It is 179 MB uncompressed and about 30 MB as `.xz`.

The OT Source text is repeated in every Alignment package. If the size becomes a problem, a later format version could move the Source text into a shared package.

## Dictionary package (`MARBLE-<lang>.dictionary.sqlite`, format version 1, draft)

> **Draft for review** (2026-12-16). Written by the Alignment tool's `clause-view/export_dictionary.py [<lang>]`; read by the Library (`platform-lexical-tools/src/library/library-dictionary.model.ts` in paranext-core).

One file per interface language, for example `MARBLE-en.dictionary.sqlite`. It holds the SDBH (Hebrew and Aramaic) and SDBG (Greek) dictionaries in that language, for the **Library**. It replaces `lexical.db`, which carries only English lexical meanings and keys its occurrences by UBSBHS4/UBSGNT5 word numbers.

The Alignment tool's `clause-view/export_dictionary.py [<lang>]` builds it from the same data its viewer uses: `clause-view/sdbh.py <lang> SDBH|SDBG` reads `marble-lexicon` and writes `sdbh[-<lang>]/` and `sdbg[-<lang>]/`. Like an Alignment package, it is written to `packages/MARBLE-<lang>/` with a `.xz` copy, `.sha256` files, `build-info.json`, `LICENSE.md` and `SOURCE.md`.

**Licence.** SDBH and SDBG are © United Bible Societies. The package is distributed only with Paratext, on the same terms as `lexical.db`: downloaded when the app is built, never committed to a public repo, and always with its licence files. English ships first; another language ships once its licence is confirmed.

### Tables

| Table             | One row per                                     | Main columns                                                                                                                                                                                                                                                                                     |
| ----------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `package_info`    | setting (key/value)                             | `format` = `slt-dictionary`, `format_version`, `language` (BCP 47), `lexicons` (`SDBH,SDBG`), `lexicon_versions`, `licence`, `alignment_commit`, `alignment_working_tree_dirty`, `built_at`                                                                                                      |
| `entries`         | dictionary entry                                | `lexicon` (`SDBH`/`SDBG`), `entry_id`, `lemma`, `lemma_key`, `strongs`, `alternative_lemmas`, `authors` (JSON arrays)                                                                                                                                                                            |
| `entry_notes`     | note of an entry                                | `lexicon`, `entry_id`, `caller`, `text`                                                                                                                                                                                                                                                          |
| `forms`           | base form of an entry                           | `lexicon`, `form_id`, `entry_id`, `seq`, `parts_of_speech`, `related_lemmas` (JSON arrays)                                                                                                                                                                                                       |
| `meanings`        | lexical meaning, or contextual meaning under it | `lexicon`, `meaning_id`, `entry_id`, `form_id`, `lexical_meaning_id`, `kind`, `seq`, `letter`, `code`, `indent`, `definition`, `long_definition`, `glosses`, `comment`, `forms`, `valency`, `collocations`, `synonyms`, `antonyms` (the last six JSON arrays), `occurrence_count`, `is_fallback` |
| `meaning_domains` | domain of a meaning                             | `lexicon`, `meaning_id`, `seq`, `kind` (`semantic`/`core`), `code`, `label`, `parent_label`                                                                                                                                                                                                      |
| `occurrences`     | verse a meaning occurs in                       | `lexicon`, `meaning_id`, `book`, `book_num`, `chapter`, `verse`, `note_caller`                                                                                                                                                                                                                   |
| `word_meanings`   | Source text word                                | `marble_word_id`, `lexicon`, `lexical_meaning_id`, `contextual_meaning_id`                                                                                                                                                                                                                       |

### Meaning of the columns

**Identifiers**

- Ids are the dictionaries' own 15-digit ids: entry (6 digits, then nine zeros for the entry itself), lexical meaning (+3+3) and contextual meaning (+3). SDBH and SDBG number from 1 independently, so every key includes `lexicon`.
- An entry's id order is the dictionary's alphabetical order, which the Library's list uses.
- Some SDBH entries give a contextual meaning only its last nine digits (`001001003`); the exporter puts the entry's six digits in front, here and in `word_meanings`.

**`entries`**

- `lemma_key` is the lemma without accents or vowel points, the key that `{L:…<SDBH:lemma>}` cross-references and lemma search match on.

**`meanings`**

- `kind` is `LEX` for a lexical meaning, or `CON`, `VAL` or `COL` for a contextual meaning (sense in context, valency, collocation). A contextual meaning has `lexical_meaning_id` set to its lexical meaning; a lexical meaning has it NULL.
- `letter` is the label shown on the card: `a`, `b` …, or `2a` when an entry has several base forms. `code` is the SDBG Louw–Nida number (`60.46`), empty in SDBH. `indent` nests a lexical meaning under the one before it.
- `meaning_domains`: a lexical meaning's `semantic` domains are its lexical domains, whose codes nest in steps of three digits (SDBH `002001001001` lies under `002001`). For SDBG they are the Louw–Nida domain (`033` Communication) and its subdomain (`033001` Language), so they nest the same way. A contextual meaning's `semantic` domains are its contextual domains, and a lexical meaning's `core` domains apply to all its contextual meanings.
- `definition`, `long_definition`, `glosses`, `comment` and the entry notes keep the dictionaries' markup, which the Library renders: `|i…|i*` italics, `{S:BBBCCCVVVWWWWW}` a Scripture reference, `{L:word<SDBH:lemma>}` a cross-reference, `{A:NIV}` an abbreviation (shown as it is), `{N:1}` a note caller.
- `occurrence_count` counts word occurrences (the dictionary's own count), so it can be higher than the meaning's `occurrences` rows, which are verses; whole-book references are left out of the rows.
- `is_fallback` = 1 marks a meaning a non-English package carries in English because the language lacks it.

**`occurrences`**

- `book`, `chapter` and `verse` are in the **Source text's** versification, which Paratext calls `Original` (Malachi 3:19–24 in the WLC is 4:1–6 in English). Converting to the user's versification is the Library's job, as it is SLT's: both use core's `platformScripture.mapVerseRefFromProjectToVersification` and `platformScripture.mapVerseRefFromVersificationToProject`, and `platformScripture.mapVerseRefBetweenVersifications` for a scroll group reference that no project has set, which they read as English.
- `note_caller` attaches an entry note to one occurrence (the dictionary's `rn`).

**`word_meanings`**

- One row per MARBLE word id (14 digits) that the dictionary assigns a meaning to; the same ids as `source_tokens.marble_word_id` in an Alignment package. `contextual_meaning_id` is NULL where only the lexical meaning is known.

### Typical queries

- **The entry SLT hands over:** split the word occurrence's `sense_id` at `/` into the lexical and contextual meaning, read its `meanings` row, then the whole entry through `entry_id`.
- **This verse's meaning on the card:** the meaning the word occurrence names is outlined; other meanings whose `occurrences` include the verse are marked as occurring here too.
- **This word / verse / chapter / book:** `occurrences` by (`book`, `chapter`, `verse`) (index `occurrences_ref`), joined to `meanings` and `entries`.
- **Occurrence list:** `occurrences` by (`lexicon`, `meaning_id`), ordered by `book_num`, `chapter`, `verse`.
- **Alphabetical list and lemma search:** `entries` by `lexicon`, ordered by `entry_id`, filtered on `lemma_key` (index `entries_lemma_key`).

### Size

`MARBLE-en` (built 2026-12-16): 7,943 SDBH and 5,507 SDBG entries; 26,507 lexical meanings and 24,593 contextual ones (15,386 CON, 5,931 VAL, 3,276 COL); 527,567 occurrence rows; 419,293 word rows (291,129 SDBH, 128,164 SDBG). The file is **76.7 MB, 7.0 MB as `.xz`** (`lexical.db`: 28 MB, 6.6 MB as `.xz`). `occurrences` takes 38 MB and `word_meanings` 19 MB, mostly their 14- and 15-digit text ids; storing the ids as integers would save about 20 MB, at the cost of padding them back to show or compare them.

### Open questions

- DCLEX (English only, no ids in its source) is left out of format version 1; the Library lists other lexicons for later.
- `rn` notes and per-occurrence callers assume the notes are per entry; check the SDBG notes, which are longer.
- 13 SDBH contextual meanings have no type; the exporter stores them as `CON`.
- `lexicon_versions` is empty until `marble-lexicon` carries a version the exporter can read.
