import type { CompanyMessage, CompanyMessagesData } from './company-messages';

const globexCaseId = 'B-2270adc1b2e36bc2';

const globexMessages: CompanyMessage[] = [
  {
    id: 'globex-request',
    revision: 1,
    direction: 'outgoing',
    sentAt: '2026-11-20T12:00:00Z',
    text: 'Please send the shareholder extract for Acme Inc. so we can verify its ownership.',
  },
  {
    id: 'globex-extract',
    revision: 2,
    direction: 'incoming',
    sentAt: '2026-11-25T09:00:00Z',
    text: 'We have attached the requested shareholder extract for Acme Inc.',
    attachment: { materialId: 'E-051f509ac70914e9', label: 'Acme shareholder extract' },
  },
];

export function createDemoCompanyMessages(): CompanyMessagesData {
  const threads = new Map<string, CompanyMessage[]>([[globexCaseId, [...globexMessages]]]);

  return {
    async read(caseId, revision, signal) {
      signal.throwIfAborted();

      return (threads.get(caseId) ?? []).filter(
        (message) => revision === undefined || message.revision <= revision,
      );
    },
    async send(caseId, input) {
      const thread = threads.get(caseId) ?? [];

      const existing = thread.find((message) => message.id === input.id);

      if (existing) return existing;

      const message: CompanyMessage = {
        ...input,
        text: input.text.trim(),
        direction: 'outgoing',
        sentAt: new Date().toISOString(),
      };

      threads.set(caseId, [...thread, message]);

      return message;
    },
  };
}

export const demoCompanyMessages = createDemoCompanyMessages();
