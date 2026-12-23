# Resource packages

SLT and the Library display **Resource packages**. These are read-only SQLite databases built by the **Alignment tool** (`C:\GitHub\alignment`, private repo `rdeblois1960/alignment`) and opened through Paratext 10's database service (`papi.database`, read-only for extension assets). See [ADR 0001](adr/0001-display-prebuilt-resource-packages.md) for why.

There are seven kinds: **Source text packages**, **Alignment packages**, **Dictionary packages**, **Encyclopedia packages**, the **Image set package** and the **Textual notes package**, which are specified below, and packages for the other **Background resources** (videos, articles and the like), which are not designed yet. A Source text is delivered once and shared by all the Alignment packages aligned to it; [ADR 0004](adr/0004-source-text-and-alignment-in-separate-packages.md) explains why.

Both Source text and Alignment packages are built by `clause-view/export_packages.py` in the Alignment tool:

    python -I clause-view/export_packages.py --source WLC      # packages/WLC/WLC.source.sqlite
    python -I clause-view/export_packages.py --source SBLGNT   # packages/SBLGNT/SBLGNT.source.sqlite
    python -I clause-view/export_packages.py BSB               # packages/BSB/BSB.WLC.alignment.sqlite
                                                               # and BSB.SBLGNT.alignment.sqlite

Each package folder also gets:

- a `.xz` copy of each database;
- a `.sha256` file for each file;
- `build-info.json`, recording for each database the Alignment tool commit, the build time and a check report;
- `LICENSE.md` and `SOURCE.md`.

The exporter takes the clause layout from the viewer data (`clause-view/data-*/<BOOK>.js`) and the precise links from the Scripture Burrito alignment (`<ID>-alignment-sb*/`). The OT uses the `data-<x>` folder and the NT uses `data-<x>-sblgnt`. The exporter stops if it meets a GNT5 or Rahlfs-Hanhart word, so encumbered text can't slip in. SLT installs them with `npm run install-packages` into `assets/packages/<ID>/`.

## Source text package (`<SOURCE>.source.sqlite`, format version 1)

One file per **Source text**: `WLC.source.sqlite` (Old Testament) and `SBLGNT.source.sqlite` (New Testament), later BHS and GNT5 as packages installed by entitlement. It holds the Source text's clause lines and its words with everything SLT shows about them.

### Tables

| Table           | One row per                        | Main columns                                                                                                                                                                                                               |
| --------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package_info`  | setting (key/value)                | `format` = `slt-source`, `format_version`, `source_text_id`, `source_text_name`, `testament` (`OT`/`NT`), `versification` (`Original`), `books`, `licence`, `alignment_commit`, `alignment_working_tree_dirty`, `built_at` |
| `books`         | book                               | `book` (USFM code), `book_num` (1–66), `source_language` (`hbo`/`grc`), `lexicon` (`sdbh`/`sdbg`), `content_hash`                                                                                                          |
| `lines`         | clause line with Source text words | `line_key`, `book`, `chapter`, `verse`, `seq`, `depth`                                                                                                                                                                     |
| `source_tokens` | Hebrew/Aramaic morph or Greek word | `sid`, `token_id`, `line_key`, `seq`, `surface`, `after`, `lemma`, `gloss`, `morph`, `language`, `role`, `phrase`, `sense_id`, `marble_word_id`                                                                            |

### Meaning of the columns

**`books`**

- `content_hash` is a SHA-256 of the book's lines and words as stored. An Alignment package records the hash it was built against, and SLT does not show a book whose hashes disagree.

**`lines`**

- `line_key` is the `token_id` of the line's first word. It is how an Alignment package points at the line.
- `chapter` and `verse` are in the Source text's own versification, which Paratext calls `Original`, and `verse` is a string.
- `seq` orders the lines within the book, and `depth` is the indentation of an embedded clause.

**`source_tokens`**

- `sid` is the word's number within the package. SLT uses it as the word's id.
- `token_id` is the MACULA id: `o…` for a WLC morph, `n…` for an SBLGNT word. Alignment packages name words by it.
- In the OT a pronominal suffix is a token of its own, so "his" can link to just the suffix.
- `after` is the text after the word (a space, maqaf, punctuation, or nothing).
- `gloss` is MACULA's English gloss. An Alignment package can replace it with a gloss in the translation's language.
- `morph` is the MACULA morphology code. SLT describes it in the word's tooltip, and it provides the person, gender and number that pronoun agreement in hover highlighting needs.
- `language` is the word's language from MACULA: `hbo` (Hebrew), `arc` (Aramaic, MACULA's `lang="A"`) or `grc` (Greek). A Hebrew morphology code names its stem with a letter that means something else in Aramaic (`p` is Piel in Hebrew and Pael in Aramaic), so SLT needs it to describe a verb.
- `role` is the syntactic role used for Role colouring: `v`, `s`, `o`, `o2`, `p`, `pp`, `adv` and so on, or NULL.
- `phrase` numbers the clause constituent within the book. Hovering lights up all words of one phrase.
- `sense_id` is the SDBH/SDBG meaning used in this verse: a lexical meaning id (15 digits), or a lexical meaning id and a contextual meaning id joined by `/` (`001155001001000/001155001001009`). It is NULL where there is none, for example on suffixes.
- `marble_word_id` (14 digits: book, chapter, verse, and an even word number) identifies the word in the Dictionary package and in the Library. Halving the last five digits gives the word number that `lexical.db` uses. It is NULL for the 181 SBLGNT words that have no GNT5 counterpart, and for one WLC word.

### Size

WLC: 469,476 words, 79.9 MB (10.1 MB as `.xz`). SBLGNT: 137,741 words, 23.8 MB (3.1 MB as `.xz`).

## Alignment package (`<ID>.<SOURCE>.alignment.sqlite`, format version 2)

One file per **Aligned translation** and **Source text**, for example `BSB.WLC.alignment.sqlite` and `BSB.SBLGNT.alignment.sqlite`. It holds the clause skeleton, the translation's words beside the lines, and every **Link**. It names Source text words by their MACULA `token_id` and needs the Source text package to be shown.

Format version 1 (`<ID>.alignment.sqlite`) held both Testaments and a copy of the Source text words; SLT no longer reads it.

### Tables

| Table                | One row per                                            | Main columns                                                                                                                                                                                                                                                                                                                          |
| -------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package_info`       | setting (key/value)                                    | `format` = `slt-alignment`, `format_version`, `translation_id`, `translation_name`, `translation_language`, `translation_versification` (a Paratext versification name, e.g. `English`), `source_text_id`, `testament`, `source_package_built_at`, `books`, `licence`, `alignment_commit`, `alignment_working_tree_dirty`, `built_at` |
| `books`              | book                                                   | `book`, `book_num`, `testament`, `source_text`, `source_language`, `lexicon`, `source_content_hash`                                                                                                                                                                                                                                   |
| `verses`             | row in the clause view                                 | `verse_id`, `book`, `chapter`, `verse`, `seq`, `translation_labels`, `headings` (both JSON arrays)                                                                                                                                                                                                                                    |
| `lines`              | clause line                                            | `line_id`, `verse_id`, `seq`, `depth` (indent), `title` (a Psalm title shown on the line), `line_key`                                                                                                                                                                                                                                 |
| `source_glosses`     | Source text word glossed in the translation's language | `token_id`, `gloss`                                                                                                                                                                                                                                                                                                                   |
| `translation_tokens` | translation word                                       | `tid`, `token_id`, `book`, `chapter`, `verse`, `line_id`, `seq`, `pre`, `text`, `post`, `role`, `phrase`, `gap`, `glue`, `link_flag`                                                                                                                                                                                                  |
| `links`              | Link                                                   | `link`, `link_ref`, `book`, `origin`, `status`, `rule`                                                                                                                                                                                                                                                                                |
| `link_sources`       | Source text word of a Link                             | (`link`, `token_id`)                                                                                                                                                                                                                                                                                                                  |
| `link_targets`       | translation word of a Link                             | (`link`, `tid`)                                                                                                                                                                                                                                                                                                                       |

### Meaning of the columns

**`books`**

- `source_content_hash` is the Source text package's `books.content_hash` that the package was built against. SLT shows the book only when the two agree.

**`verses`**

- `chapter` and `verse` are in the **Source text's** versification, and `verse` is a string.
- An empty `verse` marks a row of translation text that has no Source text (LSG's Matthew 17:21, for example).
- `translation_labels` lists the translation verse numbers shown on the row, where they differ from the source verse.
- `headings` holds the translation's section headings placed before the row.

**`lines`**

- `line_key` names the Source text package's line whose words stand on this line. It is NULL on a line of translation text only. The exporter checks that every Source text line appears once, with the same words and indentation.

**`source_glosses`**

- A gloss in the translation's language (ASVD's Arabic glosses, for example), only for words whose gloss differs from the Source text package's English one. It is empty for BSB.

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
- `link_sources.token_id` is a Source text package `token_id`.

### Typical queries

`papi.database` opens each file on its own, so SLT joins the two packages in code:

1. **Rows for a chapter:** `verses` → `lines` → `translation_tokens` in the Alignment package, ordered by `seq` (indexes `verses_ref`, `lines_verse`, `translation_tokens_line`).
2. **Their Source text words:** `source_tokens` in the Source text package by the lines' `line_key`s, passed as one JSON array (`WHERE line_key IN (SELECT value FROM json_each($lineKeys))`, index `source_tokens_line`).
3. **Their Links:** `link_sources` by those words' `token_id`s and `link_targets` by the chapter's translation words (indexes `link_sources_token` and `link_targets_tid`).

To find the rows for a translation reference, look up `translation_tokens` by (`book`, `chapter`, `verse`) to get their `line_id`s.

### Size (BSB, format version 2)

`BSB.WLC`: 282,812 Links, 92.4 MB (9.4 MB as `.xz`). `BSB.SBLGNT`: 114,131 Links, 28.0 MB (3.1 MB as `.xz`). With the two Source text packages, that is 12.5 MB as `.xz` against 25 MB for the BSB package of format version 1, and each further translation adds only its own Alignment packages.

## Dictionary package (`MARBLE-<lang>.dictionary.sqlite`, format version 1, draft)

> **Draft for review** (2026-12-16). Written by the Alignment tool's `clause-view/export_dictionary.py [<lang>]`; read by the Library (`platform-lexical-tools/src/library/library-dictionary.model.ts` in paranext-core).

One file per interface language, for example `MARBLE-en.dictionary.sqlite`. It holds the SDBH (Hebrew and Aramaic) and SDBG (Greek) dictionaries in that language, for the **Library**. It replaces `lexical.db`, which carries only English lexical meanings and keys its occurrences by UBSBHS4/UBSGNT5 word numbers.

The Alignment tool's `clause-view/export_dictionary.py [<lang>]` builds it from the same data its viewer uses: `clause-view/sdbh.py <lang> SDBH|SDBG` reads `marble-lexicon` and writes `sdbh[-<lang>]/` and `sdbg[-<lang>]/`. Like an Alignment package, it is written to `packages/MARBLE-<lang>/` with a `.xz` copy, `.sha256` files, `build-info.json`, `LICENSE.md` and `SOURCE.md`.

**Licence.** SDBH and SDBG are © United Bible Societies. The package is distributed on the same terms as `lexical.db`: portions are licensed under CC BY-SA 4.0, and the rest are permitted for distribution in Paratext only. Like `lexical.db`, it is published to paranext/dependencies (`dictionary-package/`) and downloaded when the app is built, never committed to a code repo, and always travels with its licence files, which repeat `lexical-db`'s notices. English ships first; another language ships once its licence is confirmed.

### Tables

| Table             | One row per                                     | Main columns                                                                                                                                                                                                                                                                                     |
| ----------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `package_info`    | setting (key/value)                             | `format` = `slt-dictionary`, `format_version`, `language` (BCP 47), `lexicons` (`SDBH,SDBG`), `lexicon_versions`, `licence`, `alignment_commit`, `alignment_working_tree_dirty`, `built_at`                                                                                                      |
| `entries`         | dictionary entry                                | `lexicon` (`SDBH`/`SDBG`), `entry_id`, `lemma`, `lemma_key`, `strongs`, `alternative_lemmas`, `authors` (JSON arrays)                                                                                                                                                                            |
| `entry_notes`     | note of an entry                                | `lexicon`, `entry_id`, `caller`, `text`                                                                                                                                                                                                                                                          |
| `forms`           | base form of an entry                           | `lexicon`, `form_id`, `entry_id`, `seq`, `parts_of_speech`, `related_lemmas`, `related_names` (JSON arrays; `related_names` is absent from packages built before 2026-12-17)                                                                                                                     |
| `meanings`        | lexical meaning, or contextual meaning under it | `lexicon`, `meaning_id`, `entry_id`, `form_id`, `lexical_meaning_id`, `kind`, `seq`, `letter`, `code`, `indent`, `definition`, `long_definition`, `glosses`, `comment`, `forms`, `valency`, `collocations`, `synonyms`, `antonyms` (the last six JSON arrays), `occurrence_count`, `is_fallback` |
| `meaning_domains` | domain of a meaning                             | `lexicon`, `meaning_id`, `seq`, `kind` (`semantic`/`core`), `code`, `label`, `parent_label` and `parent_code` (SDBH's source domain, which the meaning is taken from: "Groups" from "People", "Afraid" from "Unsteady"; `parent_code` is absent from packages built before 2026-12-17)                                        |
| `occurrences`     | verse a meaning occurs in                       | `lexicon`, `meaning_id`, `book`, `book_num`, `chapter`, `verse`, `note_caller`                                                                                                                                                                                                                   |
| `word_meanings`   | Source text word                                | `marble_word_id`, `lexicon`, `lexical_meaning_id`, `contextual_meaning_id`                                                                                                                                                                                                                       |

### Meaning of the columns

**Identifiers**

- Ids are the dictionaries' own 15-digit ids: entry (6 digits, then nine zeros for the entry itself), lexical meaning (+3+3) and contextual meaning (+3). SDBH and SDBG number from 1 independently, so every key includes `lexicon`.
- An entry's id order is the dictionary's alphabetical order, which the Library's list uses.

**What is left out**

- A lexical meaning that SDBH or SDBG marks `IsBiblicalTerm="X"` (no data yet) or `"N"` (not a Biblical term), or whose gloss is "NO DATA YET" whatever its mark, is left out with its contextual meanings, and so are the `word_meanings` rows that name it. A base form or entry left with no lexical meaning is left out too. The remaining meanings keep their dictionary letters, so a letter can be missing ("a … m" without "n"). The Alignment tool's own viewer still shows these meanings.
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

## Encyclopedia package (`MARBLE-<lang>.encyclopedia.sqlite`, format version 1, draft)

> **Draft for review** (2026-12-19). Written by the Alignment tool's `clause-view/export_encyclopedia.py [<lang>]`; read by the Library (`platform-lexical-tools/src/library/library-encyclopedia.model.ts` in paranext-core).

One file per interface language, for example `MARBLE-en.encyclopedia.sqlite`. It holds the three UBS **Handbooks** that the Library's **Encyclopedia** tab shows: Fauna (_Animals in the Bible_), Flora (_Plants and Trees in the Bible_) and Realia (_Human-made Things in the Bible_), each a tree of **Handbook articles**, together with the Source text words each article is linked to and the images the articles show.

**The pictures are not in the package.** The Handbooks' images belong to the MARBLE image set (`marble-image-metadata/IMAGES.XML`), which the Library's Images and Maps tabs also show, so they are delivered once, in the Image set package (below), and not again with each package that shows them (user decision, 2026-12-20). The package names each image by its **MARBLE image id** and keeps its caption and copyright line; the Library takes the picture from the Image set package, and shows a placeholder with the caption and copyright line when that package is not installed or lacks the image (user decision, 2026-12-21).

The exporter reads:

- the handbooks, version 1.1, from UBS's open-licence release (`ubs-open-license/flora-fauna-realia/XML/<HANDBOOK>_1.1_<lang>.xml`, github.com/ubsicap/ubs-open-license). English, Simplified Chinese (`zh-Hans`) and Traditional Chinese (`zh-Hant`) exist. Only these copies are cleared to ship; the copies in `marble-lexicon` are not read;
- the `ThematicLinks` of the full MARBLE index (`marble-indexes/Full/MARBLELinks-<book>.XML`), the links the Alignment tool's viewer lists;
- the English Dictionary package (`packages/MARBLE-en/MARBLE-en.dictionary.sqlite`), for the dictionary entry of each linked word;
- the MARBLE image set's `marble-image-metadata/IMAGES.XML`, to find each image's MARBLE image id;
- the Image set package (`marble-image-metadata/packages/MARBLE-images/MARBLE.images.sqlite`), for each image's file name and size in that package.

Like the other packages, it is written to a folder of its own, `packages/MARBLE-<lang>-encyclopedia/`, with a `.xz` copy, `.sha256` files, `build-info.json`, `LICENSE.md` and `SOURCE.md`. Only the `.xz` copy, its `.sha256` and the notices are published, to paranext/dependencies (`encyclopedia-package/`); core's `npm install` downloads them into `assets/encyclopedia-package/` (`lib/download-db.ts`). `npm run install-encyclopedia-package -- <folder>` installs a local build there instead.

**Licence.** The handbooks' text is © United Bible Societies, 2025, licensed under CC BY-SA 4.0 (Fauna adapted from Edward R. Hope, _All Creatures Great and Small_, © 2005 UBS; Flora from Robert Koops, _Each According to its Kind_, © 2012 UBS; Realia from Ray Pritz, _The Works of Their Hands_, © 2009 UBS). The images are those UBS publishes with the handbooks. Each carries its own copyright line (UBS, Wikimedia Commons contributors, Pixabay and others), which the package keeps and the Library shows under the image or its placeholder. The package travels with its licence files.

### Tables

| Table            | One row per                                      | Main columns                                                                                                                                                                                                                                   |
| ---------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package_info`   | setting (key/value)                              | `format` = `slt-encyclopedia`, `format_version`, `language` (BCP 47), `handbooks` (`FAUNA,FLORA,REALIA`), `handbook_version` (`1.1`), `licence`, `dictionary_package_built_at`, `alignment_commit`, `alignment_working_tree_dirty`, `built_at` |
| `handbooks`      | Handbook                                         | `handbook` (`FAUNA`, `FLORA`, `REALIA`), `seq`, `title`, `short_title`, `attribution`                                                                                                                                                          |
| `articles`       | Handbook article                                 | `handbook`, `article_key`, `parent_key`, `seq`, `depth`, `title`, `thumbnail_image_id`                                                                                                                                                         |
| `sections`       | section of an article                            | `handbook`, `article_key`, `seq`, `kind`, `heading`, `subheading`, `paragraphs` (JSON array)                                                                                                                                                   |
| `section_lemmas` | Hebrew, Aramaic or Greek word a section is about | `handbook`, `article_key`, `section_seq`, `seq`, `language`, `lemma`, `transliteration`, `references` (JSON array of MARBLE word ids)                                                                                                          |
| `images`         | image                                            | `image_id`, `file`, `width`, `height`, `collection`, `copyright`, `caption`, `description`, `marble_image_id`                                                                                                                                  |
| `word_articles`  | link from a Source text word to an article       | `marble_word_id`, `book_num`, `chapter`, `verse`, `handbook`, `article_key`, `source` (`handbook`, `index` or `both`)                                                                                                                          |
| `entry_articles` | link from a dictionary entry to an article       | `lexicon` (`SDBH`/`SDBG`), `entry_id`, `handbook`, `article_key`, `word_count`                                                                                                                                                                 |

### Meaning of the columns

**`handbooks` and `articles`**

- `title` is the handbook's title in the package's language (_Animals in the Bible_); `short_title` is the name used in a summary (_Fauna_, _Animaux_ …); `attribution` is the copyright and adaptation line the article window shows at its foot.
- `article_key` is the handbook's own number (`2.3.1`); with `handbook` it is the key used everywhere, and in cross-references (`FAUNA:2.3.1`). Key `0` is the handbook's contents and introduction.
- `parent_key` is the key one level up (`2.3` for `2.3.1`), and empty for a top-level topic. `depth` counts the dots (0 for `2`). `seq` is the order in the handbook's file, which is the contents order.
- `thumbnail_image_id` is the article's first image, for the summary's thumbnail; NULL when the article has none, or its image is missing.

**`sections`**

- `kind` is the section's `Content` in lower case: `reference` or `references` (the words the article is about), `discussion`, `description`, `description and usage`, `usage`, `special significance or symbolism`, `translation`, `other`; empty for an untyped section (an article's opening text).
- `heading` and `subheading` keep the handbook's text, without the trailing colon (`Discussion`).
- `paragraphs` is a JSON array of strings, one per paragraph, in a small markup the Library renders. It is well-formed XML content, with `&amp;`, `&lt;` and `&gt;` escaped, and these elements only (the exporter stops on any other):
  - `<i>`, `<b>`, `<u>`, `<sup>`: italics, bold, underline, superscript;
  - `<a>NIV</a>`: an abbreviation (a translation's name), shown as it is;
  - `<s>BBBCCCVVVWWWWW</s>`, `<s>BBBCCCVVVWWWWW-BBBCCCVVVWWWWW</s>`, or several of these separated by spaces: Scripture references and ranges, as MARBLE word ids without the handbook's `H`, `A` or `G` prefix, a final `00000`/`01000` meaning the whole verse; the Library shows each as a reference and moves to it when clicked. References to deuterocanonical books (`L`/`V` prefixes), which the Source texts lack, stay as text;
  - `<l target="FAUNA:2.3.1">Baboon</l>`: a link to another article (Realia's links that carry their target in their text, `2.15.1 Scythe<REALIA:2.15.1>`, are written the same way);
  - `<img id="WEB-0006_addax"/>`: an image, by its `images.image_id`.

**`section_lemmas`**

- One row per word in a `reference`/`references` section: `language` as the handbook gives it (`Hebrew`, `Aramaic`, `Greek`), the `lemma` in Hebrew or Greek script, its `transliteration`, and the occurrences the handbook lists, as 14-digit MARBLE word ids without the handbook's `H`, `A` or `G` prefix (references to deuterocanonical books are left out).

**`images`**

- `image_id` is the handbooks' own id (`WEB-0006_addax`, `fauna-table1_en`); an image shown in two articles has one row.
- `file` is the image's file name in the Image set package's `images/` folder (with a thumbnail of the same name in `images/thumbnails/`), and `width` and `height` its size there, which the Library uses for the placeholder's proportions. `file` is NULL when the image is not in the Image set package (no MARBLE image id, or no file in the image set); the Library then leaves it out.
- `collection`, `copyright`, `caption` and `description` are the handbook's. `copyright` is empty for UBS's own images.
- `marble_image_id` is the image's `Id` in the MARBLE image set, by which the Library will fetch the picture: the same id, or the same id once spaces are left aside (`UBS-0018_gate_locked_ bar_en`), or else the only image with the same number and language ending (IMAGES.XML spells `OAI-0074_watchtower_in_vineyeard`). NULL when the image set has none, which the build report lists.

**`word_articles`**

- One row per (word, article) pair found in **either** source: the article's own `references` sections, or the MARBLE index's `ThematicLinks` (`Fauna:2.2`, any case). `source` says which. The two overlap only in part (for Realia, 7,106 pairs are in both, 7,590 only in the handbook and 5,784 only in the index), so both are kept. Index links that name no article in the handbook are left out and counted in the build report.
- `book_num`, `chapter` and `verse` are read from the word id, in the Source text's versification (`Original`), as the Dictionary package's occurrences are.

**`entry_articles`**

- The dictionary entry of each linked word, through the English Dictionary package's `word_meanings` (the entry id is the lexical meaning's first six digits followed by nine zeros), and how many of the entry's words link to the article. The Library's **This word** group reads it, so a clicked word finds the articles linked to any occurrence of the same dictionary entry. Words the Dictionary package gives no meaning (left-out meanings, words without an entry) have no row here.

### Typical queries

- **This word:** `entry_articles` by (`lexicon`, `entry_id`), ordered by `word_count` descending.
- **This verse / chapter / book:** `word_articles` by (`book_num`, `chapter`, `verse`), (`book_num`, `chapter`) or `book_num` (index `word_articles_ref`), counted per article and ordered by that count; an article already listed in a narrower group is left out of a wider one.
- **Summary:** `articles` with its ancestors (by `parent_key`) for the path, the first `section_lemmas` rows for the lemmas, and `thumbnail_image_id` for the thumbnail.
- **Article:** `articles`, `sections` and `section_lemmas` by (`handbook`, `article_key`), its children (`parent_key`), and the `images` its paragraphs name.
- **Contents:** `articles` by `handbook`, ordered by `seq`.

### Open questions

- The Chinese files number a few articles differently from the English ones (Fauna has 119 articles in Chinese and 114 in English); a Chinese package is built only once the Library picks packages by interface language.
- How the Image set package reaches users' machines; see its open questions.

### Size

`MARBLE-en` (built 2026-12-20): 762 articles (Fauna 114, Flora 141, Realia 507), 2,427 sections, 2,205 lemmas, 749 images, all with a MARBLE image id; 26,447 word links (10,544 in both sources, 9,793 only in the handbooks, 6,110 only in the index) and 2,054 entry links. The database is **6.4 MB, 1.2 MB as `.xz`**. Its pictures come from the Image set package.

## Image set package (`MARBLE.images.sqlite`, format version 1, draft)

> **Draft for review** (2026-12-21). Written by `scripts/export_package.py` in marble-image-metadata (github.com/ubsicap/marble-image-metadata); read by the Library (`platform-lexical-tools/src/library/library-image-set.model.ts` in paranext-core).

One SQLite file with an `images/` folder beside it. It holds the **open** images and maps of the MARBLE image set: their descriptions in every language the set has, the Bible words each is linked to, their thematic links, and the dictionary entries of the linked words. The Library's **Images** and **Maps** tabs show them, and its **Encyclopedia** tab takes the Handbooks' pictures from it by MARBLE image id, so each picture is delivered once (user decisions, 2026-12-20 and 2026-12-21).

**Only open collections are in the package.** IMAGES.XML describes 5,702 images, most of them copyrighted (Ritmeyer, BiblePlaces, the British and Foreign Bible Society's Knowles drawings, the Netherlands Bible Society, the Satellite Bible Atlas and others). The package holds only the collections `UBS`, `WEB`, `OPEN-AI`, `PRITZ`, `BOOT` (the Alignment tool's open collections, uploaded as open access), `BIBLICA` (CC BY-SA 4.0) and `FAUNA` (the Handbooks' figures, CC BY-SA 4.0). The `BIL` collection (117 images) is left out altogether (user decision, 2026-12-21). The exporter still scales the restricted collections, into a local folder that is never published, so that its report gives the size of the whole set. Restricted images will reach entitled users by another route, not yet designed.

The exporter reads:

- `IMAGES.XML` in marble-image-metadata;
- the image files from the MARBLE Dropbox folder, `MARBLE/IMAGES/<Path>/<FileName>`;
- the English Dictionary package (`alignment/packages/MARBLE-en/MARBLE-en.dictionary.sqlite`), for the dictionary entry of each linked word.

It writes `packages/MARBLE-images/` (git-ignored) with the database, its `.xz` copy, `.sha256` files, `images/`, `build-info.json`, `LICENSE.md` and `SOURCE.md`, and `packages/restricted-images/` with the scaled restricted images. Core's `npm run install-image-set -- <folder>` copies a build into `assets/image-set/` (git-ignored). Nothing is published to paranext/dependencies yet: at this size the package must not come with every `npm install` or installer, and how users choose to download it is still to be decided (see open questions).

**Licence.** Each image keeps its own copyright, which the package records and the Library shows with the image. The descriptions and Bible references are © United Bible Societies. `LICENSE.md` lists the copyright lines with the number of images each covers.

### Tables

| Table              | One row per                               | Main columns                                                                                                                                                                                                                            |
| ------------------ | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package_info`     | setting (key/value)                       | `format` = `slt-image-set`, `format_version`, `collections`, `licence`, `image_max_size`, `map_max_size`, `thumbnail_max_size`, `dictionary_package_built_at`, `image_metadata_commit`, `image_metadata_working_tree_dirty`, `built_at` |
| `images`           | image or map                              | `marble_image_id`, `type` (`IMG`, `ILL`, `MAP` or empty), `collection`, `file`, `width`, `height`, `copyright`                                                                                                                          |
| `image_texts`      | image and language                        | `marble_image_id`, `language` (`en`, `es`, `pt`, `ru`, `zh-Hans`, `zh-Hant`), `title`, `description`, `subject`, `tags`                                                                                                                 |
| `image_references` | Bible word or range an image is linked to | `marble_image_id`, `first_word_id`, `last_word_id`, `book_num`, `first_chapter`, `first_verse`, `last_chapter`, `last_verse`                                                                                                            |
| `image_themes`     | thematic link                             | `marble_image_id`, `theme` (`Realia:1.5.3.7`, `Fauna:2.2`, or a code without prefix as IMAGES.XML gives it)                                                                                                                             |
| `entry_images`     | link from a dictionary entry to an image  | `lexicon` (`SDBH`/`SDBG`), `entry_id`, `marble_image_id`, `word_count`                                                                                                                                                                  |

### Meaning of the columns

**`images`**

- `marble_image_id` is the image's `Id` in IMAGES.XML (`WEB-0006_addax`, `BIBLICA-0001_…`).
- `type` is IMAGES.XML's: `IMG` (photograph), `ILL` (illustration), `MAP`; empty for the 75 images IMAGES.XML gives no type, which the Library shows as images.
- `file` is the image's name in `images/`: its id with any character other than letters, digits, `_`, `.` and `-` replaced by `_`, then `.webp`, so a reader can also compute it from the id. The image is scaled so that its longer side is at most 1,200 pixels (2,000 for maps, whose place names must stay readable) and saved as WebP (quality 82, and 90 for PNG sources, which are drawings, maps and tables); a 320-pixel copy with the same name is in `images/thumbnails/`. `file` is NULL when the file is missing from the image set or could not be read; the Library then leaves the image out. `width` and `height` are the scaled size.
- `copyright` is IMAGES.XML's line, shown with the image.

**`image_texts`**

- One row per language that gives the image a title, description, subject or tags. The Library shows the interface language's, else English, else any. `subject` is IMAGES.XML's subject list (`OBJECTS, TOOLS & TRADES; PEOPLE`); `tags` its keywords, which include Hebrew and Greek lemmas.

**`image_references`**

- One row per reference in IMAGES.XML: a 14-digit MARBLE word id, or a range of two. `first_word_id` and `last_word_id` are equal for a single word. A final `00000`/`01000` means the whole verse. `book_num`, the chapters and the verses are read from the word ids, in the Source text's versification (`Original`). A range that crosses into another book keeps its first book only.

**`entry_images`**

- The dictionary entry of each single word (not a verse or a range) an image is linked to, through the English Dictionary package's `word_meanings`, and how many of the entry's words link to the image. The Library's **This word** group reads it.

### Typical queries

- **This word:** `entry_images` by (`lexicon`, `entry_id`), ordered by `word_count` descending.
- **This verse:** `image_references` by `book_num`, where the verse lies between (`first_chapter`, `first_verse`) and (`last_chapter`, `last_verse`); **this chapter** where the chapter lies between `first_chapter` and `last_chapter`; **this book** by `book_num` (index `image_references_ref`). Each counted per image and ordered by that count; an image already listed in a narrower group is left out of a wider one. The Images tab leaves out maps and the Maps tab keeps only them.
- **Details:** `images`, its `image_texts`, `image_references` and `image_themes` by `marble_image_id`.

### Open questions

- How users choose to download the package, and where it is published: it is too large for every installer, and the paranext/dependencies repository is metered.
- How entitled users receive the restricted collections.
- The 29 WEB images whose copyright line is "Source unknown" are in the package; their status should be checked.
- Chinese, Spanish, Portuguese and Russian descriptions are in the package; whether their translations are cleared on the same terms as the English ones.

### Size

Built 2026-12-21 from IMAGES.XML's 5,702 images (2,110 open, 3,475 restricted, and the 117 BIL images left out):

- **The package:** 2,106 open images with a file (1,231 photographs, 258 illustrations, 543 maps, 74 without a type), 4,617 entry links. The database is **10.3 MB, 1.1 MB as `.xz`**; `images/` takes **351 MB** (images and thumbnails).
- **Not in the package:** four open images have no usable file in Dropbox: three OPEN-AI drawings, and `WEB-0817_snake`, whose file is truncated.
- **The restricted collections**, scaled the same way for the size report only: 3,392 images, **615 MB** (83 more have no file in Dropbox: 78 BiblePlaces, 5 Atlas).

The whole image set, scaled, therefore takes about **970 MB**.

## Textual notes package (`MARBLE.hottp.sqlite`, format version 1, draft)

> **Draft for review** (2026-12-21). Written by the Alignment tool's `clause-view/export_textual_notes.py`; read by the Library (`platform-lexical-tools/src/library/library-textual-notes.model.ts` in paranext-core).

One SQLite file, in English and French. It holds the **Textual notes** of the Hebrew Old Testament Text Project (HOTTP): the _Preliminary and Interim Report_ of the UBS Hebrew Old Testament Text Committee, which formed the basis of Barthélemy's _Critique textuelle de l'Ancien Testament_. The Library's **Textual notes** tab shows them; they cover the Old Testament only (user decision, 2026-12-21). Each note discusses one place in the text: its readings (the Masoretic text first), the committee's rating of the reading it prefers, the factors behind the decision, a literal translation, the renderings of five modern versions (RSV, NEB, BJ, LUT, TOB), a remark and a suggestion to translators. The package also holds the report's own explanation of the ratings (A to D) and the factors (1 to 15), which the Library shows when a reader points at one.

The exporter reads:

- the notes from marble-textual-commentary's `HOTTP.XML` (github.com/ubsicap/marble-textual-commentary), the master copy (user decision, 2026-12-21);
- the explanation of the ratings and the factors from UBS's open-licence release (`ubs-open-license/HOTTP/HOTTP-RATINGS-<EN|FR>.HTML` and `HOTTP-FACTORS-<EN|FR>.HTML`), the only place they are published. The release's own `HOTTP.XML` is compared with the master copy, and the build report says whether they differ (they are identical as of 2026-12-21);
- the WLC Source text package, only to count the note words that the Source text lacks.

It writes `packages/MARBLE-hottp/` with the database, a `.xz` copy, `.sha256` files, `build-info.json`, `LICENSE.md` and `SOURCE.md`. Only the `.xz` copy, its `.sha256` and the notices are published, to paranext/dependencies (`textual-notes-package/`); core's `npm install` downloads them into `assets/textual-notes-package/` (`lib/download-db.ts`). `npm run install-textual-notes-package -- <folder>` installs a local build there instead.

**Licence.** HOTTP is © United Bible Societies 1973-1980, 2003-2023, licensed under CC BY-SA 4.0 in UBS's open-licence release (`ubs-open-license/HOTTP/`). The package travels with its licence files.

### Tables

| Table              | One row per                                    | Main columns                                                                                                                                                                                                                              |
| ------------------ | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package_info`     | setting (key/value)                            | `format` = `slt-textual-notes`, `format_version`, `languages` (`en,fr`), `source` (`HOTTP`), `licence`, `hottp_commit`, `hottp_working_tree_dirty`, `open_licence_commit`, `alignment_commit`, `alignment_working_tree_dirty`, `built_at` |
| `notes`            | Textual note                                   | `note_id`, `seq`, `book_num`, `chapter`, `verse`, `last_chapter`, `last_verse`, `rating`, `preferred_source`                                                                                                                              |
| `note_texts`       | note and language                              | `note_id`, `language` (`en`, `fr`), `remark`, `suggestion`                                                                                                                                                                                |
| `readings`         | reading a note discusses                       | `note_id`, `seq`, `source`, `rating`, `factors` (JSON array)                                                                                                                                                                              |
| `reading_texts`    | reading and language                           | `note_id`, `reading_seq`, `language`, `literal`                                                                                                                                                                                           |
| `reading_versions` | modern version's rendering of a reading        | `note_id`, `reading_seq`, `seq`, `version`, `rendering`                                                                                                                                                                                   |
| `note_words`       | Source text word a note is about               | `marble_word_id`, `note_id`, `book_num`, `chapter`, `verse`                                                                                                                                                                               |
| `guide`            | block of the explanation of ratings or factors | `language`, `document` (`ratings`, `factors`), `seq`, `kind`, `key`, `text`                                                                                                                                                               |

### Meaning of the columns

**Markup.** `remark`, `suggestion`, `literal`, `rendering`, `source`, each item of `factors`, and `guide.text` are well-formed XML content, with `&amp;`, `&lt;` and `&gt;` escaped, and these elements only: `<heb>` and `<grk>` for a run of Hebrew or Greek (the source marks them with `<span class="hebrew">` in the English remarks and with `\heb …\heb*` and `\grk …\grk*` elsewhere), and, in `guide.text` only, `<b>` and `<i>`. The exporter stops on any other markup. A stray backslash in the source (a typing slip, as in `venant\du ciel`) becomes a space; the build report counts them.

**`notes`**

- `note_id` is the entry's `Id` in `HOTTP.XML` (`00001` to `04515`); `seq` is its position there, which is the order of the text.
- `book_num`, `chapter` and `verse` are the first verse the note's words are in, and `last_chapter` and `last_verse` the last (51 notes span two verses, five span three or four). They are read from the word ids, in the Source text's versification (`Original`). A note never spans two books.
- `rating` and `preferred_source` are those of the note's first rated reading, for the summary. 57 notes rate no reading ("See Remark"), and 57 rate two; seven ratings are not a plain letter (`B (Qere)`, `B (1°)`, `?`, and `a` or `c` in lower case) and are kept as given.

**`note_texts`**

- The remark and the suggestion, for each language that has either. French is missing for 23 notes; the Library then shows the English. Many suggestions only point to the remark ("See Remark", "See Remark 2").

**`readings`, `reading_texts`, `reading_versions`**

- One row per reading, in the note's order; the Masoretic text comes first. `source` is the reading in Hebrew; square brackets mean that it is reconstructed, with no direct Hebrew witness. It may also name a witness or the Ketiv and Qere (`ועמדו = Ketiv ועמדיו = Qere`, `[…] = LXX`).
- `rating` is A, B, C or D on the reading the committee prefers, and NULL on the others. `factors` lists the factors behind the decision as given, usually a number (`"14"`), sometimes with a comment (`"7(?)"`, `"4 (for/pour <heb>עם־שניהם</heb>)"`); the Library explains the number it begins with.
- `literal` is the reading's literal translation in English or French.
- `reading_versions` gives each version's rendering of the reading, in its own language: `RSV`, `NEB` (English), `BJ`, `TOB` (French), `LUT` (German).

**`note_words`**

- One row per (word, note) pair: the note's references, as 14-digit MARBLE word ids. 14 references are whole verses (a final `00000` or `01000`). The index's `TextualLinks` are not read: all of them are among the notes' own references. 172 word ids are not in the WLC Source text package; the Library still lists their notes under the verse.

**`guide`**

- The report's introduction, block by block: `kind` is `heading1`, `heading2`, `heading3`, `paragraph` or `item` (a list item). `document` `ratings` is the committee's basic principles, which define the ratings; `factors` lists the factors in their three groups (evaluation, modification, conjecture).
- `key` names the block that defines a rating (`A` to `D`, on its list item) or a factor (`1` to `15`, on its heading), and is NULL elsewhere. The Library shows that block when a reader points at a rating or a factor, and the whole document on request. In UBS's French file the heading of factor 1 is in English.

### Typical queries

- **This word:** `note_words` by `marble_word_id`, the occurrence the reader clicked; a textual note is about one place in the text, not about a lemma (user decision, 2026-12-21).
- **This verse / chapter / book:** `note_words` by (`book_num`, `chapter`, `verse`), (`book_num`, `chapter`) or `book_num` (index `note_words_ref`), one row per note, in `seq` order; a note already listed in a narrower group is left out of a wider one.
- **Summary:** `notes` (reference, `rating`, `preferred_source`) with the `suggestion` of the interface language, else English.
- **Note:** `notes`, `note_texts`, `readings`, `reading_texts` and `reading_versions` by `note_id`, and `note_words` for the words the Library outlines in SLT.
- **Explanation:** `guide` by (`language`, `document`, `key`), or the whole `document` ordered by `seq`.

### Open questions

- 172 note words have no counterpart in the WLC Source text package; whether marble-textual-commentary's Ketiv/Qere word numbers should follow WLC's.

### Size

Built 2026-12-21: 4,515 notes on all 39 books, 10,310 readings, 20,912 version renderings, 12,862 note words; 4,509 notes have English text and 4,492 French. The database is **6.2 MB, 1.5 MB as `.xz`**.
