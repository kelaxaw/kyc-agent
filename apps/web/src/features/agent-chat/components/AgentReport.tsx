import { CaseActions } from '@/features/case-actions/CaseActions';

import type { AgentMessagePart, AgentTurn } from '../data/agent-chat';

import { AgentReplySources, type OpenEvidence } from './AgentReplySources';

interface Props {
  caseId: string;
  turn: AgentTurn;
  report: Extract<AgentMessagePart, { type: 'report' }>;
  onOpenEvidence: OpenEvidence;
  onRequestDraft: (revision: number, runId: string) => void;
}

export function AgentReport({ caseId, turn, report, onOpenEvidence, onRequestDraft }: Props) {
  const { runId, revision } = turn;

  function handleRequestDraft() {
    if (runId && revision !== undefined) onRequestDraft(revision, runId);
  }

  return (
    <div className="space-y-3">
      <section
        className="rounded-r-xl rounded-l-sm border border-primary/20 border-l-4 border-l-primary bg-data-highlight px-4 py-4 sm:px-5"
        aria-label={report.label}
      >
        <div className="space-y-1">
          <p className="text-xs font-semibold text-primary">{report.label}</p>
          <h3 className="font-heading text-xl leading-tight font-semibold tracking-tight text-foreground sm:text-2xl">
            {report.title}
          </h3>
        </div>
        <p className="mt-2 text-sm leading-relaxed">{report.summary}</p>
        {report.issue && <p className="mt-1 text-sm leading-relaxed">{report.issue}</p>}
        {report.citations.length > 0 && (
          <div className="mt-4">
            <AgentReplySources
              citations={report.citations}
              messageId={turn.id}
              onOpenEvidence={onOpenEvidence}
            />
          </div>
        )}
      </section>
      {report.needsAction && runId && revision !== undefined && (
        <CaseActions
          caseId={caseId}
          revision={revision}
          runId={runId}
          onRequestDraft={handleRequestDraft}
        />
      )}
    </div>
  );
}
