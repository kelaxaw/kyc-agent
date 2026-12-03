import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';

import { tmpdir } from 'node:os';

import { join } from 'node:path';

import { execFileSync } from 'node:child_process';

import { afterAll, beforeAll, expect, it, vi } from 'vitest';

import { readOwnershipReference } from '../evals/ownership/reference.js';

import { FileInvestigationInputs } from './investigation-input.js';

const reader = new FileInvestigationInputs();

let root: string;

let caseId: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'ownership-input-'));

  execFileSync(
    process.execPath,
    ['data/kyb/cli.mjs', '--scenario', 'corporate-owner', '--seed', '42', '--out', root],
    {
      cwd: new URL('../../../../', import.meta.url),
    },
  );

  [caseId] = await readdir(join(root, 'cases'));

  vi.stubEnv('KYB_DATASET_ROOT', root);
});

afterAll(async () => {
  vi.unstubAllEnvs();

  await rm(root, { recursive: true, force: true });
});

it('passes the complete ordered materials and correct review date for each snapshot', async () => {
  expect(await reader.listRevisions(caseId)).toEqual([1, 2]);

  for (const revision of [1, 2]) {
    const snapshot = JSON.parse(
      await readFile(join(root, 'cases', caseId, revision + '.json'), 'utf8'),
    );

    const input = await reader.load(caseId, revision);

    expect(input).toEqual({
      reviewDate: revision === 1 ? '2026-11-20' : '2026-11-25',
      subject: snapshot.subject,
      materials: snapshot.materials,
    });

    const { metadata } = await readOwnershipReference(root, caseId, revision, input);

    expect(metadata).toEqual({ caseId, revision, seed: 42, scenarioId: 'corporate-owner' });
  }
});

it('rejects mismatched references and citations outside the selected snapshot', async () => {
  const path = join(root, 'eval', caseId, '1.json');

  const reference = JSON.parse(await readFile(path, 'utf8'));

  await writeFile(path, JSON.stringify({ ...reference, revision: 2 }));

  const input = await reader.load(caseId, 1);

  await expect(readOwnershipReference(root, caseId, 1, input)).rejects.toThrow();

  reference.ownership[0].sourceIds = ['future-material'];

  await writeFile(path, JSON.stringify(reference));

  await expect(readOwnershipReference(root, caseId, 1, input)).rejects.toThrow('future-material');
});
