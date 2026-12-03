import assert from 'node:assert/strict';

import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';

import { tmpdir } from 'node:os';

import { dirname, join } from 'node:path';

import test from 'node:test';

import { asCaseV2 } from './case-v2.mjs';

import { readCaseInput, resolveSource, toAgentContext } from './read-case.mjs';

test('an older case upgrades without splitting given names or inferring a check result', () => {
  const old = {
    schemaVersion: 1,
    checks: [],
    materials: [
      {
        id: 'D01',
        type: 'passport',
        origin: 'document',
        fields: { givenNames: 'Daniel Thibault' },
      },
    ],
  };

  const current = asCaseV2(old);

  assert.deepEqual(current.materials[0].ocr.fields, [
    { title: 'Given name(s)', value: 'Daniel Thibault' },
  ]);

  assert.deepEqual(current.checks, []);

  assert.deepEqual(asCaseV2(current), current);

  assert.equal(old.schemaVersion, 1);
});

test('the configured case directory preserves revision and registry evidence boundaries', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'kyc-case-test-'));

  const previous = process.env.KYC_CASE_DATA_DIR;

  process.env.KYC_CASE_DATA_DIR = root;

  t.after(async () => {
    if (previous === undefined) delete process.env.KYC_CASE_DATA_DIR;
    else process.env.KYC_CASE_DATA_DIR = previous;

    await rm(root, { recursive: true, force: true });
  });

  const initial = {
    schemaVersion: 2,
    caseId: 'K001',
    revision: 1,
    asOf: '2026-01-01',
    dataClass: 'synthetic',
    reviewType: 'onboarding',
    policyId: 'identity-v1',
    subject: { fullName: 'Avery Example', sourceId: 'D01' },
    materials: [
      {
        id: 'D01',
        type: 'application',
        origin: 'applicant',
        fields: { fullName: 'Avery Example' },
      },
    ],
    checks: [],
  };

  const newMaterial = {
    id: 'D02',
    type: 'utilityBill',
    origin: 'document',
    fields: { documentDate: '2026-01-02' },
  };

  const registryMaterial = {
    id: 'D03',
    type: 'registryRecord',
    origin: 'registry',
    fields: { companyName: 'Example Company' },
  };

  const sources = {
    D01: { url: 'https://example.test/application' },
    D02: { url: 'https://example.test/utility-bill' },
    D03: { url: 'https://example.test/registry-record' },
  };

  const generatedFiles = {
    'cases/K001/1.json': initial,
    'cases/K001/2.update.json': {
      schemaVersion: 2,
      caseId: 'K001',
      revision: 2,
      asOf: '2026-01-02',
      materials: [newMaterial],
      checks: [],
    },
    'registries/K001.json': [{ keys: ['Example Company'], material: registryMaterial }],
    'review/sources.json': { K001: { sources } },
  };

  for (const [relativePath, contents] of Object.entries(generatedFiles)) {
    const path = join(root, relativePath);

    await mkdir(dirname(path), { recursive: true });

    await writeFile(path, JSON.stringify(contents));
  }

  assert.deepEqual(await readCaseInput('K001'), initial);

  const second = await readCaseInput('K001', 2);

  assert.deepEqual(second.materials, [...initial.materials, newMaterial]);

  assert.deepEqual(await resolveSource('K001', 2, 'D02'), sources.D02);

  await assert.rejects(resolveSource('K001', 1, 'D02'), /unavailable/);

  await assert.rejects(readCaseInput('K001', 3));

  const query = ['example company'];

  assert.deepEqual((await readCaseInput('K001', 1, query)).materials, [
    ...initial.materials,
    registryMaterial,
  ]);

  assert.deepEqual(await resolveSource('K001', 1, 'D03', query), sources.D03);

  await assert.rejects(resolveSource('K001', 1, 'D03'), /unavailable/);

  assert.deepEqual(await readCaseInput('K001', 1, ['unknown company']), initial);

  const context = await toAgentContext(second);

  assert.deepEqual(Object.keys(context).sort(), [
    'asOf',
    'checks',
    'materials',
    'policy',
    'reviewType',
    'subject',
  ]);

  assert.deepEqual(context.materials, second.materials);

  assert.deepEqual(context.checks, []);

  assert.match(context.policy, /^Reconcile identity information/);
});
