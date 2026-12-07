import type { InvestigationResult } from '@/features/case-review/data/case-review';

import { findingKey } from '@/features/case-review/data/case-review';

import type { CaseTarget } from '@/features/case-review/hooks/use-case-location';

import type { CompanyMessage } from '@/features/company-messages/data/company-messages';

export type HistoryTarget = CaseTarget & { tab: 'review' | 'messages' };

export interface HistoryEvent {
  id: string;
  revision: number;
  occurredAt?: string;
  actor: string;
  title: string;
  detail?: string;
  links: { label: string; target: HistoryTarget }[];
}

// The demo supplies these event times separately from the investigation response.
const demoReportTimes: Record<string, string | undefined> = {
  'demo-globex-r1': '2026-11-20T11:30:00Z',
  'demo-globex-r2': '2026-11-25T11:50:00Z',
};

function reportEvent(run: InvestigationResult): HistoryEvent {
  const target: HistoryTarget = { tab: 'review', revision: run.revision, run: run.runId };

  const event: HistoryEvent = {
    id: 'report-' + run.runId,
    revision: run.revision,
    occurredAt: demoReportTimes[run.runId],
    actor: 'Investigation agent',
    title: 'Ownership report completed',
    links: [{ label: 'Open report', target }],
  };

  if (run.status === 'failed') {
    event.title = 'Investigation failed';

    event.detail = 'Failure stage: ' + run.stage;

    return event;
  }

  const missing = run.report.missingEvidence[0];

  const finding = missing
    ? run.report.ownership.find((entry) => entry.owner === missing.company)
    : run.report.ownership.find((entry) => entry.relationship === 'indirect');

  if (missing) event.detail = 'Missing evidence: shareholder extract for ' + missing.company;
  else if (finding) event.detail = finding.owner + ' holds ' + finding.percent + '% indirectly.';

  if (finding)
    event.links = [{ label: 'Open finding', target: { ...target, finding: findingKey(finding) } }];

  return event;
}

function messageEvent(message: CompanyMessage, company: string): HistoryEvent {
  const revision = message.revision;

  const incoming = message.direction === 'incoming';

  const links: HistoryEvent['links'] = [
    { label: 'Open message', target: { tab: 'messages', revision, message: message.id } },
  ];

  if (message.attachment) {
    links.push({
      label: message.attachment.label,
      target: { tab: 'review', revision, material: message.attachment.materialId },
    });
  }

  return {
    id: 'message-' + message.id,
    revision,
    occurredAt: message.sentAt,
    actor: incoming ? company : 'Compliance officer',
    title: incoming ? 'Company message received' : 'Message sent to company',
    detail: message.text,
    links,
  };
}

export function historyEvents(
  caseId: string,
  revision: number,
  company: string,
  runs: InvestigationResult[],
  messages: CompanyMessage[],
) {
  const reports = runs.filter((run) => run.caseId === caseId && run.revision <= revision);

  const events = [
    ...reports.map(reportEvent),
    ...messages
      .filter((message) => message.revision <= revision)
      .map((message) => messageEvent(message, company)),
  ];

  return events.sort((left, right) => {
    if (!left.occurredAt) return right.occurredAt ? 1 : 0;

    if (!right.occurredAt) return -1;

    return Date.parse(right.occurredAt) - Date.parse(left.occurredAt);
  });
}
