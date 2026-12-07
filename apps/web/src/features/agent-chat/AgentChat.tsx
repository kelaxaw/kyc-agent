import { ConversationComposer } from '@/components/conversation/ConversationThread';

import { AgentTranscript } from './components/AgentTranscript';

import type { ThreadInteractions } from './components/AgentThreadTurn';

import { useAgentChat } from './hooks/use-agent-chat';

interface Props extends ThreadInteractions {
  caseId: string;
  company: string;
  active: boolean;
  selectedMessageId?: string;
  selectedRunId?: string;
  selectedRevision?: number;
  jumpSequence?: number;
}

export function AgentChat({
  caseId,
  company,
  active,
  selectedMessageId,
  selectedRunId,
  selectedRevision,
  jumpSequence,
  ...interactions
}: Props) {
  const { query, draft, status, handleDraftChange, handleSend } = useAgentChat(caseId);

  const turns = query.data ?? [];

  const target =
    turns.find((turn) => turn.id === selectedMessageId) ??
    (selectedRunId ? turns.find((turn) => turn.runId === selectedRunId) : undefined) ??
    (selectedRevision === undefined
      ? undefined
      : turns.findLast(
          (turn) => turn.role === 'agent' && turn.runId && turn.revision === selectedRevision,
        ));

  return (
    <section
      aria-label="Agent chat"
      className="mx-auto flex w-full min-w-0 max-w-5xl flex-col overflow-hidden rounded-xl border border-border bg-card"
    >
      {query.isPending && (
        <p role="status" className="p-5 text-muted-foreground">
          Loading case conversation…
        </p>
      )}
      {query.isError && (
        <p role="alert" className="p-5 text-destructive">
          The case conversation could not be loaded.
        </p>
      )}
      {query.isSuccess && (
        <AgentTranscript
          key={caseId}
          caseId={caseId}
          company={company}
          active={active}
          turns={turns}
          targetId={target?.id}
          jumpSequence={jumpSequence}
          {...interactions}
        />
      )}
      {status === 'pending' && (
        <p className="px-4 py-2 text-xs text-muted-foreground" role="status">
          Preparing demo reply…
        </p>
      )}
      {status === 'error' && (
        <p className="px-4 py-2 text-sm text-destructive" role="alert">
          Couldn’t send your message. Your draft is saved. Try sending again.
        </p>
      )}
      <ConversationComposer
        compact
        value={draft}
        onChange={handleDraftChange}
        onSend={handleSend}
        pending={!query.isSuccess || status === 'pending'}
        placeholder="Ask the agent about this case…"
        sendLabel="Send to agent"
      />
    </section>
  );
}
