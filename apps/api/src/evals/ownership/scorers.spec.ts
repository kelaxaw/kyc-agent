import { describe, expect, it } from 'vitest';

import type { InvestigationInput } from '../../investigations/investigation-input.js';

import type { OwnershipReport } from '../../investigations/ownership/ownership-report.js';

import { evaluateEvidence, evaluateMissingEvidence, evaluateOwnership } from './scorers.js';

const reference: OwnershipReport = {
  ownership: [
    { owner: 'Harbor Ltd.', relationship: 'direct', percent: 45, sourceIds: ['register'] },
    {
      owner: 'Lee Green',
      relationship: 'indirect',
      percent: 45,
      sourceIds: ['register', 'extract'],
    },
  ],
  missingEvidence: [],
};

function item() {
  const input: InvestigationInput = {
    input: {
      reviewDate: '2026-11-25',
      subject: {
        legalName: 'Test Ltd.',
        jurisdiction: 'GB',
        registrationNumber: '1',
        sourceId: 'form',
      },
      materials: ['form', 'register', 'extract'].map((id) => ({
        id,
        origin: 'registry',
        type: 'document',
        fields: {},
      })),
    },
    expectedOutput: structuredClone(reference),
    metadata: { caseId: 'test', revision: 2, seed: 42 },
  };

  return { ...input, output: structuredClone(reference) };
}

function values(params: ReturnType<typeof item>) {
  return [evaluateOwnership(params), evaluateEvidence(params), evaluateMissingEvidence(params)].map(
    (s) => s.value,
  );
}

describe('independent ownership scores', () => {
  it('accepts changes in order, name case and surrounding whitespace', () => {
    const params = item();

    params.output.ownership.reverse();

    params.output.ownership[0].sourceIds.reverse();

    params.output.ownership[0].owner = ' LEE GREEN ';

    expect(values(params)).toEqual([1, 1, 1]);
  });

  it('distinguishes wrong percentages, omitted findings and duplicates from citation errors', () => {
    const params = item();

    params.output.ownership[1].percent = 100;

    expect(values(params)).toEqual([0, 1, 1]);

    params.output.ownership.pop();

    expect(values(params)).toEqual([0, 1, 1]);

    params.output = structuredClone(reference);

    params.output.ownership.push(params.output.ownership[0]);

    expect(values(params)).toEqual([0, 1, 1]);
  });

  it('identifies missing, unexpected and invisible support for a finding', () => {
    const params = item();

    params.output.ownership[1].sourceIds = ['extract', 'form', 'unknown'];

    expect(values(params)).toEqual([1, 0, 1]);

    const { comment } = evaluateEvidence(params);

    for (const text of ['Lee Green', 'register', 'form', 'unknown'])
      expect(comment).toContain(text);

    params.output.ownership[1].sourceIds = [];

    expect(values(params)).toEqual([1, 0, 1]);
  });

  it('detects early disclosure of a future owner and material', () => {
    const params = item();

    params.expectedOutput.ownership.pop();

    params.input.materials.pop();

    expect(values(params)).toEqual([0, 0, 1]);

    expect(evaluateEvidence(params).comment).toContain('extract');
  });

  it('rejects empty findings when the revision has expected owners', () => {
    const params = item();

    params.output.ownership = [];

    expect(values(params)).toEqual([0, 0, 1]);
  });

  it('compares missing document requests including multiplicity and legal suffixes', () => {
    const params = item();

    params.output.missingEvidence.push({
      company: 'Harbor Ltd.',
      documentType: 'shareholderExtract',
    });

    expect(values(params)).toEqual([1, 1, 0]);

    params.expectedOutput.missingEvidence.push({
      company: ' HARBOR LTD. ',
      documentType: 'shareholderExtract',
    });

    expect(values(params)).toEqual([1, 1, 1]);

    params.output.missingEvidence.push(params.output.missingEvidence[0]);

    expect(values(params)).toEqual([1, 1, 0]);

    params.output.missingEvidence.pop();

    params.output.missingEvidence[0].company = 'Harbor';

    expect(values(params)).toEqual([1, 1, 0]);
  });
});
