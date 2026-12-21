# Source Language Tools

A Paratext 10 window that shows a **Source text** side by side with an **Aligned translation**, so that translators can see which words of the translation render which Hebrew, Aramaic or Greek words.

## Language

**Source Language Tools (SLT)**:
The Paratext 10 window that displays an **Alignment**. It shows alignments but never edits them, and it replaces both Paratext 9's Source Language Tools and Enhanced Resources.
_Avoid_: Enhanced Resources, clause view, alignment viewer

**Source text**:
A Hebrew/Aramaic or Greek edition of the Bible that an **Alignment** is anchored on: WLC or BHS for the Old Testament, SBLGNT or GNT5 for the New Testament, Rahlfs-Hanhart for the deuterocanonical books. Paratext's interface calls it the source language.
_Avoid_: original, original text, source language text

**Aligned translation**:
A published translation whose words are linked to the words of a **Source text**. The translator picks one to show. It is never the translator's own project. Paratext's interface calls it an Enhanced Resource and labels it with a plus sign, for example "BSB+".
_Avoid_: target text, reference text, version, resource; Enhanced Resource outside the interface

**Alignment**:
The set of **Links** between one **Source text** and one **Aligned translation**.
_Avoid_: mapping (that word is reserved for the UBS MARBLE mapping files the alignment is made from)

**Background resource**:
Reference material linked to words, verses, chapters or books of a **Source text**: dictionary entries, thematic handbooks, textual commentary, images, maps, videos, articles and study Bible sections.
_Avoid_: MARBLE resource, enhanced resource, resource (alone)

**Library**:
The Paratext 10 window that shows the **Background resources** for a passage or a clicked word, with one tab per kind; the first tab is the Dictionary. Each tab lists summaries, and a summary opens the full item in a floating window. It replaces the Paratext 10 Dictionary window.
_Avoid_: Dictionary (for the whole window), Background Resources, Enhanced Resources, resource panel

**Encyclopedia**:
The **Library** tab for the thematic handbooks (Animals, Plants, Human-made Things and the like), whose articles Paratext 9 showed as an Enhanced Resource's Encyclopedia.
_Avoid_: thematic dictionary, handbook (for the tab)

**Handbook**:
One of the UBS thematic handbooks the **Encyclopedia** shows: Fauna (Animals in the Bible), Flora (Plants and Trees in the Bible) and Realia (Human-made Things in the Bible). Its **Handbook articles** form a tree of numbered topics (Fauna › 2 Mammals › 2.3 Apes › 2.3.1 Baboon).
_Avoid_: thematic lexicon (the source files' own name), FFR

**Handbook article**:
One numbered topic of a **Handbook**, with its Hebrew or Greek words and their verses, and sections such as Discussion, Description and Translation. It is linked to the Source text words it is about, and opens in a floating window.
_Avoid_: article (alone: the Articles tab is a different resource), entry (a dictionary's)

**Textual note**:
One entry of the UBS Hebrew Old Testament Text Project's report (HOTTP), the textual commentary the **Library**'s Textual notes tab shows. It discusses one place in the Old Testament text: the readings, the committee's rating (A to D) of the one it prefers, the factors behind the decision, a remark and a suggestion to translators.
_Avoid_: textual commentary (for one note), HOTTP entry, critical note

**Alignment tool**:
The standalone application in which **Alignments** are built and corrected and from which every **Resource package** is made. **SLT** and the **Library** follow its design.
_Avoid_: prototype, original tool, clause view

**Resource package**:
A prebuilt, read-only bundle of data made by the **Alignment tool**: a **Source text**, an **Alignment**, a dictionary, or a collection of other **Background resources**. A Source text is delivered once and shared by every **Aligned translation** aligned to it.
_Avoid_: database, download, data package

**Link**:
A connection between one or more words of the **Source text** and one or more words of the **Aligned translation**.
_Avoid_: alignment (for a single connection), mapping
