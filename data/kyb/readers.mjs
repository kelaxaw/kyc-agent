import { readdir, readFile } from 'node:fs/promises';

import { join } from 'node:path';

import { validateSnapshot } from './snapshot.mjs';

import {
  companyMatch,
  partyMatch,
  publicationMatch,
  queryRecords,
  sourceNames,
  visibleRecords,
} from './sources.mjs';

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

const caseIdPattern = /^B-[0-9a-f]{16}$/;

export async function listRevisions({ root, caseId }) {
  if (!caseIdPattern.test(caseId)) return [];

  let files;

  try {
    files = await readdir(join(root, 'cases', caseId), { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];

    throw error;
  }

  return files
    .filter((file) => file.isFile() && /^[1-9][0-9]*\.json$/.test(file.name))
    .map((file) => Number(file.name.slice(0, -5)))
    .filter(Number.isSafeInteger)
    .sort((a, b) => a - b);
}

export async function readCase({ root, caseId, revision }) {
  if (
    typeof caseId !== 'string' ||
    !caseIdPattern.test(caseId) ||
    !Number.isSafeInteger(revision) ||
    revision < 1
  ) {
    throw new Error('Expected a generated business case ID and positive revision');
  }

  const snapshot = await readJson(join(root, 'cases', caseId, revision + '.json'));

  if (snapshot.caseId !== caseId || snapshot.revision !== revision) {
    throw new Error('Snapshot does not match the requested case and revision');
  }

  if (!Object.hasOwn(snapshot, 'reviewDate') && Object.hasOwn(snapshot, 'asOf')) {
    snapshot.reviewDate = snapshot.asOf;

    delete snapshot.asOf;
  }

  validateSnapshot(snapshot);

  return snapshot;
}

function readCollection(root, source) {
  return readJson(join(root, 'sources', source + '.json'));
}

export async function readEvidence(context, id) {
  const snapshot = await readCase(context);

  const retained = snapshot.materials.find((material) => material.id === id);

  if (retained) return retained;

  for (const source of sourceNames) {
    const collection = await readCollection(context.root, source);

    const result = visibleRecords(collection, source, snapshot);

    const record = result.records.find((material) => material.id === id);

    if (record) return record;
  }

  throw new Error(`Evidence unavailable in ${snapshot.caseId} at revision ${snapshot.revision}`);
}

async function query(context, source, predicate) {
  const snapshot = await readCase(context);

  return queryRecords(await readCollection(context.root, source), source, snapshot, predicate);
}

export function lookupCompany(context, jurisdiction, registrationNumber) {
  return query(context, 'registry', companyMatch(jurisdiction, registrationNumber));
}

export function findPriorApplications(context, jurisdiction, registrationNumber) {
  return query(context, 'applications', companyMatch(jurisdiction, registrationNumber));
}

export function screenParty(context, party) {
  return query(context, 'sanctions', partyMatch(party));
}

export function searchPublications(context, searchTerm) {
  return query(context, 'publications', publicationMatch(searchTerm));
}
