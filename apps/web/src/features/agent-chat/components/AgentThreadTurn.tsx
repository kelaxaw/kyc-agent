import type { Ref } from 'react';

import { MessageScroller } from '@shadcn/react/message-scroller';

import { Button } from '@/components/ui/button';

import { Bubble, Message } from '@/components/ui/message';

import type { AgentMessagePart, AgentTurn } from '../data/agent-chat';

import { AgentReplySources, type OpenEvidence } from './AgentReplySources';

import { AgentReport } from './AgentReport';

export interface ThreadInteractions {
  onOpenEvidence: OpenEvidence;
  onOpenCompanyMessage: (messageId: string, revision: number) => void;
  onRequestDraft: (revision: number, runId: string) => void;
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
});

function MessagePart({
  caseId,
  turn,
  part,
  onOpenEvidence,
  onOpenCompanyMessage,
  onRequestDraft,
}: ThreadInteractions & {
  caseId: string;
  turn: AgentTurn;
  part: AgentMessagePart;
}) {
  switch (part.type) {
    case 'report':
      return (
        <AgentReport
          caseId={caseId}
          turn={turn}
          report={part}
          onOpenEvidence={onOpenEvidence}
          onRequestDraft={onRequestDraft}
        />
      );

    case 'sources':
      return (
        <AgentReplySources
          citations={part.citations}
          messageId={turn.id}
          onOpenEvidence={onOpenEvidence}
        />
      );

    case 'company-message': {
      const { messageId, label } = part;

      function handleOpenCompanyMessage() {
        if (turn.revision !== undefined) onOpenCompanyMessage(messageId, turn.revision);
      }

      return (
        <Button
          variant="link"
          size="sm"
          className="h-auto w-fit px-0 text-xs"
          onClick={handleOpenCompanyMessage}
        >
          {label} <span aria-hidden="true">↗</span>
        </Button>
      );
    }
  }
}

function ActionMarker() {
  return (
    <div className="mb-3 flex items-center gap-3">
      <span className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-review-marker" />
        Needs action · New finding
      </span>
      <span aria-hidden="true" className="h-px flex-1 bg-review-marker/40" />
    </div>
  );
}

interface Props extends ThreadInteractions {
  caseId: string;
  company: string;
  turn: AgentTurn;
  anchorRef?: Ref<HTMLDivElement>;
}

export function AgentThreadTurn({ caseId, company, turn, anchorRef, ...interactions }: Props) {
  const needsAction = turn.parts?.some((part) => part.type === 'report' && part.needsAction);

  const speaker =
    turn.role === 'officer' ? 'You' : turn.role === 'company' ? company : 'Investigation agent';

  const correspondence = turn.parts?.some((part) => part.type === 'company-message');

  const officerReply = turn.role === 'officer' && !correspondence;

  return (
    <MessageScroller.Item
      ref={anchorRef}
      messageId={turn.id}
      scrollAnchor={officerReply}
      className="min-w-0"
    >
      {needsAction && <ActionMarker />}
      <Message aria-label={speaker} className={officerReply ? 'items-end' : 'items-stretch'}>
        <header className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          <strong
            className={
              turn.role === 'agent' ? 'font-semibold text-primary' : 'font-semibold text-foreground'
            }
          >
            {speaker}
          </strong>
          <time dateTime={turn.sentAt}>{dateFormat.format(new Date(turn.sentAt))} UTC</time>
          {turn.revision !== undefined && <span>· Revision {turn.revision}</span>}
        </header>
        {turn.text &&
          (officerReply ? (
            <Bubble className="max-w-prose bg-active-subtle whitespace-pre-wrap wrap-anywhere">
              {turn.text}
            </Bubble>
          ) : (
            <p className="text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">{turn.text}</p>
          ))}
        {turn.parts?.map((part, index) => (
          <MessagePart
            key={part.type + index}
            caseId={caseId}
            turn={turn}
            part={part}
            {...interactions}
          />
        ))}
      </Message>
    </MessageScroller.Item>
  );
}
