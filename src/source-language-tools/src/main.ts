import papi, { logger } from '@papi/backend';
import type {
  ExecutionActivationContext,
  IWebViewProvider,
  OpenWebViewOptions,
  SavedWebViewDefinition,
  ScrollGroupScrRef,
  WebViewDefinition,
} from '@papi/core';
import { getErrorMessage } from 'platform-bible-utils';
import type { WordOccurrence } from 'source-language-tools';
import sourceLanguageToolsWebView from './source-language-tools.web-view?inline';
import sourceLanguageToolsStyles from './source-language-tools.web-view.scss?inline';
import tailwindStyles from './tailwind.css?inline';
import { AlignmentPackages } from './alignment-packages.model';
import { AlignmentService } from './alignment.service';

const SLT_WEB_VIEW_TYPE = 'sourceLanguageTools.sourceLanguageTools';
/** Set while SLT is active, so menus elsewhere can offer it (see the Scripture editor's menus) */
const IS_ACTIVE_CONTEXT_KEY = 'sourceLanguageTools.isActive';
const SLT_TITLE_KEY = '%sourceLanguageTools_title%';

interface SltWebViewOptions extends OpenWebViewOptions {
  scrollGroupScrRef?: ScrollGroupScrRef;
}

const sltWebViewProvider: IWebViewProvider = {
  async getWebView(
    savedWebView: SavedWebViewDefinition,
    options: SltWebViewOptions,
  ): Promise<WebViewDefinition | undefined> {
    if (savedWebView.webViewType !== SLT_WEB_VIEW_TYPE)
      throw new Error(
        `${SLT_WEB_VIEW_TYPE} provider received request to provide a ${savedWebView.webViewType} web view`,
      );

    const interfaceMode = await papi.settings.get('platform.interfaceMode').catch((e): 'simple' => {
      logger.warn(`Could not read the interface mode; assuming Simple: ${getErrorMessage(e)}`);
      return 'simple';
    });

    return {
      ...savedWebView,
      title: SLT_TITLE_KEY,
      content: sourceLanguageToolsWebView,
      styles: `${tailwindStyles}\n${sourceLanguageToolsStyles}`,
      iconName: 'book-open',
      // In Simple mode SLT follows the Scripture editor, which is on scroll group 0
      scrollGroupScrRef:
        interfaceMode === 'simple'
          ? 0
          : (options.scrollGroupScrRef ?? savedWebView.scrollGroupScrRef),
    };
  },
};

async function openSourceLanguageTools(editorWebViewId?: string): Promise<string | undefined> {
  let scrollGroupScrRef: ScrollGroupScrRef | undefined;
  if (editorWebViewId) {
    try {
      const editor = await papi.webViews.getOpenWebViewDefinition(editorWebViewId);
      scrollGroupScrRef = editor?.scrollGroupScrRef;
    } catch (e) {
      logger.warn(`Could not read web view ${editorWebViewId}: ${getErrorMessage(e)}`);
    }
  }
  const options: SltWebViewOptions = { existingId: '?', bringToFront: true, scrollGroupScrRef };
  // TODO: In Simple mode SLT replaces Model text in the left column; that needs a change to core's
  // Simple layout. Until then it opens beside the current tab group. Its Simple-mode menu entry
  // (Tools and resources, in place of Dictionary) belongs in platform-scripture-editor's
  // menus.json: core rejects menu items one extension adds to another's web view.
  return papi.webViews.openWebView(
    SLT_WEB_VIEW_TYPE,
    { type: 'panel', direction: 'right' },
    options,
  );
}

async function showWordInLibrary(occurrence: WordOccurrence): Promise<void> {
  try {
    await papi.commands.sendCommand('platformLexicalTools.showWord', occurrence);
  } catch (e) {
    logger.warn(`Could not show ${occurrence.lemma} in the Library: ${getErrorMessage(e)}`);
  }
}

export async function activate(context: ExecutionActivationContext): Promise<void> {
  logger.debug('Source Language Tools is activating');

  const alignmentPackages = new AlignmentPackages();
  await alignmentPackages.open();

  const [webViewProvider, alignmentService, openCommand, showWordCommand] = await Promise.all([
    papi.webViewProviders.registerWebViewProvider(SLT_WEB_VIEW_TYPE, sltWebViewProvider),
    papi.dataProviders.registerEngine(
      'sourceLanguageTools.alignments',
      new AlignmentService(alignmentPackages),
    ),
    papi.commands.registerCommand('sourceLanguageTools.open', openSourceLanguageTools, {
      method: {
        summary: 'Open Source Language Tools, or bring it to the front if it is open',
        params: [
          {
            name: 'editorWebViewId',
            required: false,
            summary: 'The Scripture editor whose scroll group SLT should follow',
            schema: { type: 'string' },
          },
        ],
        result: {
          name: 'return value',
          summary: 'The id of the SLT web view, or undefined if it could not be shown',
          schema: { type: 'string' },
        },
      },
    }),
    papi.commands.registerCommand('sourceLanguageTools.showWordInLibrary', showWordInLibrary, {
      method: {
        summary: 'Show the Library for a word occurrence clicked in Source Language Tools',
        params: [
          {
            name: 'occurrence',
            required: true,
            summary: 'The word occurrence',
            schema: { type: 'object' },
          },
        ],
        result: { name: 'return value', summary: 'Nothing', schema: { type: 'null' } },
      },
    }),
  ]);

  context.registrations.add(webViewProvider, alignmentService, openCommand, showWordCommand, () =>
    alignmentPackages.dispose(),
  );

  // The Scripture editor's Simple-mode Tools and resources menu shows SLT in place of Dictionary
  // while this key is set. Set it last, once `sourceLanguageTools.open` is registered.
  papi.contextKeys.set(IS_ACTIVE_CONTEXT_KEY, true);
  context.registrations.add(() => {
    papi.contextKeys.remove(IS_ACTIVE_CONTEXT_KEY);
    return true;
  });
}

export async function deactivate(): Promise<boolean> {
  logger.debug('Source Language Tools is deactivating');
  return true;
}
