import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';

import { basename, dirname, join, relative, resolve, sep } from 'node:path';

import { fileURLToPath } from 'node:url';

import { parseArgs } from 'node:util';

import Ajv2020 from 'ajv/dist/2020.js';

import addFormats from 'ajv-formats';

import { generateDataset } from './generate.mjs';

const checkout = await realpath(fileURLToPath(new URL('../../', import.meta.url)));

const generated = join(checkout, 'data', 'kyb', 'generated');

async function canonicalDestination(path) {
  try {
    return await realpath(path);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;

    return join(await canonicalDestination(dirname(path)), basename(path));
  }
}

async function writeDataset(output, seed, files) {
  const destination = output && (await canonicalDestination(resolve(output)));

  const parent = destination ? dirname(destination) : await canonicalDestination(generated);

  const fromCheckout = relative(checkout, parent);

  if (
    fromCheckout !== '..' &&
    !fromCheckout.startsWith('..' + sep) &&
    parent !== generated &&
    !parent.startsWith(generated + sep)
  ) {
    throw new Error(
      'For project output, omit --out or choose a directory under data/kyb/generated',
    );
  }

  if (destination) {
    try {
      if ((await readdir(destination)).length)
        throw new Error('Choose an empty or new output directory');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }

  await mkdir(parent, { recursive: true });

  const staging = await mkdtemp(join(parent, `.seed-${seed}-`));

  try {
    for (const [name, contents] of files) {
      const path = join(staging, name);

      await mkdir(dirname(path), { recursive: true });

      await writeFile(path, JSON.stringify(contents, null, 2) + '\n', 'utf8');
    }

    const result = destination ?? join(parent, basename(staging).slice(1));

    await rename(staging, result);

    return result;
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

try {
  const {
    values: { scenario, seed, out },
  } = parseArgs({
    options: { scenario: { type: 'string' }, seed: { type: 'string' }, out: { type: 'string' } },
  });

  if (!scenario || !/^-?\d+$/.test(seed) || !Number.isSafeInteger(Number(seed)) || out === '') {
    throw new Error(
      'Usage: pnpm generate:kyb --scenario <name|file.json> --seed <integer> [--out <directory>]',
    );
  }

  const input = /^[a-z0-9-]+$/.test(scenario)
    ? new URL('./scenarios/' + scenario + '.json', import.meta.url)
    : resolve(scenario);

  const { caseId, files } = generateDataset(
    JSON.parse(await readFile(input, 'utf8')),
    Number(seed),
  );

  const ajv = new Ajv2020();

  addFormats(ajv);

  const schema = JSON.parse(
    await readFile(new URL('./case-input.schema.json', import.meta.url), 'utf8'),
  );

  const validate = ajv.compile(schema);

  for (const [path, data] of files) {
    if (path.startsWith('cases/') && !validate(data))
      throw new Error(path + ': ' + ajv.errorsText(validate.errors));
  }

  const destination = await writeDataset(out, Number(seed), files);

  console.log(`Generated ${caseId} in ${destination}`);
} catch (error) {
  console.error(error.message);

  process.exitCode = 1;
}
