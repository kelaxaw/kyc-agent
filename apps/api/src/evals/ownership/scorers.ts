import type { InvestigationInput } from '../../investigations/investigation-input.js';

import type { OwnershipReport } from '../../investigations/ownership/ownership-report.js';

export const scorerVersion = '1';

type EvaluatorParams = InvestigationInput & { output: OwnershipReport };

type Finding = OwnershipReport['ownership'][number];

export interface Score {
  name: 'ownership' | 'evidence' | 'missing_evidence';
  value: 0 | 1;
  comment: string;
}

function normalize(name: string) {
  return name.trim().toLowerCase();
}

function compareTuples(name: Score['name'], actual: unknown[][], expected: unknown[][]): Score {
  const counts = new Map<string, number>();

  function count(tuple: unknown[], increment: number) {
    const key = JSON.stringify(tuple);

    counts.set(key, (counts.get(key) ?? 0) + increment);
  }

  for (const tuple of actual) count(tuple, 1);

  for (const tuple of expected) count(tuple, -1);

  const differences: string[] = [];

  for (const [key, count] of counts) {
    if (count > 0) differences.push(`Unexpected ${key} × ${count}`);

    if (count < 0) differences.push(`Missing ${key} × ${-count}`);
  }

  return differences.length
    ? { name, value: 0, comment: differences.join('. ') }
    : { name, value: 1, comment: 'All entries match the revision reference.' };
}

export function evaluateOwnership({ output, expectedOutput }: EvaluatorParams): Score {
  const tuple = ({ owner, relationship, percent }: Finding) => [
    normalize(owner),
    relationship,
    percent,
  ];

  return compareTuples(
    'ownership',
    output.ownership.map(tuple),
    expectedOutput.ownership.map(tuple),
  );
}

export function evaluateMissingEvidence({ output, expectedOutput }: EvaluatorParams): Score {
  const tuple = ({ company, documentType }: OwnershipReport['missingEvidence'][number]) => [
    normalize(company),
    documentType,
  ];

  return compareTuples(
    'missing_evidence',
    output.missingEvidence.map(tuple),
    expectedOutput.missingEvidence.map(tuple),
  );
}

export function evaluateEvidence({ input, output, expectedOutput }: EvaluatorParams): Score {
  const visible = new Set(input.materials.map((material) => material.id));

  const key = ({ owner, relationship }: Finding) =>
    JSON.stringify([normalize(owner), relationship]);

  const expected = new Map(
    expectedOutput.ownership.map((finding) => [key(finding), new Set(finding.sourceIds)]),
  );

  const issues: string[] = [];

  if (expected.size && !output.ownership.length) issues.push('No ownership findings to cite.');

  for (const finding of output.ownership) {
    const cited = new Set(finding.sourceIds);

    const required = expected.get(key(finding));

    if (!required) issues.push(`${finding.owner}: unexpected ${finding.relationship} finding`);

    for (const id of cited) {
      if (!visible.has(id)) issues.push(`${finding.owner}: invisible material ${id}`);
      else if (required && !required.has(id))
        issues.push(`${finding.owner}: unexpected material ${id}`);
    }

    for (const id of required ?? []) {
      if (!cited.has(id)) issues.push(`${finding.owner}: missing material ${id}`);
    }
  }

  return issues.length
    ? { name: 'evidence', value: 0, comment: issues.join('. ') }
    : {
        name: 'evidence',
        value: 1,
        comment: 'Citations match the supporting materials for every reported finding.',
      };
}
