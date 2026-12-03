// The collection envelopes stay on disk. Only the dated material crosses the reader boundary.
export const sourceNames = ['registry', 'applications', 'sanctions', 'publications'];

export function visibleRecords(collection, source, snapshot) {
  const unavailable = collection.unavailable.some(
    (entry) => entry.caseId === snapshot.caseId && entry.revision === snapshot.revision,
  );

  if (unavailable) return { source, outcome: 'unavailable', records: [] };

  const intake = snapshot.materials.find(
    (record) => record.id === snapshot.subject.sourceId,
  ).fields;

  const records = collection.records
    .filter(
      ({ caseId, firstRevision, material }) =>
        caseId === snapshot.caseId &&
        firstRevision <= snapshot.revision &&
        material.fields.sourceDate <= snapshot.reviewDate,
    )
    .map((entry) => entry.material)
    .filter(
      ({ fields }) =>
        source !== 'applications' ||
        (fields.applicationId !== intake.applicationId && fields.submittedOn < intake.submittedOn),
    );

  return { source, outcome: 'success', records };
}

function normalize(value) {
  return value.trim().toLowerCase();
}

export function companyMatch(jurisdiction, registrationNumber) {
  return ({ fields }) =>
    normalize(fields.jurisdiction) === normalize(jurisdiction) &&
    normalize(fields.registrationNumber) === normalize(registrationNumber);
}

export function partyMatch({ name, aliases = [] }) {
  const terms = new Set([name, ...aliases].map(normalize).filter(Boolean));

  return ({ fields }) =>
    [fields.name, ...fields.aliases].some((value) => terms.has(normalize(value)));
}

export function publicationMatch(query) {
  const term = normalize(query);

  return ({ fields }) =>
    term.length > 0 &&
    [fields.headline, fields.excerpt, fields.legalName, ...fields.aliases].some((value) =>
      normalize(value).includes(term),
    );
}

export function queryRecords(collection, source, snapshot, predicate) {
  const result = visibleRecords(collection, source, snapshot);

  return { ...result, records: result.records.filter(predicate) };
}
