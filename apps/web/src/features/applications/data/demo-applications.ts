import type { Application, ApplicationsData, AutomationEvent, QueueParams } from './applications';

import { pageSize } from './applications';

const asOf = '2026-11-25T14:00:00.000Z';

const minutesBeforeReview = (minutes: number) =>
  new Date(Date.parse(asOf) - minutes * 60_000).toISOString();

const pending: Application[] = [
  {
    target: {
      caseId: 'B-2270adc1b2e36bc2',
      revision: 2,
      turnId: 'demo-globex-r2',
      materialId: 'E-051f509ac70914e9',
      finding: 'indirect-alice-smith',
    },
    company: 'Globex LLC',
    needsAction: true,
    reason: 'New Acme shareholder extract',
    assignedTo: 'Alex Morgan',
    occurredAt: minutesBeforeReview(130),
  },
  {
    target: { caseId: 'DEMO-0002', revision: 1 },
    company: 'Acme Inc.',
    needsAction: true,
    reason: 'Ownership records disagree',
    assignedTo: null,
    occurredAt: minutesBeforeReview(54),
  },
  {
    target: { caseId: 'DEMO-0003', revision: 1 },
    company: 'Northstar Ltd',
    needsAction: true,
    reason: 'Shareholder record missing',
    assignedTo: 'Sam Lee',
    occurredAt: minutesBeforeReview(18),
  },
];

const regions = [
  'Ashford',
  'Bayview',
  'Cedar',
  'Driftwood',
  'Elm',
  'Fairhaven',
  'Glenwood',
  'Highland',
  'Ivory',
  'Juniper',
];

const trades = [
  'Energy',
  'Freight',
  'Gardens',
  'Holdings',
  'Industries',
  'Logistics',
  'Materials',
  'Networks',
  'Partners',
  'Textiles',
];

const cities = [
  'Albany',
  'Bristol',
  'Concord',
  'Dover',
  'Exeter',
  'Fresno',
  'Geneva',
  'Hudson',
  'Irvine',
  'Jackson',
];

function buildProcessedApplication(index: number): Application {
  const company =
    regions[index % regions.length] +
    ' ' +
    trades[Math.floor(index / 10) % 10] +
    ' ' +
    cities[Math.floor(index / 100)];

  return {
    target: { caseId: 'DEMO-' + String(index + 4).padStart(4, '0'), revision: 1 },
    company,
    needsAction: false,
    reason: 'Automated checks completed',
    assignedTo: null,
    occurredAt: minutesBeforeReview(4 + index * 5),
  };
}

const processed = Array.from({ length: 997 }, (_, index) => buildProcessedApplication(index));

const applications = [...pending, ...processed];

const events: AutomationEvent[] = processed.map((application) => ({
  id: 'evt-' + application.target.caseId,
  application,
  occurredAt: application.occurredAt,
  description: application.reason,
}));

events.push({
  id: 'evt-registry-' + processed[0].target.caseId,
  application: processed[0],
  occurredAt: minutesBeforeReview(6),
  description: 'Registry check completed',
});

function compareEntries(
  a: Application,
  b: Application,
  sort: QueueParams['sort'],
  aTime = a.occurredAt,
  bTime = b.occurredAt,
) {
  if (sort === 'company') return a.company.localeCompare(b.company, 'en');

  const order = aTime.localeCompare(bTime);

  return sort === 'oldest' ? order : -order;
}

export const demoApplications: ApplicationsData = {
  async list({ view, search, sort, page }, signal) {
    signal.throwIfAborted();

    const term = search.trim().toLowerCase();

    const matches = (application: Application) =>
      application.company.toLowerCase().includes(term) ||
      application.target.caseId.toLowerCase().includes(term);

    const entries =
      view === 'automation'
        ? events
            .filter((event) => matches(event.application))
            .sort((a, b) =>
              compareEntries(a.application, b.application, sort, a.occurredAt, b.occurredAt),
            )
            .map((event) => ({ kind: 'event' as const, event }))
        : (view === 'needs-action' ? pending : applications)
            .filter(matches)
            .sort((a, b) => compareEntries(a, b, sort))
            .map((application) => ({ kind: 'application' as const, application }));

    const pages = Math.max(1, Math.ceil(entries.length / pageSize));

    const current = Math.min(page, pages);

    const offset = (current - 1) * pageSize;

    return {
      entries: entries.slice(offset, offset + pageSize),
      counts: {
        'needs-action': pending.length,
        all: applications.length,
        automation: events.length,
      },
      total: entries.length,
      page: current,
      pages,
      asOf,
    };
  },
  async find(caseId, signal) {
    signal.throwIfAborted();

    return applications.find((application) => application.target.caseId === caseId) ?? null;
  },
};
