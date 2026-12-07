import type {
  CompanyMessage,
  CompanyMessagesData,
} from '@/features/company-messages/data/company-messages';

import { demoCompanyMessages } from '@/features/company-messages/data/demo-company-messages';

import type { AgentChatData, AgentMessagePart, AgentReportPart, AgentTurn } from './agent-chat';

import { investigationTurns } from './demo-investigation-turns';

function companyActivity(message: CompanyMessage): AgentTurn {
  const parts: AgentMessagePart[] = [
    { type: 'company-message', messageId: message.id, label: 'View message' },
  ];

  if (message.attachment) {
    parts.push({
      type: 'sources',
      citations: [{ ...message.attachment, revision: message.revision }],
    });
  }

  const incoming = message.direction === 'incoming';

  const text = message.attachment
    ? `Submitted the ${message.attachment.label}.`
    : message.id === 'globex-request'
      ? 'Requested the shareholder extract from Globex LLC.'
      : incoming
        ? 'Sent a message to the compliance officer.'
        : 'Sent a message to the company.';

  return {
    id: message.id,
    role: incoming ? 'company' : 'officer',
    text,
    sentAt: message.sentAt,
    revision: message.revision,
    parts,
  };
}

function answer(question: string, reports: AgentTurn[]): Pick<AgentTurn, 'text' | 'parts'> {
  const part = reports
    .flatMap((turn) => turn.parts ?? [])
    .findLast((item): item is AgentReportPart => item.type === 'report');

  if (!part) return { text: 'There is no investigation report for this case yet.' };

  if (
    /source|evidence|material|document|record|citation|alice|ownership|owner|owns|stake|percent|100|60/i.test(
      question,
    )
  ) {
    return {
      text: part.summary + ' ' + part.title + '.',
      parts: [{ type: 'sources', citations: part.citations }],
    };
  }

  return { text: 'This demo can explain the ownership finding or show which records support it.' };
}

export function createDemoAgentChat(
  companyData: CompanyMessagesData = demoCompanyMessages,
): AgentChatData {
  const conversations = new Map<string, AgentTurn[]>();

  return {
    async read(caseId, signal) {
      const [reports, messages] = await Promise.all([
        investigationTurns(caseId, signal),
        companyData.read(caseId, undefined, signal),
      ]);

      signal.throwIfAborted();

      return [
        ...reports,
        ...messages.map(companyActivity),
        ...(conversations.get(caseId) ?? []),
      ].sort((a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt));
    },
    async send(caseId, question) {
      const reports = await investigationTurns(caseId, new AbortController().signal);

      const sentAt = new Date().toISOString();

      const id = crypto.randomUUID();

      const turns: AgentTurn[] = [
        { id: 'question-' + id, role: 'officer', text: question, sentAt },
        { id: 'reply-' + id, role: 'agent', ...answer(question, reports), sentAt },
      ];

      conversations.set(caseId, [...(conversations.get(caseId) ?? []), ...turns]);
    },
  };
}

export const demoAgentChat = createDemoAgentChat();
