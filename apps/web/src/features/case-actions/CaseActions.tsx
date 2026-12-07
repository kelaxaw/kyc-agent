import { useRef, useState } from 'react';

import type { KeyboardEvent, MouseEvent } from 'react';

import { Button } from '@/components/ui/button';

import { confirmDemoCaseAction } from './demo-case-action';

import type { OfficerAction, ReviewedCase } from './demo-case-action';

interface Props extends ReviewedCase {
  onRequestDraft: () => void;
}

const actions = [
  { id: 'pass', label: 'Pass', confirmation: 'Confirm approval' },
  { id: 'hold', label: 'Stop', confirmation: 'Confirm hold' },
  { id: 'request', label: 'Request documents', confirmation: 'Confirm draft' },
] as const;

export function CaseActions(props: Props) {
  const contextKey = JSON.stringify([props.caseId, props.revision, props.runId]);

  return <ActionControls key={contextKey} {...props} />;
}

function ActionControls({ caseId, revision, runId, onRequestDraft }: Props) {
  const [pending, setPending] = useState<OfficerAction | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);

  function handleCancel() {
    setPending(null);

    triggerRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
    }

    if (pending && event.key === 'Escape') {
      event.preventDefault();

      handleCancel();
    }
  }

  function handleActionClick(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail > 1) return;

    const action = actions.find(({ id }) => id === event.currentTarget.value);

    if (!action) return;

    if (pending !== action.id) {
      event.currentTarget.focus();

      setPending(action.id);

      return;
    }

    setPending(null);

    confirmDemoCaseAction(action.id, { caseId, revision, runId });

    if (action.id === 'request') onRequestDraft();
  }

  return (
    <section
      aria-label="Officer actions"
      className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-5 py-3"
    >
      <h2 className="font-semibold">Officer actions</h2>
      <div className="flex flex-wrap items-center gap-2" onKeyDown={handleKeyDown}>
        {actions.map(({ id, label, confirmation }) => (
          <Button
            key={id}
            value={id}
            ref={pending === id ? triggerRef : undefined}
            variant={pending === id ? 'default' : 'outline'}
            className="motion-reduce:transition-none"
            onClick={handleActionClick}
          >
            {pending === id ? confirmation : label}
          </Button>
        ))}
        {pending && (
          <Button variant="ghost" className="motion-reduce:transition-none" onClick={handleCancel}>
            Cancel
          </Button>
        )}
      </div>
    </section>
  );
}
