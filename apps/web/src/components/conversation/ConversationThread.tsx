import type { ChangeEvent, FormEvent, KeyboardEvent, ReactNode } from 'react';

import { MessageScroller } from '@shadcn/react/message-scroller';

import { Button } from '@/components/ui/button';

import { InputGroup, InputGroupTextarea } from '@/components/ui/input-group';

import { Bubble, Message } from '@/components/ui/message';

export function ConversationThread({ children, label }: { children: ReactNode; label: string }) {
  return (
    <MessageScroller.Provider autoScroll defaultScrollPosition="end">
      <MessageScroller.Root className="relative min-h-0">
        <MessageScroller.Viewport
          role="region"
          aria-label={label}
          tabIndex={0}
          className="h-68 overflow-y-auto overscroll-contain rounded-md focus-visible:outline-ring"
        >
          <MessageScroller.Content
            aria-label={label}
            className="flex min-h-full flex-col gap-4 p-4"
          >
            {children}
          </MessageScroller.Content>
        </MessageScroller.Viewport>
      </MessageScroller.Root>
    </MessageScroller.Provider>
  );
}

interface TurnProps {
  id: string;
  speaker: string;
  outgoing?: boolean;
  children: ReactNode;
}

export function ConversationTurn({ id, speaker, outgoing, children }: TurnProps) {
  return (
    <MessageScroller.Item messageId={id} scrollAnchor={outgoing} className="min-w-0">
      <Message className={outgoing ? 'items-end pl-5' : 'items-start pr-2'}>
        <header className="text-xs font-semibold text-muted-foreground">{speaker}</header>
        <Bubble className={outgoing ? 'bg-active-subtle' : 'bg-muted'}>{children}</Bubble>
      </Message>
    </MessageScroller.Item>
  );
}

interface ComposerProps {
  compact?: boolean;
  value: string;
  placeholder: string;
  sendLabel: string;
  pending: boolean;
  onChange: (value: string) => void;
  onSend: () => void;
}

export function ConversationComposer({
  compact = false,
  value,
  placeholder,
  sendLabel,
  pending,
  onChange,
  onSend,
}: ComposerProps) {
  function handleChange(event: ChangeEvent<HTMLTextAreaElement>) {
    onChange(event.currentTarget.value);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (value.trim() && !pending) onSend();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();

      if (!event.repeat) event.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="border-t border-border bg-card p-3">
      <InputGroup className={compact ? 'flex-row items-end gap-2' : undefined}>
        <InputGroupTextarea
          className={compact ? 'min-h-9 min-w-0 flex-1 resize-none' : undefined}
          rows={compact ? 1 : undefined}
          aria-label={placeholder}
          placeholder={placeholder}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
        />
        <Button className="self-end" type="submit" size="sm" disabled={pending || !value.trim()}>
          {sendLabel}
        </Button>
      </InputGroup>
    </form>
  );
}
