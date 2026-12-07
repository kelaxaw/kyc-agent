import { useEffect, useRef } from 'react';

import { ConversationTurn } from '@/components/conversation/ConversationThread';

import { Button } from '@/components/ui/button';

import type { CompanyMessage } from '../data/company-messages';

type Props = {
  message: CompanyMessage;
  company: string;
  selected: boolean;
  onOpenEvidence: (id: string, revision?: number) => void;
};

export function CompanyMessageTurn({ message, company, selected, onOpenEvidence }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selected) {
      ref.current?.scrollIntoView?.({ block: 'nearest' });

      ref.current?.focus({ preventScroll: true });
    }
  }, [selected]);

  function handleOpenAttachment() {
    if (message.attachment) onOpenEvidence(message.attachment.materialId, message.revision);
  }

  const outgoing = message.direction === 'outgoing';

  return (
    <div
      ref={ref}
      tabIndex={-1}
      className="rounded-lg focus-visible:outline-2 focus-visible:outline-ring"
    >
      <ConversationTurn
        id={message.id}
        speaker={outgoing ? 'Compliance officer' : company}
        outgoing={outgoing}
      >
        <p className="whitespace-pre-wrap break-words">{message.text}</p>
        {message.attachment && (
          <Button variant="link" className="px-0" onClick={handleOpenAttachment}>
            {message.attachment.label}
          </Button>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          <time dateTime={message.sentAt}>
            {new Date(message.sentAt).toLocaleDateString('en-GB', { timeZone: 'UTC' })}
          </time>
          {outgoing && ' · Simulated delivery'}
        </p>
      </ConversationTurn>
    </div>
  );
}
