import assert from 'node:assert/strict';

import { execFile } from 'node:child_process';

import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';

import { tmpdir } from 'node:os';

import { join } from 'node:path';

import { promisify } from 'node:util';

const run = promisify(execFile);

const scratch = await mkdtemp(join(tmpdir(), 'kyb-leak-check-'));

const original = join(scratch, 'original');

const leaked = join(scratch, 'leaked');

function runG3(root) {
  return run(
    process.execPath,
    ['--test', '--test-name-pattern=^G3 ', 'data/kyb/test/generator.test.mjs'],
    {
      env: { ...process.env, KYB_TEST_DATASET: root },
    },
  );
}

try {
  await run('pnpm', [
    'generate:kyb',
    '--scenario',
    'corporate-owner',
    '--seed',
    '42',
    '--out',
    original,
  ]);

  await runG3(original);

  await cp(original, leaked, { recursive: true });

  const [caseId] = await readdir(join(leaked, 'cases'));

  const versions = join(leaked, 'cases', caseId);

  const earlyPath = join(versions, '1.json');

  const early = JSON.parse(await readFile(earlyPath, 'utf8'));

  const late = JSON.parse(await readFile(join(versions, '2.json'), 'utf8'));

  const extract = late.materials.find(({ fields }) =>
    fields.extractedText?.includes('Alice Smith'),
  );

  assert.ok(extract);

  early.materials.push(extract);

  await writeFile(earlyPath, JSON.stringify(early, null, 2));

  await assert.rejects(runG3(leaked), (error) => {
    assert.equal(error.code, 1);

    assert.match(error.stdout, /Revision 1 disclosed Alice Smith/);

    return true;
  });

  console.log(
    'G3 passed on the original. G3 failed on the disposable copy: Revision 1 disclosed Alice Smith.',
  );
} finally {
  await rm(scratch, { recursive: true, force: true });
}
