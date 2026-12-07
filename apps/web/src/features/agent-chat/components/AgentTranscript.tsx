import { useEffect, useRef } from 'react';

import { MessageScroller, useMessageScroller } from '@shadcn/react/message-scroller';

import type { AgentTurn } from '../data/agent-chat';

import { AgentThreadTurn, type ThreadInteractions } from './AgentThreadTurn';

interface Props extends ThreadInteractions {
  caseId: string;
  company: string;
  turns: AgentTurn[];
  active: boolean;
  targetId?: string;
  jumpSequence?: number;
}

function TranscriptContent({
  caseId,
  company,
  turns,
  targetId,
  jumpSequence = 0,
  active,
  ...interactions
}: Props) {
  const viewportRef = useRef<HTMLDivElement>(null);

  const anchorRef = useRef<HTMLDivElement>(null);

  const lastTarget = useRef<{ id: string; sequence: number } | undefined>(undefined);

  const { scrollToMessage } = useMessageScroller();

  useEffect(() => {
    if (!active) return;

    if (!targetId) {
      lastTarget.current = undefined;

      return;
    }

    if (!viewportRef.current || !anchorRef.current) return;

    if (lastTarget.current?.id === targetId && lastTarget.current.sequence === jumpSequence) return;

    const tallMessage = anchorRef.current.clientHeight >= viewportRef.current.clientHeight;

    if (scrollToMessage(targetId, { align: tallMessage ? 'start' : 'nearest' })) {
      lastTarget.current = { id: targetId, sequence: jumpSequence };
    }
  }, [active, jumpSequence, scrollToMessage, targetId]);

  return (
    <MessageScroller.Viewport
      ref={viewportRef}
      aria-label="Internal conversation"
      className="h-case-thread overflow-y-auto overscroll-contain rounded-t-xl outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      tabIndex={0}
    >
      <MessageScroller.Content
        aria-label="Investigation messages"
        className="mx-auto flex min-h-full w-full max-w-5xl flex-col gap-5 px-4 py-5 sm:px-7"
      >
        {turns.map((turn) => (
          <AgentThreadTurn
            key={turn.id}
            anchorRef={turn.id === targetId ? anchorRef : undefined}
            caseId={caseId}
            company={company}
            turn={turn}
            {...interactions}
          />
        ))}
        {turns.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No messages yet. Ask the agent about this case.
          </p>
        )}
      </MessageScroller.Content>
    </MessageScroller.Viewport>
  );
}

export function AgentTranscript(props: Props) {
  return (
    <MessageScroller.Provider autoScroll defaultScrollPosition="end" scrollPreviousItemPeek={16}>
      <MessageScroller.Root className="min-h-0">
        <TranscriptContent {...props} />
      </MessageScroller.Root>
    </MessageScroller.Provider>
  );
}
