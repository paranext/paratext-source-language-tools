# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

A Platform.Bible / Paratext 10 **multi-extension** repo (forked from `paranext-multi-extension-template`) for **Source Language Tools (SLT)**. SLT is a window that shows a Hebrew/Aramaic/Greek **Source text** clause by clause, beside an **Aligned translation**, with its **Links** highlighted. It replaces Paratext 9's Source Language Tools and Enhanced Resources. Its one extension is `src/source-language-tools/` (manifest name `sourceLanguageTools`): `alignment-packages.model.ts` reads the packages through `papi.database`, `alignment.service.ts` serves them as the `sourceLanguageTools.alignments` data provider, and `source-language-tools.web-view.tsx` with `components/` draws the window.

**Read these first:**

- [GLOSSARY.md](GLOSSARY.md): the vocabulary. Use its terms and avoid the ones it lists under _Avoid_.
- [docs/adr/](docs/adr/): the decisions and their reasons.
- The section "SLT, the Library and the Alignment tool" in the workspace `C:\GitHub\paratext\CLAUDE.md`: the full scope and what is still open.

**Key points:**

- SLT is modeled on the **Alignment tool** at `C:\GitHub\alignment`, a private repo. Its `README.md` is the specification; its viewer is `clause-view/index.html`.
- SLT **only displays** alignments. Links are corrected in the Alignment tool, never here.
- SLT reads prebuilt **Resource packages** made by the Alignment tool: SQLite files whose format is in [docs/resource-packages.md](docs/resource-packages.md). It never reads MACULA or Burrito files itself. Source words are identified by MARBLE word id.
- Clicking a word hands off to the **Library** (the window the current UI calls "Dictionary"), a rebuild of `paranext-core/extensions/src/platform-lexical-tools`, through a command that names the word occurrence. Entries, images, maps, handbooks and other resources are shown there, not in SLT.
- Open-access data ships with the extension: WLC and SBLGNT, with BSB (the default), WEB, LSG, ASVD, ONAV or SCB. Encumbered packages are installed by entitlement, never bundled.
- The product requirements are in the PRD "Exegetical research in the Source Languages"; the workspace CLAUDE.md summarises its decisions (layout, toolbar, right-click menu, this cycle's scope).

## Sibling repos (expected next to this one in `C:\GitHub\paratext\`)

- `paranext-core`: the Platform.Bible app (public, open source). **Required.** `package.json` resolves `platform-bible-utils`, `platform-bible-react` and `papi-dts` from `file:../paranext-core/lib/...`, `tsconfig.json` reads types from `../paranext-core/lib` and `../paranext-core/dev-appdata/cache/extension-types`, and `npm start` runs `npm run start` inside `../paranext-core`. If core is somewhere else, fix those paths. Its `CLAUDE.md` and `.context/standards/` are the reference for PAPI, data providers, web views, contributions, localization and `platform-bible-react` components; start with `Extension-Development-Guide.md`, `Entry-Point-Guide.md` and `Component-Selection-Quick-Reference.md`.
- **The existing dictionary pipeline** shows how a prebuilt database is published and downloaded today. Resource packages will be published the same way, but the Alignment tool will build them, and they will replace `lexical.db` in due course. `marble-tools` (`npm run convert-sdbh` / `convert-sdbg`, then `import-*-to-sqlite`; schema in `sql/schema.sql`) turns the MARBLE lexicon XML into a SQLite DB. Its `Build English Database` workflow publishes the result to `dependencies/lexical-db/lexical.db.xz` (Git LFS, with `.sha256`, `LICENSE.md` and `SOURCE.md`). Core's `extensions/src/platform-lexical-tools` downloads that DB at `npm install` (`lib/download-db.ts`) and serves it as the Dictionary. Licence files must travel with any data (UBS content is partly CC BY-SA 4.0 and partly redistributable only within Paratext).
- `marble-tools` expects `marble-lexicon`, `marble-indexes`, `marble-mappings` and `marble-enhanced-resources` as its siblings. The real clones live in `C:\GitHub\`. `C:\GitHub\paratext\marble-lexicon`, `marble-indexes` and `marble-mappings` are directory junctions pointing to them, so `../marble-lexicon` resolves. Changes made through a junction change the real repo. `marble-enhanced-resources` isn't cloned locally.
- `paratext-10-studio`: private build scripts only. They clone core, apply `repo-patches/paranext-core.patch`, and bundle the `extensionRepos` listed in `productInfo.json` into the Paratext 10 app. This repo is not listed there yet. It will be added once SLT works end to end. Default to public code. Private front-end code goes in the private `paratext-bible-internal-extensions` repo. Private code that must live inside core goes only in the patch: hard-coded secrets, Send/Receive over `ParatextData.dll`, and similar. **Never commit inside `paratext-10-studio/temp-build/*`**. Read its `AGENTS.md` before touching it.

## Commands

```bash
npm install                 # also adds template git remotes (lib/add-remotes.ts)
npm start                   # watch-build + launch paranext-core with --extensionDirs ./dist
npm run build               # one-off dev build into dist/
npm run watch
npm run lint                # eslint (scripts) + stylelint (css/scss)
npm run lint-fix
npm run format:check        # prettier; CI runs this and lint
npm run install-packages [-- <dir>]   # copy Source text and Alignment packages into src/source-language-tools/assets/packages/ (gitignored); default ../../alignment/packages
npm run package             # production build + zip into release/
npm run create-extension -- <kebab-name>   # add a new extension under src/ (needs a clean working tree)
npm run update-from-templates              # pull template updates (needs a clean working tree)
npm run bump-versions -- <version>
```

There is no test runner configured. CI (`.github/workflows/lint.yml`) checks out paranext-core beside this repo, runs `npm run stage-dev-packages` in core, `npm ci` here, then `format:check` and `lint`. If local installs of the `file:` packages misbehave, run `npm run stage-dev-packages` in core first.

## Architecture

- **One extension = one folder under `src/`** that has a `manifest.json`. The root `package.json` uses npm workspaces `src/*`. Each extension has `src/main.ts` (entry, with `activate`/`deactivate`), `src/types/<name>.d.ts` (the extension's public API as seen through the `papi`), `contributions/` (menus, settings and similar JSON referenced from the manifest), `assets/` (served via the `papi-extension:` protocol, including `displayData.json` and localized descriptions), and `public/`.
- **Extensions never import each other.** They talk only through the `papi` (commands, network objects, data providers, web views). Cross-extension types come from the `.d.ts` modules.
- **Two-step webpack build** (`webpack.config.ts` → `webpack/webpack.config.web-view.ts`, then `webpack/webpack.config.main.ts`):

  1. Every `*.web-view.tsx` is bundled on its own into a temporary folder next to it.
  2. Each extension's `main.ts` is bundled into a single file in `dist/<extension>/`, with the web views injected as strings.

  Only the modules in `externals` (`webpack/webpack.config.base.ts`) are supplied by Platform.Bible at runtime: `react`, `react-dom`, `@papi/backend`, `@papi/core`, `@papi/frontend`, `@papi/frontend/react`, `@sillsdev/scripture`, `platform-bible-utils` and `crypto`. Everything else, `platform-bible-react` included, gets bundled into each web view or main file. Use `@papi/backend` in `main.ts` and `@papi/frontend` in web views.

- **Import suffixes:** `?inline` imports a file as a string after the loaders run, which is how a web view's component and its SCSS reach `papi.webViews`. `?raw` imports it untransformed.
- In watch mode, a **new** `*.web-view.tsx` isn't picked up until you restart webpack or save an existing web view.
- **Tailwind** is configured like `platform-bible-react`. Classes need the `tw:` prefix (`tw:bg-primary`). Turn it on in a web view by `@use`-ing the extension's `src/tailwind` in its SCSS. Preflight is on; prefer `@tailwindcss/typography` for flowing text.
- `lib/` holds the repo-maintenance scripts (template sync, create-extension, version bump, zipping). `webpack/notices-build-id.ts` writes `.notices/` for core's third-party-notices generator.

## Git history rules (template sync)

`create-extension` and `update-from-templates` rely on `git subtree --squash` commits (lines starting `git-subtree-dir:` / `git-subtree-split:`). Don't squash or rebase PRs that contain them. Merge with a merge commit whose **body is empty** (`gh pr merge --merge --body ""`). Otherwise the next template update can quietly reset an extension's files. To rename an extension, follow the README ("Renaming an extension" / "Re-linking an extension to the template"); don't just rename the folder.
