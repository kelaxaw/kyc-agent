import type {
  CaseReviewData,
  InvestigationResult,
  Material,
  OwnershipFinding,
} from './case-review';

export const globexCaseId = 'B-2270adc1b2e36bc2';

const registryId = 'E-be4a14979150d03d';

const extractId = 'E-051f509ac70914e9';

const applicationId = 'E-f607c6b669c68299';

const shareholders = [
  { name: 'Jane Doe', percent: 40 },
  { name: 'Acme Inc.', percent: 60 },
];

const acmeOwner = { name: 'Alice Smith', percent: 100 };

function makeRun(revision: number): InvestigationResult {
  const ownership: OwnershipFinding[] = shareholders.map(({ name, percent }) => ({
    owner: name,
    percent,
    relationship: 'direct',
    sourceIds: [registryId],
  }));

  const hasExtract = revision === 2;

  if (hasExtract) {
    const acmeStake = shareholders[1].percent;

    ownership.push({
      owner: acmeOwner.name,
      percent: (acmeStake * acmeOwner.percent) / 100,
      relationship: 'indirect',
      sourceIds: [registryId, extractId],
    });
  }

  return {
    caseId: globexCaseId,
    revision,
    runId: 'demo-globex-r' + revision,
    traceId: 'demo-globex-trace-' + revision,
    status: 'completed',
    report: {
      ownership,
      missingEvidence: hasExtract
        ? []
        : [{ company: 'Acme Inc.', documentType: 'shareholderExtract' }],
    },
  };
}

export const demoCaseReview: CaseReviewData = {
  async retainedRuns(caseId, signal) {
    signal.throwIfAborted();

    return caseId === globexCaseId ? [makeRun(1), makeRun(2)] : [];
  },
  async materials(caseId, revision, signal) {
    signal.throwIfAborted();

    if (caseId !== globexCaseId || ![1, 2].includes(revision)) return [];

    const items: Material[] = [
      {
        id: applicationId,
        type: 'application',
        origin: 'applicant',
        fields: {
          legalName: 'Globex LLC',
          sourceDate: '2026-11-20',
          declaredOwners: ['Jane Doe'],
        },
      },
      {
        id: registryId,
        type: 'registryRecord',
        origin: 'registry',
        fields: {
          legalName: 'Globex LLC',
          registrationNumber: 'R-34D9EFA155',
          shareholders,
          sourceDate: '2026-11-20',
        },
      },
    ];

    if (revision === 2)
      items.push({
        id: extractId,
        type: 'shareholderExtract',
        origin: 'document',
        fields: {
          legalName: 'Acme Inc.',
          registrationNumber: 'R-C1E9B688BB',
          sourceDate: '2026-11-25',
          extractedText:
            acmeOwner.name + ' holds ' + acmeOwner.percent + '% of the issued shares of Acme Inc.',
        },
      });

    return items;
  },
};
