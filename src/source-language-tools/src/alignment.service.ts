import { DataProviderEngine } from '@papi/backend';
import type { DataProviderUpdateInstructions, IDataProviderEngine } from '@papi/core';
import type {
  AlignedChapter,
  AlignedChapterSelector,
  AlignmentDataTypes,
  AlignmentPackageInfo,
} from 'source-language-tools';
import { AlignmentPackages } from './alignment-packages.model';

/** Serves the installed Alignment packages to SLT's web views. The packages are read-only. */
export class AlignmentService
  extends DataProviderEngine<AlignmentDataTypes>
  implements IDataProviderEngine<AlignmentDataTypes>
{
  constructor(private alignmentPackages: AlignmentPackages) {
    super();
  }

  async getPackages(): Promise<AlignmentPackageInfo[]> {
    return this.alignmentPackages.getPackages();
  }

  async getChapter(selector: AlignedChapterSelector): Promise<AlignedChapter | undefined> {
    return this.alignmentPackages.getChapter(selector);
  }

  // Required by IDataProviderEngine; uses no instance state
  // eslint-disable-next-line @typescript-eslint/class-methods-use-this
  setPackages(): Promise<DataProviderUpdateInstructions<AlignmentDataTypes>> {
    throw new Error('Alignment packages are read-only');
  }

  // Required by IDataProviderEngine; uses no instance state
  // eslint-disable-next-line @typescript-eslint/class-methods-use-this
  setChapter(): Promise<DataProviderUpdateInstructions<AlignmentDataTypes>> {
    throw new Error('Alignment packages are read-only');
  }
}
