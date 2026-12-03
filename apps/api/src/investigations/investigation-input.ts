import { Injectable, ServiceUnavailableException } from '@nestjs/common';

import { listRevisions, readCase } from '../../../../data/kyb/readers.mjs';

import { buildCaseContext, type CaseContext } from './ownership/case-context.js';

export const investigationInputs = Symbol.for('kyc.investigationInputs');

export interface InvestigationInputReader {
  listRevisions(caseId: string): Promise<number[]>;

  load(caseId: string, revision: number): Promise<CaseContext>;
}

@Injectable()
export class FileInvestigationInputs implements InvestigationInputReader {
  private get root() {
    const root = process.env.KYB_DATASET_ROOT?.trim();

    if (!root) throw new ServiceUnavailableException('Synthetic dataset root is not configured.');

    return root;
  }

  listRevisions(caseId: string) {
    return listRevisions({ root: this.root, caseId });
  }

  async load(caseId: string, revision: number) {
    return buildCaseContext(await readCase({ root: this.root, caseId, revision }));
  }
}
