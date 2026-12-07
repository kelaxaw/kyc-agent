import { findingKey, materialName } from '@/features/case-review/data/case-review';

import { demoCaseReview, globexCaseId } from '@/features/case-review/data/demo-case-review';

import type { AgentCitation, AgentTurn } from './agent-chat';

export async function investigationTurns(
  caseId: string,
  signal: AbortSignal,
): Promise<AgentTurn[]> {
  if (caseId !== globexCaseId) return [];

  const runs = await demoCaseReview.retainedRuns(caseId, signal);

  const turns: AgentTurn[] = [];

  for (const run of runs) {
    if (run.status !== 'completed') continue;

    const corporateOwner = run.report.ownership.find((entry) => entry.owner === 'Acme Inc.');

    if (!corporateOwner) continue;

    const { revision, runId } = run;

    const turn = { id: runId, role: 'agent' as const, runId, revision };

    const indirect = run.report.ownership.find((entry) => entry.relationship === 'indirect');

    const materials = await demoCaseReview.materials(caseId, revision, signal);

    const citations: AgentCitation[] = materials
      .filter((item) => (indirect ?? corporateOwner).sourceIds.includes(item.id))
      .map((item) => ({
        materialId: item.id,
        revision,
        label: materialName(item),
        detail:
          item.type === 'shareholderExtract'
            ? '100% of Acme'
            : corporateOwner.percent + '% of Globex',
      }));

    if (!indirect) {
      turns.push({
        ...turn,
        sentAt: '2026-11-20T11:30:00Z',
        finding: findingKey(corporateOwner),
        text: `Acme holds ${corporateOwner.percent}% of Globex. I need its shareholder extract to identify who owns Acme.`,
        parts: [{ type: 'sources', citations }],
      });

      continue;
    }

    turns.push({
      ...turn,
      sentAt: '2026-11-25T11:50:00Z',
      finding: findingKey(indirect),
      text: '',
      parts: [
        {
          type: 'report',
          needsAction: true,
          label: 'Ownership finding',
          title: `${indirect.owner} holds ${indirect.percent}% of Globex indirectly`,
          summary: `${indirect.owner} owns 100% of Acme, which holds ${corporateOwner.percent}% of Globex.`,
          issue: `Globex did not list ${indirect.owner} on its application. Review the discrepancy before approval.`,
          citations: citations.reverse(),
        },
      ],
    });
  }

  return turns;
}
