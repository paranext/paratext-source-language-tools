import { useEffect, useState } from 'react';
import papi, { logger } from '@papi/frontend';
import type { SerializedVerseRef } from '@sillsdev/scripture';
import { getErrorMessage } from 'platform-bible-utils';

// The Library (`platform-lexical-tools` in paranext-core) converts the same way, into the Source
// text's versification, in `use-source-text-scr-ref.hook.ts`, which has the tests. Keep the two
// alike.

/**
 * The versification a scroll group's reference is read in when no project set it. Paratext numbers
 * verses this way by default, and a project in it reads such a reference without converting it.
 */
const UNSTAMPED_VERSIFICATION = 'English';

/** Converts a reference from the frame it is in (a project, or none) into a standard versification */
function fromFrame(
  scrRef: SerializedVerseRef,
  projectId: string | undefined,
  versification: string,
) {
  if (!projectId)
    return papi.commands.sendCommand(
      'platformScripture.mapVerseRefBetweenVersifications',
      scrRef,
      UNSTAMPED_VERSIFICATION,
      versification,
    );
  return papi.commands.sendCommand(
    'platformScripture.mapVerseRefFromProjectToVersification',
    scrRef,
    projectId,
    versification,
  );
}

/** Converts a reference from a standard versification into a frame (a project, or none) */
function toFrame(scrRef: SerializedVerseRef, versification: string, projectId: string | undefined) {
  if (!projectId)
    return papi.commands.sendCommand(
      'platformScripture.mapVerseRefBetweenVersifications',
      scrRef,
      versification,
      UNSTAMPED_VERSIFICATION,
    );
  return papi.commands.sendCommand(
    'platformScripture.mapVerseRefFromVersificationToProject',
    scrRef,
    versification,
    projectId,
  );
}

/**
 * The scroll group's verse in a standard versification, such as the Aligned translation's.
 *
 * The scroll group's reference is numbered as the project that last set it numbers verses
 * (`sourceProjectId`), or in English when no project set it. With no versification yet, or when the
 * conversion fails, the numbers are used as they are. Until the first conversion arrives this is
 * `undefined`; after that it keeps the last converted verse while the next conversion is under
 * way.
 *
 * @param scrRef The scroll group's reference, in `sourceProjectId`'s numbering
 * @param sourceProjectId The project whose versification `scrRef` is in, if a project set it
 * @param versification The standard versification to convert into, named as in `ScrVersType`
 */
export function useScrRefInVersification(
  scrRef: SerializedVerseRef,
  sourceProjectId: string | undefined,
  versification: string | undefined,
): SerializedVerseRef | undefined {
  const [converted, setConverted] = useState<SerializedVerseRef | undefined>(undefined);
  const { book, chapterNum, verseNum } = scrRef;

  useEffect(() => {
    const asItIs: SerializedVerseRef = { book, chapterNum, verseNum };
    if (!versification) {
      setConverted(asItIs);
      return undefined;
    }
    let isCurrent = true;
    const convert = async () => {
      let result = asItIs;
      try {
        result = await fromFrame(asItIs, sourceProjectId, versification);
      } catch (e) {
        logger.warn(
          `Source Language Tools: could not convert ${book} ${chapterNum}:${verseNum} into the ${versification} versification: ${getErrorMessage(e)}`,
        );
      }
      if (isCurrent)
        setConverted({
          book: result.book,
          chapterNum: result.chapterNum,
          verseNum: result.verseNum,
        });
    };
    convert();
    return () => {
      isCurrent = false;
    };
  }, [book, chapterNum, verseNum, sourceProjectId, versification]);

  return converted;
}

/**
 * Sets the scroll group's reference to a verse numbered in a standard versification. The verse is
 * converted into the numbering of the project that set the group's reference, and stamped with that
 * project, so every view that follows the group converts it correctly. With no such project it is
 * converted into English and set with no project. With no versification, or when the conversion
 * fails, the verse is set with the numbers as they are and no project, rather than labelled with a
 * numbering it is not in.
 *
 * @param scrRefInVersification The verse, numbered in `versification`
 * @param versification The standard versification it is in, named as in `ScrVersType`
 * @param scrollGroupId The scroll group to set, if the web view follows one
 * @param sourceProjectId The project that set the group's reference, if a project set it
 * @param setScrRef The web view's own setter, for when there is no group or project to stamp
 */
export async function goToScrRefInVersification(
  scrRefInVersification: SerializedVerseRef,
  versification: string | undefined,
  scrollGroupId: number | undefined,
  sourceProjectId: string | undefined,
  setScrRef: (scrRef: SerializedVerseRef) => void,
): Promise<void> {
  if (!versification) {
    setScrRef(scrRefInVersification);
    return;
  }
  let projectScrRef: SerializedVerseRef;
  try {
    projectScrRef = await toFrame(scrRefInVersification, versification, sourceProjectId);
  } catch (e) {
    const { book, chapterNum, verseNum } = scrRefInVersification;
    logger.warn(
      `Source Language Tools: could not convert ${book} ${chapterNum}:${verseNum} from the ${versification} versification: ${getErrorMessage(e)}`,
    );
    setScrRef(scrRefInVersification);
    return;
  }
  if (scrollGroupId === undefined || !sourceProjectId) {
    setScrRef(projectScrRef);
    return;
  }
  await papi.scrollGroups.setScrRef(scrollGroupId, projectScrRef, sourceProjectId);
}
