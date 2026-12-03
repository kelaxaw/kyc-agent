import { readFile } from 'node:fs/promises';

import { fileURLToPath } from 'node:url';

import { resolve } from 'node:path';

import { asCaseV2 } from './case-v2.mjs';

const moduleDirectory = fileURLToPath(new URL('.', import.meta.url));

async function readJson(root, path) {
  return JSON.parse(await readFile(resolve(root, path), 'utf8'));
}

function caseDataDirectory() {
  return process.env.KYC_CASE_DATA_DIR || moduleDirectory;
}

function checkReferences(snapshot) {
  const ids = new Set(snapshot.materials.map(({ id }) => id));

  if (ids.size !== snapshot.materials.length) {
    throw new Error(`Duplicate material ID in ${snapshot.caseId}`);
  }

  for (const record of [snapshot.subject, ...snapshot.checks]) {
    if (!ids.has(record.sourceId)) {
      throw new Error(`Missing source ${record.sourceId} in ${snapshot.caseId}`);
    }
  }
}

// Resolve an explicit revision. Reading the initial state never requires opening an update.
export async function readCaseInput(caseId, revision = 1, registryQueries = []) {
  if (!/^K[0-9]{3}$/.test(caseId) || !Number.isSafeInteger(revision) || revision < 1) {
    throw new Error('Expected a case ID such as K001 and a positive integer revision');
  }

  const root = caseDataDirectory();

  const directory = `cases/${caseId}/`;

  const snapshot = asCaseV2(await readJson(root, directory + '1.json'));

  if (snapshot.caseId !== caseId || snapshot.revision !== 1) {
    throw new Error(`Invalid initial state for ${caseId}`);
  }

  checkReferences(snapshot);

  for (let next = 2; next <= revision; next++) {
    const update = asCaseV2(await readJson(root, directory + next + '.update.json'));

    if (update.caseId !== caseId || update.revision !== next || update.asOf < snapshot.asOf) {
      throw new Error(`Invalid update for ${caseId}, revision ${next}`);
    }

    snapshot.revision = next;

    snapshot.asOf = update.asOf;

    snapshot.materials.push(...update.materials);

    snapshot.checks.push(...update.checks);

    checkReferences(snapshot);
  }

  if (registryQueries.length) {
    const records = await readJson(root, `registries/${caseId}.json`);

    const requested = new Set(registryQueries.map((key) => key.trim().toLowerCase()));

    for (const { keys, material } of records) {
      if (keys.some((key) => requested.has(key.toLowerCase()))) {
        snapshot.materials.push(material);
      }
    }

    checkReferences(snapshot);
  }

  return snapshot;
}

// Data classification and fixture identifiers belong to application routing.
export async function toAgentContext(record) {
  const snapshot = asCaseV2(record);

  const policies = await readJson(moduleDirectory, 'policies.json');

  const policy = policies[snapshot.policyId];

  if (typeof policy !== 'string') throw new Error(`Unknown policy: ${snapshot.policyId}`);

  const { asOf, reviewType, subject, materials, checks } = snapshot;

  return { asOf, reviewType, policy, subject, materials, checks };
}

// For an officer reviewing a cited document. Never send the source catalog to the model.
export async function resolveSource(caseId, revision, materialId, registryQueries = []) {
  const snapshot = await readCaseInput(caseId, revision, registryQueries);

  if (!snapshot.materials.some(({ id }) => id === materialId)) {
    throw new Error(`Material unavailable in ${caseId} at revision ${revision}`);
  }

  const catalog = await readJson(caseDataDirectory(), 'review/sources.json');

  const source = catalog[caseId]?.sources[materialId];

  if (!source) throw new Error(`Missing source for ${caseId}/${materialId}`);

  return source;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [caseId, revision = '1', materialId, ...extra] = process.argv.slice(2);

  try {
    if (extra.length || !/^[1-9][0-9]*$/.test(revision)) {
      throw new Error('Usage: node data/kyc/read-case.mjs CASE_ID [REVISION [MATERIAL_ID]]');
    }

    const result = materialId
      ? await resolveSource(caseId, Number(revision), materialId)
      : await readCaseInput(caseId, Number(revision));

    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(error.message);

    process.exitCode = 1;
  }
}
