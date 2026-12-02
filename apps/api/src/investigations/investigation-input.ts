import { Injectable, ServiceUnavailableException } from '@nestjs/common';

import { listRevisions, readCase } from '../../../../data/kyb/readers.mjs';

import { readOwnershipReference } from '../evals/ownership/reference.js';

import { buildCaseContext, type CaseContext } from './ownership/case-context.js';

import type { OwnershipReport } from './ownership/ownership-report.js';

export const investigationInputs = Symbol.for('kyc.investigationInputs');

export interface InvestigationInput {
  input: CaseContext;
  expectedOutput: OwnershipReport;
  metadata: { caseId: string; revision: number; seed: number; scenarioId?: string };
}

export interface InvestigationInputReader {
  listRevisions(caseId: string): Promise<number[]>;

  load(caseId: string, revision: number): Promise<InvestigationInput>;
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
    const root = this.root;

    const input = buildCaseContext(await readCase({ root, caseId, revision }));

    return { input, ...(await readOwnershipReference(root, caseId, revision, input)) };
  }
}
