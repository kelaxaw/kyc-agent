import { createHash } from 'node:crypto';

import { companyMatch, partyMatch, queryRecords, sourceNames } from './sources.mjs';

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function date(value) {
  requireValue(
    typeof value === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      new Date(value).toJSON()?.slice(0, 10) === value,
    `Invalid calendar date: ${value}`,
  );

  return value;
}

function digest(...parts) {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 16);
}

function buildEntities(scenario, seed) {
  const result = new Map();

  for (const [key, spec] of Object.entries(scenario.entities)) {
    const hex = digest(seed, key);

    const sample = parseInt(hex.slice(0, 8), 16);

    const pick = (values) => values[sample % values.length];

    const aliases = spec.aliases ?? [];

    requireValue(
      Array.isArray(aliases) && aliases.every((value) => typeof value === 'string'),
      'Invalid aliases',
    );

    if (spec.type === 'company') {
      const name = spec.name ?? pick(['Alder Quay Ltd.', 'Briar Vale LLC', 'Cedar Inlet Inc.']);

      const registrationNumber = spec.registrationNumber ?? 'R-' + hex.slice(0, 10).toUpperCase();

      requireValue(
        [name, spec.jurisdiction, registrationNumber].every(
          (value) => typeof value === 'string' && value.trim(),
        ),
        `Incomplete company identity: ${key}`,
      );

      const publicAliases =
        spec.aliases ?? (spec.name ? [] : [name.split(' ').slice(0, -1).join(' ')]);

      result.set(key, {
        name,
        aliases: publicAliases,
        legalName: name,
        jurisdiction: spec.jurisdiction,
        registrationNumber,
      });
    } else {
      requireValue(spec.type === 'person', `Unknown entity type: ${spec.type}`);

      const name = spec.name ?? pick(['Morgan Bell', 'Quinn Mercer', 'Avery Brook']);

      requireValue(typeof name === 'string' && name.trim(), `Invalid person name: ${key}`);

      const birthDate = date(
        spec.birthDate ??
          new Date(Date.UTC(1965 + (sample % 35), sample % 12, 1 + (sample % 28)))
            .toISOString()
            .slice(0, 10),
      );

      const publicAliases =
        spec.aliases ?? (spec.name ? [] : [name[0] + '. ' + name.split(' ').at(-1)]);

      result.set(key, { name, aliases: publicAliases, birthDate });
    }
  }

  return (key) => {
    requireValue(result.has(key), `Unknown scenario entity: ${key}`);

    return result.get(key);
  };
}

function companyFields(company) {
  requireValue(company.registrationNumber, 'Expected a company');

  const { legalName, jurisdiction, registrationNumber } = company;

  return { legalName, jurisdiction, registrationNumber };
}

function releaseSchedule(scenario) {
  const releases = new Map();

  let previousDate = '';

  requireValue(scenario.revisions.length > 0, 'At least one revision is required');

  for (const [index, revision] of scenario.revisions.entries()) {
    requireValue(date(revision.reviewDate) >= previousDate, 'Revision dates must be chronological');

    previousDate = revision.reviewDate;

    for (const key of revision.add) {
      requireValue(
        Object.hasOwn(scenario.materials, key) && !releases.has(key),
        `Invalid material release: ${key}`,
      );

      releases.set(key, { revision: index + 1, reviewDate: revision.reviewDate });
    }

    for (const source of revision.unavailableSources ?? []) {
      requireValue(sourceNames.includes(source), `Unknown unavailable source: ${source}`);
    }
  }

  return releases;
}

function renderMaterials(scenario, releases, entity, id, caseId) {
  const company = companyFields(entity(scenario.applicant));

  const owners = scenario.declaredOwners.map(entity);

  const authored = new Map();

  for (const [key, release] of releases) {
    const {
      type,
      origin,
      company: issuer,
      sourceDate = release.reviewDate,
    } = scenario.materials[key];

    requireValue(
      date(sourceDate) <= release.reviewDate,
      'Case material is dated after its release',
    );

    let fields;

    if (type === 'application') {
      fields = {
        ...company,
        applicationId: 'A-' + digest(caseId, key),
        submittedOn: sourceDate,
        declaredOwners: owners.map((owner) => owner.name),
      };
    } else {
      fields = companyFields(entity(issuer));

      const links = scenario.ownership.filter((link) => link.source === key);

      if (type === 'registryRecord') {
        if (links.length)
          fields.shareholders = links.map(({ owner, percent }) => {
            const party = entity(owner);

            return party.registrationNumber
              ? {
                  name: party.name,
                  jurisdiction: party.jurisdiction,
                  registrationNumber: party.registrationNumber,
                  percent,
                }
              : { name: party.name, percent };
          });
      } else {
        requireValue(
          type === 'shareholderExtract' && links.length,
          `Invalid shareholder extract: ${key}`,
        );

        const lines = links.map(({ owner, percent }) => {
          const party = entity(owner);

          const identity = party.birthDate
            ? 'born ' + party.birthDate
            : 'registration ' + party.registrationNumber;

          return `${party.name} (${identity}) holds ${percent}% of the issued shares.`;
        });

        fields.extractedText = `Shareholder extract for ${fields.legalName}, registration ${fields.registrationNumber}. ${lines.join(' ')}`;
      }
    }

    authored.set(key, { id: id('material', key), type, origin, fields: { ...fields, sourceDate } });
  }

  return authored;
}

function renderSources(scenario, entity, id, caseId, authored, releases, intakeKey) {
  const collections = Object.fromEntries(
    sourceNames.map((source) => [source, { records: [], unavailable: [] }]),
  );

  function addRecord(source, material, firstRevision = 1) {
    collections[source].records.push({ caseId, firstRevision, material });
  }

  addRecord('applications', authored.get(intakeKey));

  for (const source of sourceNames) {
    for (const [index, spec] of scenario.sources[source].entries()) {
      const sourceDate = date(spec.sourceDate);

      const recordId = id(source, index);

      if (source === 'registry' && spec.ownershipSource !== undefined) {
        const key = spec.ownershipSource;

        const material = authored.get(key);

        requireValue(
          material?.type === 'registryRecord' &&
            scenario.materials[key].company === spec.company &&
            material.fields.sourceDate === sourceDate,
          `Registry source must match its dated case record: ${key}`,
        );

        addRecord(source, material, releases.get(key).revision);

        continue;
      }

      let material;

      if (source === 'sanctions') {
        const { name, aliases, birthDate, registrationNumber, jurisdiction } = entity(spec.party);

        const identifiers = birthDate ? { birthDate } : { registrationNumber, jurisdiction };

        material = {
          type: 'watchlistEntry',
          origin: 'provider',
          fields: { name, aliases, ...identifiers },
        };
      } else {
        const party = entity(spec.company);

        const fields = companyFields(party);

        if (source === 'registry')
          material = { type: 'registryRecord', origin: 'registry', fields };

        if (source === 'applications') {
          material = {
            type: 'application',
            origin: 'platform',
            fields: {
              ...fields,
              applicationId: 'A-' + digest(recordId),
              submittedOn: sourceDate,
            },
          };
        }

        if (source === 'publications') {
          const { publisher, headline, excerpt } = spec;

          requireValue(
            [publisher, headline, excerpt].every(
              (value) => typeof value === 'string' && value.length,
            ),
            'A publication requires a publisher, headline and excerpt',
          );

          material = {
            type: 'publication',
            origin: 'provider',
            fields: {
              legalName: party.legalName,
              aliases: party.aliases,
              publisher,
              headline,
              excerpt,
            },
          };
        }
      }

      addRecord(source, { id: recordId, ...material, fields: { ...material.fields, sourceDate } });
    }
  }

  return collections;
}

function addPreparedChecks(snapshot, scenario, entity, visibleKeys, collections, retained, id) {
  function retainCheck(source, kind, subject, predicate, hitResult) {
    const response = queryRecords(collections[source], source, snapshot, predicate);

    const receipt = {
      id: id('check', snapshot.revision, kind, subject),
      type: 'searchResponse',
      origin: 'platform',
      fields: {
        source,
        sourceDate: snapshot.reviewDate,
        query: subject,
        outcome: response.outcome,
        recordIds: response.records.map((record) => record.id),
      },
    };

    for (const record of response.records) retained.set(record.id, record);

    retained.set(receipt.id, receipt);

    const result =
      response.outcome === 'unavailable'
        ? 'unavailable'
        : response.records.length
          ? hitResult
          : 'noConfirmedMatch';

    snapshot.checks.push({ kind, result, sourceId: receipt.id });
  }

  const { jurisdiction, registrationNumber } = snapshot.subject;

  retainCheck(
    'applications',
    'previousApplication',
    { jurisdiction, registrationNumber },
    companyMatch(jurisdiction, registrationNumber),
    'match',
  );

  const identified = new Set([scenario.applicant, ...scenario.declaredOwners]);

  for (const link of scenario.ownership) {
    if (visibleKeys.has(link.source)) {
      identified.add(link.company);

      identified.add(link.owner);
    }
  }

  for (const key of identified) {
    const { name, aliases } = entity(key);

    retainCheck(
      'sanctions',
      'sanctions',
      { name, aliases },
      partyMatch({ name, aliases }),
      'possibleMatch',
    );
  }
}

export function generateDataset(scenario, seed) {
  requireValue(typeof scenario.id === 'string' && scenario.id.length > 0, 'Missing scenario ID');

  const caseId = 'B-' + digest(scenario.id, seed);

  const id = (...parts) => 'E-' + digest(caseId, ...parts);

  const entity = buildEntities(scenario, seed);

  const applicant = entity(scenario.applicant);

  const company = companyFields(applicant);

  const releases = releaseSchedule(scenario);

  const intakeKeys = Object.keys(scenario.materials).filter(
    (key) => scenario.materials[key].type === 'application',
  );

  requireValue(
    intakeKeys.length === 1 && releases.get(intakeKeys[0])?.revision === 1,
    'Revision 1 must release the case application',
  );

  const intakeKey = intakeKeys[0];

  for (const link of scenario.ownership) {
    const material = scenario.materials[link.source];

    requireValue(
      material?.company === link.company &&
        ['registryRecord', 'shareholderExtract'].includes(material.type),
      `Unknown ownership evidence for ${link.company}`,
    );

    requireValue(
      Number.isFinite(link.percent) && link.percent > 0 && link.percent <= 100,
      'Invalid ownership percentage',
    );

    entity(link.owner);
  }

  const authored = renderMaterials(scenario, releases, entity, id, caseId);

  const collections = renderSources(scenario, entity, id, caseId, authored, releases, intakeKey);

  const files = new Map();

  const retained = new Map();

  const visibleKeys = new Set();

  for (const [index, definition] of scenario.revisions.entries()) {
    const revision = index + 1;

    for (const key of definition.add) {
      visibleKeys.add(key);

      const material = authored.get(key);

      retained.set(material.id, material);
    }

    for (const source of definition.unavailableSources ?? []) {
      collections[source].unavailable.push({ caseId, revision });
    }

    const snapshot = {
      schemaVersion: 1,
      dataClass: 'synthetic',
      caseId,
      revision,
      reviewDate: definition.reviewDate,
      reviewType: 'onboarding',
      policyId: scenario.policyId,
      subject: { ...company, sourceId: authored.get(intakeKey).id },
      materials: [...retained.values()],
      checks: [],
    };

    addPreparedChecks(snapshot, scenario, entity, visibleKeys, collections, retained, id);

    snapshot.materials = [...retained.values()];

    files.set(`cases/${caseId}/${revision}.json`, snapshot);

    const expected = definition.expected;

    const ownership = expected.ownership.map((finding) => ({
      ...finding,
      sourceIds: finding.sourceIds.map((key) => {
        requireValue(
          visibleKeys.has(key),
          `Evaluation cites unavailable material: ${key} at revision ${revision}`,
        );

        return authored.get(key).id;
      }),
    }));

    files.set(`eval/${caseId}/${revision}.json`, {
      ...expected,
      ownership,
      scenarioId: scenario.id,
      seed,
      caseId,
      revision,
    });
  }

  for (const source of sourceNames) files.set(`sources/${source}.json`, collections[source]);

  return { caseId, files };
}
