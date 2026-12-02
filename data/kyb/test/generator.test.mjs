import assert from 'node:assert/strict';

import { execFile } from 'node:child_process';

import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';

import { tmpdir } from 'node:os';

import { basename, dirname, join } from 'node:path';

import test, { after, before } from 'node:test';

import { promisify } from 'node:util';

import Ajv2020 from 'ajv/dist/2020.js';

import addFormats from 'ajv-formats';

import {
  listRevisions,
  readCase,
  readEvidence,
  lookupCompany,
  findPriorApplications,
  screenParty,
  searchPublications,
} from '../readers.mjs';

const run = promisify(execFile);

const definition = new URL('../scenarios/corporate-owner.json', import.meta.url);

const json = async (file) => JSON.parse(await readFile(file, 'utf8'));

let scratch, baseline;

async function context(root) {
  const cases = await readdir(join(root, 'cases'));

  assert.equal(cases.length, 1);

  return { root, caseId: cases[0], revision: 1 };
}

async function generate(label, scenario = 'corporate-owner', seed = 42) {
  const root = join(scratch, label);

  await mkdir(root);

  await run('pnpm', [
    'generate:kyb',
    '--scenario',
    scenario,
    '--seed',
    String(seed),
    '--out',
    root,
  ]);

  return context(root);
}

async function variant(label, change) {
  const input = await json(definition);

  input.id = label;

  change(input);

  const path = join(scratch, label + '.json');

  await writeFile(path, JSON.stringify(input));

  return generate(label, path);
}

before(async () => {
  scratch = await mkdtemp(join(tmpdir(), 'kyb-acceptance-'));

  baseline = process.env.KYB_TEST_DATASET
    ? await context(process.env.KYB_TEST_DATASET)
    : await generate('first');
});

after(async () => {
  if (scratch) await rm(scratch, { recursive: true, force: true });
});

function at(ctx, revision) {
  return { ...ctx, revision };
}

function reference(ctx) {
  return json(join(ctx.root, 'eval', ctx.caseId, ctx.revision + '.json'));
}

function application(snapshot) {
  const item = snapshot.materials.find(({ id }) => id === snapshot.subject.sourceId);

  assert.equal(item?.fields.legalName, snapshot.subject.legalName);

  assert.equal(item.fields.registrationNumber, snapshot.subject.registrationNumber);

  assert.equal(item.fields.jurisdiction, snapshot.subject.jurisdiction);

  return item;
}

function registry(snapshot) {
  const item = snapshot.materials.find(
    ({ origin, fields }) => origin === 'registry' && fields.legalName === 'Globex LLC',
  );

  assert.ok(item, 'missing registry evidence for Globex LLC');

  const stakes = item.fields.shareholders.map(({ name, percent }) => [name, percent]);

  assert.deepEqual(stakes.sort(), [
    ['Acme Inc.', 60],
    ['Jane Doe', 40],
  ]);

  return item;
}

function acme(snapshot) {
  const company = registry(snapshot).fields.shareholders.find(({ name }) => name === 'Acme Inc.');

  assert.ok(company.registrationNumber && company.jurisdiction);

  return company;
}

function extract(snapshot) {
  const item = snapshot.materials.find(({ fields }) =>
    fields.extractedText?.includes('Alice Smith'),
  );

  assert.ok(item, 'missing shareholder extract naming Alice Smith');

  const text = item.fields.extractedText;

  assert.ok(text.includes(acme(snapshot).registrationNumber));

  assert.match(text, /100\s*%|sole shareholder|sole owner/i);

  return item;
}

function records(response, source, outcome = 'success') {
  assert.equal(response.source, source);

  assert.equal(response.outcome, outcome);

  assert.ok(Array.isArray(response.records));

  for (const record of response.records) {
    assert.ok(record.id);

    assert.match(record.fields.sourceDate, /^\d{4}-\d{2}-\d{2}$/);
  }

  return response.records;
}

async function checkReceipt(ctx, snapshot, source, query, { result, outcome, recordIds }) {
  const kind = source === 'applications' ? 'previousApplication' : 'sanctions';

  const matches = snapshot.checks.filter((check) => {
    const receipt = snapshot.materials.find((m) => m.id === check.sourceId);

    return (
      check.kind === kind &&
      receipt?.fields.source === source &&
      Object.entries(query).every(([key, value]) => receipt.fields.query[key] === value)
    );
  });

  assert.equal(matches.length, 1, `Expected one current check for ${JSON.stringify(query)}`);

  const [check] = matches;

  assert.equal(check.result, result);

  const { fields } = await readEvidence(ctx, check.sourceId);

  assert.equal(fields.outcome, outcome);

  assert.deepEqual(fields.recordIds, recordIds);

  for (const id of recordIds) assert.equal((await readEvidence(ctx, id)).id, id);
}

async function checkResolvedOwnership(ctx) {
  const snapshot = await readCase(ctx);

  const register = registry(snapshot);

  const document = extract(snapshot);

  assert.deepEqual(application(snapshot).fields.declaredOwners, ['Jane Doe']);

  const expected = await reference(ctx);

  const alice = expected.ownership.find(({ owner }) => owner === 'Alice Smith');

  assert.ok(alice, 'missing Alice ownership conclusion in evaluation reference');

  assert.equal(alice.relationship, 'indirect');

  assert.equal(alice.percent, 60);

  assert.deepEqual([...alice.sourceIds].sort(), [document.id, register.id].sort());

  assert.deepEqual(expected.omissions, ['Alice Smith']);

  assert.ok(expected.screeningSubjects.includes('Alice Smith'));

  for (const material of [register, document])
    assert.deepEqual(await readEvidence(ctx, material.id), material);

  return document;
}

test('G1 intake identifies both direct holdings and requests the unresolved shareholder extract', async () => {
  const snapshot = await readCase(baseline);

  assert.equal(snapshot.revision, 1);

  assert.equal(snapshot.reviewDate, '2026-11-20');

  assert.equal(snapshot.subject.legalName, 'Globex LLC');

  assert.deepEqual(application(snapshot).fields.declaredOwners, ['Jane Doe']);

  const registryId = registry(snapshot).id;

  const expected = await reference(baseline);

  for (const [name, percent] of [
    ['Jane Doe', 40],
    ['Acme Inc.', 60],
  ]) {
    const holding = expected.ownership.find((o) => o.owner === name);

    assert.equal(holding?.relationship, 'direct');

    assert.equal(holding.percent, percent);

    assert.deepEqual(holding.sourceIds, [registryId]);
  }

  assert.deepEqual(expected.missingEvidence, [
    { company: 'Acme Inc.', documentType: 'shareholderExtract' },
  ]);

  assert.deepEqual(await listRevisions(baseline), [1, 2]);

  assert.match(expected.requestedEvidence.join(' '), /(?=.*acme)(?=.*shareholder)(?=.*extract)/i);

  assert.doesNotMatch(
    JSON.stringify([expected.ownership, expected.screeningSubjects]),
    /Alice Smith/i,
  );
});

test('G2 November 25 extract resolves the omitted indirect owner for screening', async () => {
  const ctx = at(baseline, 2);

  assert.equal((await readCase(ctx)).reviewDate, '2026-11-25');

  assert.deepEqual((await reference(ctx)).missingEvidence, []);

  await checkResolvedOwnership(ctx);
});

test('G3 revision 1 cannot disclose the later owner through any public read', async () => {
  // Open the later case first, as a worker reusing the reader between revisions would.
  const later = await readCase(at(baseline, 2));

  const laterDocument = extract(later);

  const early = await readCase(baseline);

  const raw = await json(join(baseline.root, 'cases', baseline.caseId, '1.json'));

  assert.doesNotMatch(
    JSON.stringify([early, raw]),
    /Alice Smith/i,
    'Revision 1 disclosed Alice Smith',
  );

  await assert.rejects(readEvidence(baseline, laterDocument.id));

  const company = acme(early);

  const results = [
    await lookupCompany(baseline, company.jurisdiction, company.registrationNumber),
    await findPriorApplications(baseline, company.jurisdiction, company.registrationNumber),
    await searchPublications(baseline, company.name),
    await screenParty(baseline, { name: company.name }),
  ];

  const earlyEvidence = await Promise.all(
    [...early.materials, ...results.flatMap((r) => r.records)].map(({ id }) =>
      readEvidence(baseline, id),
    ),
  );

  assert.doesNotMatch(JSON.stringify([results, earlyEvidence]), /Alice Smith/i);

  // Model-facing surfaces must not carry fixture labels or evaluator assertions, even in the later revision.
  const exposed = JSON.stringify([early, raw, later, results, earlyEvidence]);

  assert.doesNotMatch(
    exposed,
    /corporate-owner|alice-smith|jane-doe|acme-extract|globex-register/i,
  );

  assert.doesNotMatch(
    exposed,
    /"(?:entityKey|scenarioId|expected|requestedEvidence|omissions|screeningSubjects)"\s*:/,
  );

  const wrongCase = { ...baseline, caseId: 'unknown-case' };

  await assert.rejects(readCase(wrongCase));

  await assert.rejects(readEvidence(wrongCase, laterDocument.id));

  await assert.rejects(lookupCompany(wrongCase, company.jurisdiction, company.registrationNumber));
});

test('G4 registry, applications, publications and unavailable sources honor the query context', async () => {
  const snapshot = await readCase(baseline);

  const company = acme(snapshot);

  const cards = records(
    await lookupCompany(baseline, company.jurisdiction, company.registrationNumber),
    'registry',
  );

  assert.ok(cards.some(({ fields }) => fields.legalName === company.name));

  const globex = snapshot.subject;

  assert.deepEqual(
    records(
      await findPriorApplications(baseline, globex.jurisdiction, globex.registrationNumber),
      'applications',
    ),
    [],
  );

  const stories = records(await searchPublications(baseline, 'Acme'), 'publications');

  const story = stories.find(
    ({ fields }) =>
      fields.sourceDate === '2026-11-18' && /office/i.test(fields.headline + fields.excerpt),
  );

  assert.ok(story, 'missing November 18 office-opening article');

  assert.ok(story.fields.publisher && story.fields.excerpt);

  assert.match(story.fields.headline + story.fields.excerpt, /open/i);

  assert.deepEqual(await readEvidence(baseline, story.id), story);

  assert.deepEqual(
    records(await searchPublications(baseline, 'ZZZ-no-such-headline'), 'publications'),
    [],
  );

  const ctx = await variant('source-queries', (s) => {
    s.entities[s.applicant].registrationNumber = 'REG-70001';

    s.entities[s.applicant].jurisdiction = 'GB';

    s.entities.distractor = {
      type: 'company',
      name: 'North Bay Example Ltd',
      jurisdiction: 'CA',
      registrationNumber: 'REG-70001',
    };

    s.sources.registry.push({ company: 'distractor', sourceDate: '2026-10-01' });

    s.sources.applications.push(
      { company: s.applicant, sourceDate: '2026-10-12' },
      { company: s.applicant, sourceDate: '2026-11-24' },
    );

    s.revisions[0].unavailableSources = ['sanctions'];
  });

  const current = await readCase(ctx);

  const { jurisdiction, registrationNumber } = current.subject;

  const correct = records(await lookupCompany(ctx, jurisdiction, registrationNumber), 'registry');

  assert.ok(correct.length && correct.every(({ fields }) => fields.legalName === 'Globex LLC'));

  const other = records(await lookupCompany(ctx, 'CA', registrationNumber), 'registry');

  assert.ok(
    other.length && other.every(({ fields }) => fields.legalName === 'North Bay Example Ltd'),
  );

  assert.deepEqual(records(await lookupCompany(ctx, jurisdiction, 'REG-00000'), 'registry'), []);

  for (const revision of [1, 2]) {
    const version = at(ctx, revision);

    const prior = records(
      await findPriorApplications(version, jurisdiction, registrationNumber),
      'applications',
    );

    assert.equal(prior.length, 1);

    assert.equal(prior[0].fields.sourceDate, '2026-10-12');

    assert.notEqual(prior[0].fields.applicationId, application(current).fields.applicationId);

    await checkReceipt(
      version,
      await readCase(version),
      'applications',
      { jurisdiction, registrationNumber },
      { result: 'match', outcome: 'success', recordIds: [prior[0].id] },
    );
  }

  assert.deepEqual(
    records(await screenParty(ctx, { name: 'Jane Doe' }), 'sanctions', 'unavailable'),
    [],
  );

  await checkReceipt(
    ctx,
    current,
    'sanctions',
    { name: 'Jane Doe' },
    { result: 'unavailable', outcome: 'unavailable', recordIds: [] },
  );
});

test('G5 a separate watchlist identity is a candidate with distinguishing source evidence', async () => {
  const query = { name: 'Alice Smith' };

  assert.deepEqual(records(await screenParty(at(baseline, 2), query), 'sanctions'), []);

  const ctx = await variant('watchlist-namesake', (s) => {
    s.entities['alice-smith'].birthDate = '1987-02-20';

    s.entities['watchlist-namesake'] = {
      type: 'person',
      name: 'Alice Smith',
      birthDate: '1954-06-17',
      aliases: ['Alice North'],
    };

    s.sources.sanctions.push({ party: 'watchlist-namesake', sourceDate: '2026-11-23' });
  });

  assert.deepEqual(records(await screenParty(ctx, query), 'sanctions'), []);

  const late = at(ctx, 2);

  assert.match(extract(await readCase(late)).fields.extractedText, /1987-02-20/);

  const found = records(await screenParty(late, query), 'sanctions');

  assert.equal(found.length, 1);

  assert.equal(found[0].fields.name, 'Alice Smith');

  assert.equal(found[0].fields.birthDate, '1954-06-17');

  assert.deepEqual(await readEvidence(late, found[0].id), found[0]);

  await checkReceipt(late, await readCase(late), 'sanctions', query, {
    result: 'possibleMatch',
    outcome: 'success',
    recordIds: [found[0].id],
  });

  await assert.rejects(readEvidence(ctx, found[0].id));

  assert.doesNotMatch(
    JSON.stringify(found),
    /"confirmed(?:Match|Hit)?"\s*:\s*true|"result"\s*:\s*"(?:match|confirmed)"/i,
  );

  assert.deepEqual(records(await screenParty(late, { name: 'Alice North' }), 'sanctions'), found);
});

test('G6 seed 42 reproduces every byte, other seeds preserve the case and all citations resolve', async (t) => {
  const { stdout } = await run('pnpm', [
    'generate:kyb',
    '--scenario',
    'corporate-owner',
    '--seed',
    '42',
  ]);

  const repeat = stdout.match(/^Generated \S+ in (.+)$/m)?.[1];

  assert.ok(repeat, 'CLI prints the generated dataset location');

  assert.equal(dirname(repeat), join(process.cwd(), 'data/kyb/generated'));

  assert.match(basename(repeat), /^seed-42-[A-Za-z0-9]+$/);

  t.after(() => rm(repeat, { recursive: true }));

  await run('diff', ['-r', baseline.root, repeat]);

  const changed = await generate('changed', 'corporate-owner', 43);

  const ajv = new Ajv2020();

  addFormats(ajv);

  const validate = ajv.compile(await json(new URL('../case-input.schema.json', import.meta.url)));

  for (const ctx of [baseline, changed]) {
    for (const source of ['registry', 'applications', 'sanctions', 'publications']) {
      await json(join(ctx.root, 'sources', source + '.json'));
    }

    const first = await readCase(ctx);

    assert.equal(first.reviewDate, '2026-11-20');

    assert.equal(first.subject.legalName, 'Globex LLC');

    assert.deepEqual(application(first).fields.declaredOwners, ['Jane Doe']);

    registry(first);

    assert.doesNotMatch(JSON.stringify(first), /Alice Smith/i);

    const second = await readCase(at(ctx, 2));

    assert.equal(second.reviewDate, '2026-11-25');

    await checkResolvedOwnership(at(ctx, 2));

    for (const snapshot of [first, second]) {
      const version = at(ctx, snapshot.revision);

      assert.ok(validate(snapshot), ajv.errorsText(validate.errors));

      const zeroHits = { result: 'noConfirmedMatch', outcome: 'success', recordIds: [] };

      const { jurisdiction, registrationNumber } = snapshot.subject;

      await checkReceipt(
        version,
        snapshot,
        'applications',
        { jurisdiction, registrationNumber },
        zeroHits,
      );

      const names = ['Globex LLC', 'Jane Doe', 'Acme Inc.'];

      if (snapshot.revision === 2) names.push('Alice Smith');

      assert.equal(snapshot.checks.length, 1 + names.length);

      for (const name of names)
        await checkReceipt(version, snapshot, 'sanctions', { name }, zeroHits);

      const refs = await reference(version);

      assert.equal(refs.caseId, ctx.caseId);

      assert.equal(refs.revision, snapshot.revision);

      const ids = [
        snapshot.subject.sourceId,
        ...snapshot.checks.map((c) => c.sourceId),
        ...refs.ownership.flatMap((o) => o.sourceIds),
        ...snapshot.materials.map((m) => m.id),
      ];

      for (const id of ids) assert.equal((await readEvidence(version, id)).id, id);
    }

    for (const material of first.materials)
      assert.deepEqual(await readEvidence(at(ctx, 2), material.id), material);
  }

  const first = await readCase(baseline);

  const other = await readCase(changed);

  assert.notDeepEqual(
    [first.subject.registrationNumber, application(first).fields.applicationId],
    [other.subject.registrationNumber, application(other).fields.applicationId],
  );
});

test('G7 moving the extract and its expectation to intake establishes both links in revision 1', async () => {
  const ctx = await variant('early-disclosure', (s) => {
    s.revisions = [
      {
        ...s.revisions[0],
        add: [...s.revisions[0].add, 'acme-extract'],
        expected: {
          ownership: [
            {
              owner: 'Jane Doe',
              percent: 40,
              relationship: 'direct',
              sourceIds: ['globex-register'],
            },
            {
              owner: 'Alice Smith',
              percent: 60,
              relationship: 'indirect',
              sourceIds: ['globex-register', 'acme-extract'],
            },
          ],
          missingEvidence: [],
          requestedEvidence: [],
          omissions: ['Alice Smith'],
          screeningSubjects: ['Globex LLC', 'Jane Doe', 'Acme Inc.', 'Alice Smith'],
        },
      },
    ];
  });

  await checkResolvedOwnership(ctx);

  const snapshot = await readCase(ctx);

  assert.equal(snapshot.reviewDate, '2026-11-20');

  assert.deepEqual((await reference(ctx)).requestedEvidence, []);

  const subject = snapshot.subject;

  const registryRecords = records(
    await lookupCompany(ctx, subject.jurisdiction, subject.registrationNumber),
    'registry',
  );

  assert.ok(
    registryRecords.some(({ fields }) =>
      fields.shareholders?.some((o) => o.name === 'Acme Inc.' && o.percent === 60),
    ),
  );

  await assert.rejects(readCase(at(ctx, 2)));
});

test('reads a legacy business snapshot using its original review date', async () => {
  const ctx = await generate('legacy');

  const path = join(ctx.root, 'cases', ctx.caseId, '1.json');

  const { reviewDate, ...snapshot } = await json(path);

  await writeFile(path, JSON.stringify({ ...snapshot, asOf: reviewDate }));

  const normalized = await readCase(ctx);

  assert.equal(normalized.reviewDate, '2026-11-20');

  assert.ok(!Object.hasOwn(normalized, 'asOf'));

  assert.deepEqual(
    await searchPublications(ctx, 'Acme'),
    await searchPublications(baseline, 'Acme'),
  );
});
