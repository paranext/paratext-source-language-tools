# The Library follows the Alignment tool's design and replaces the current Dictionary

The Dictionary window (`platform-lexical-tools` in `paranext-core`) is rebuilt as the **Library**. It keeps the extension id and its pinned place in Simple mode's right column, but gives up its menu item to SLT: SLT is the one way in, and the Library opens when a word is clicked. The UI and the data are new:

- one tab per kind of background resource, the Dictionary first;
- summaries grouped as this word, this verse, this chapter and this book, with "more" links and image thumbnails;
- the full item in a floating window, as the Alignment tool shows it in a popup.

The current Dictionary was built without a full understanding of the SDBH/SDBG data structure, for example how lexical and contextual meanings relate. The SDBH editor reported the result: it shows contextual meanings where it should show lexical senses. The Alignment tool shows each lexical meaning as a card with its contextual meanings folded underneath, so it handles that structure correctly. Clicking a word in SLT calls a Library command that names the word occurrence. When the Library opens without one, it shows the selected word, or otherwise the first entry.

## Considered Options

- **Adapt the current Dictionary UI.** Rejected because of how it models the lexical data.
- **Build a new extension in the SLT repo and retire `platform-lexical-tools`.** Rejected: the Dictionary already has a place in both interface modes.
- **Show the entry in a dialog over the whole window.** Rejected: it needs 3–6 days of platform work, blocks the window, and Paratext 10 already has floating windows.
- **Tabs for the background resources inside SLT.** Rejected (decision of 27 Nov): SLT shows the text, the Library shows the resources.
