import { readFile } from 'node:fs/promises';

import { join } from 'node:path';

import { z } from 'zod';

import type { CaseContext } from '../../investigations/ownership/case-context.js';

import {
  OwnershipReportSchema,
  type OwnershipReport,
} from '../../investigations/ownership/ownership-report.js';

export interface OwnershipExperimentItem {
  input: CaseContext;
  expectedOutput: OwnershipReport;
  metadata: { caseId: string; revision: number; seed: number; scenarioId?: string };
}

export async function readOwnershipReference(
  root: string,
  caseId: string,
  revision: number,
  input: CaseContext,
) {
  const raw: unknown = JSON.parse(
    await readFile(join(root, 'eval', caseId, revision + '.json'), 'utf8'),
  );

  const reference = z
    .object({
      caseId: z.literal(caseId),
      revision: z.literal(revision),
      scenarioId: z.string().min(1),
      seed: z.int(),
      ...OwnershipReportSchema.shape,
    })
    .parse(raw);

  const { ownership, missingEvidence, scenarioId, seed } = reference;

  const visible = new Set(input.materials.map((material) => material.id));

  for (const finding of ownership) {
    for (const id of finding.sourceIds) {
      if (!visible.has(id)) throw new Error('Reference cites an unavailable material: ' + id);
    }
  }

  return {
    expectedOutput: { ownership, missingEvidence },
    metadata: { caseId, revision, scenarioId, seed },
  };
}
