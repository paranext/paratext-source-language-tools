# SLT and the Library display prebuilt Resource packages

SLT and the Library only display data. They never read the raw sources (MACULA trees, Scripture Burrito alignments, MARBLE mapping and lexicon XML), and they never edit links. Everything they show comes from Resource packages that the Alignment tool builds. This leaves the Alignment tool as the single place where alignments are built and corrected, and where the clause layout, the inferred links and the dictionary preparation already work. Source words are identified by their MARBLE word id in every package. In the Old Testament, WLC morphs map to it through MACULA; in the New Testament, SBLGNT words map to it through `SBLGNT-MARBLE-map.tsv`. Dictionary senses are found through that id and the SDBH/SDBG index, never through MACULA's own SDBH sense ids, which are out of date.

A Resource package is a read-only SQLite database, opened through Paratext 10's database service. The Dictionary already uses that service for `lexical.db`, and SQLite lets SLT load one chapter at a time instead of a whole book of JSON. The open-access packages ship with the extension: like `lexical.db`, they are published to `paranext/dependencies` with their licence and source files and downloaded at build time. People install the packages they are entitled to themselves, and access checks apply to them. These include encumbered Aligned translations and Source texts such as BHS and GNT5, once permissions are in place. SLT's own picker ("Choose texts") chooses among the installed packages. The format doesn't depend on the delivery mechanism, so the same files can be bundled, installed or served. The format is described in [docs/resource-packages.md](../resource-packages.md).

Paratext 9's installed Enhanced Resources are not read. They are regenerated for Paratext 10 as Resource packages.

## Considered Options

- **SLT reads the Alignment tool's viewer data (`data-*/<BOOK>.js`) directly.** Rejected: those files are the viewer's internal format, with positional arrays whose meaning is defined only in `index.html`. They keep only hover groups, not the precise links, and some of them mix in the encumbered GNT5.
- **SLT reads the Burrito and MACULA files and works out clause lines itself.** Rejected: it would duplicate the Alignment tool's Python layout logic in TypeScript, and the two copies would drift apart.
- **SLT reads Paratext 9's installed Enhanced Resources.** Rejected: they lack clause lines, full morphology and the inferred links, and their format is tied to Paratext 9.
- **SLT fetches everything from a server such as align.nida.bible at run time.** Rejected for alignments and dictionaries. How background media reach Paratext 10 is still open; the Paratext 9 media server is under consideration.
- **Link editing in Paratext.** Rejected: corrections stay in the Alignment tool.
