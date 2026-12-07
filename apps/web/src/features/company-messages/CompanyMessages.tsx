import {
  ConversationComposer,
  ConversationThread,
} from '@/components/conversation/ConversationThread';

import { CompanyMessageTurn } from './components/CompanyMessageTurn';

import { useCompanyMessages, useSendCompanyMessage } from './hooks/use-company-messages';

import { updateCompanyDraft, useCompanyDraft } from './state/company-draft';

export { prepareCompanyDraft } from './state/company-draft';

type Props = {
  caseId: string;
  company: string;
  revision: number;
  selectedMessageId?: string;
  onOpenEvidence: (id: string, revision?: number) => void;
};

export function CompanyMessages(props: Props) {
  return <CompanyThread key={props.caseId} {...props} />;
}

function CompanyThread({ caseId, company, revision, selectedMessageId, onOpenEvidence }: Props) {
  const thread = useCompanyMessages(caseId);

  const { mutation, pending } = useSendCompanyMessage(caseId);

  const draft = useCompanyDraft(caseId);

  function handleDraftChange(text: string) {
    updateCompanyDraft(caseId, text);

    if (mutation.isError) mutation.reset();
  }

  function handleSend() {
    if (!draft?.text.trim() || pending || mutation.isPending) return;

    mutation.mutate({ id: draft.id, text: draft.text, revision });
  }

  return (
    <section
      aria-label="Company correspondence"
      className="mx-auto flex w-full max-w-3xl min-w-0 flex-col overflow-hidden rounded-xl border bg-card"
    >
      <h2 className="border-b px-5 py-4 font-heading text-lg font-semibold">
        Messages with {company}
      </h2>
      <ConversationThread label="Company messages">
        {thread.isPending && <p role="status">Loading company messages…</p>}
        {thread.isError && <p role="alert">Company messages could not be loaded.</p>}
        {thread.data?.length === 0 && <p>No messages with {company} yet.</p>}
        {thread.data?.map((message) => (
          <CompanyMessageTurn
            key={message.id}
            message={message}
            company={company}
            selected={message.id === selectedMessageId}
            onOpenEvidence={onOpenEvidence}
          />
        ))}
      </ConversationThread>
      {mutation.isError && <p role="alert">Delivery failed. Your draft is ready to send again.</p>}
      <ConversationComposer
        value={draft?.text ?? ''}
        onChange={handleDraftChange}
        onSend={handleSend}
        pending={pending || mutation.isPending}
        placeholder={`Reply to ${company}…`}
        sendLabel={`Send to ${company}`}
      />
    </section>
  );
}
