# Source texts and Alignments are delivered in separate packages

A **Source text** (WLC, SBLGNT, later BHS and GNT5) is delivered once, in its own **Source text package**. Each **Aligned translation** comes with one **Alignment package** per Source text it is aligned to (`BSB.WLC`, `BSB.SBLGNT`). The Alignment package holds the translation's words, the clause layout beside them, and the Links. It names Source text words by their MACULA id and doesn't copy them.

In format version 1, every Alignment package carried the whole Source text: its words, lemmas, glosses, morphology, roles and sense ids. That was 607,217 rows repeated in each of the five open translations, and more again for every encumbered translation installed later. There will be two editions of each Testament (WLC and BHS, SBLGNT and GNT5) and many translations in many languages, so the repetition grows with every package. A correction to MACULA (morphology, a sense id) would also mean rebuilding every translation.

What stays in the Alignment package:

- **The clause skeleton.** Its verses, lines and indentation match the Source text package exactly. It also has rows of translation text without Source text, and translation verse labels and headings, which differ per translation. SLT reads the skeleton from the Alignment package, and each line points at its Source text line by key.
- **Glosses in the translation's language**, only where they differ from the Source text package's English gloss (ASVD's Arabic glosses, for example).

A Source text package records a content hash per book, and the Alignment package records the hash it was built against. SLT doesn't show a book whose hashes disagree. An Alignment package built against one Source text edition can therefore never be shown against another.

## Considered Options

- **Keep one self-contained package per translation** (format version 1). Rejected: it repeats the Source text in every package, and a MACULA correction needs every translation rebuilt.
- **One package per translation covering both Testaments, with the Source text split out.** Rejected: the OT and NT can have different Source text editions (WLC with GNT5, BHS with SBLGNT), each with its own entitlement, so one Alignment package per pair is clearer.
- **Attach the Source text package to the Alignment package in SQL** (`ATTACH DATABASE`). Not possible: `papi.database` opens each file on its own, so SLT reads the two and joins them in code.
