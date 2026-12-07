import { act, cleanup, renderHook, waitFor } from '@testing-library/react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import type { ReactNode } from 'react';

import { afterEach, expect, test, vi } from 'vitest';

import { createDemoCompanyMessages } from '@/features/company-messages/data/demo-company-messages';

import type { AgentChatData } from './data/agent-chat';

import { createDemoAgentChat } from './data/demo-agent-chat';

import { useAgentChat } from './hooks/use-agent-chat';

import { AgentChatProvider } from './state/AgentChatProvider';

const globex = 'B-2270adc1b2e36bc2';

const other = 'DEMO-0002';

afterEach(() => {
  cleanup();

  vi.useRealTimers();
});

function setup(data: AgentChatData) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>
        <AgentChatProvider data={data}>{children}</AgentChatProvider>
      </QueryClientProvider>
    );
  }

  return renderHook((caseId: string) => useAgentChat(caseId), {
    wrapper: Wrapper,
    initialProps: globex,
  });
}

test('keeps both investigation revisions and related correspondence in the same case transcript', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });

  vi.setSystemTime(new Date('2026-11-26T10:00:00Z'));

  const companyData = createDemoCompanyMessages();

  const data = createDemoAgentChat(companyData);

  const signal = new AbortController().signal;

  const turns = await data.read(globex, signal);

  expect(turns.map((turn) => [turn.id, turn.revision])).toEqual([
    ['demo-globex-r1', 1],
    ['globex-request', 1],
    ['globex-extract', 2],
    ['demo-globex-r2', 2],
  ]);

  const report = turns[3].parts?.[0];

  expect(report?.type).toBe('report');

  if (report?.type !== 'report') throw new Error('Missing report');

  expect(report.citations.map(({ materialId, revision }) => [materialId, revision])).toEqual([
    ['E-051f509ac70914e9', 2],
    ['E-be4a14979150d03d', 2],
  ]);

  await companyData.send(globex, { id: 'follow-up', revision: 2, text: 'An external follow-up' });

  await data.send(globex, 'Show the evidence');

  const updated = await data.read(globex, signal);

  expect(updated.slice(0, 4)).toEqual(turns);

  expect(updated.map((turn) => turn.text)).not.toContain('An external follow-up');

  expect(updated[4].parts).toContainEqual({
    type: 'company-message',
    messageId: 'follow-up',
    label: 'View message',
  });

  expect(updated[6].parts).toContainEqual({ type: 'sources', citations: report.citations });

  expect(await data.read(other, signal)).toEqual([]);
});

test('delivers a late reply only to its original thread and preserves other drafts', async () => {
  const demo = createDemoAgentChat();

  let releaseReply!: () => void;

  const reply = new Promise<void>((resolve) => {
    releaseReply = resolve;
  });

  const view = setup({
    read: demo.read,
    async send(context, question) {
      await reply;

      return demo.send(context, question);
    },
  });

  await waitFor(() => expect(view.result.current.query.data).toHaveLength(4));

  act(() => view.result.current.handleDraftChange('Which records?'));

  act(() => view.result.current.handleSend());

  await waitFor(() => expect(view.result.current.status).toBe('pending'));

  view.rerender(other);

  await waitFor(() => expect(view.result.current.query.data).toEqual([]));

  act(() => view.result.current.handleDraftChange('New case draft'));

  view.rerender(globex);

  expect(view.result.current.draft).toEqual('Which records?');

  expect(view.result.current.status).toBe('pending');

  view.rerender(other);

  await act(async () => releaseReply());

  expect(view.result.current.draft).toBe('New case draft');

  expect(view.result.current.query.data).toEqual([]);

  view.rerender(globex);

  await waitFor(() => expect(view.result.current.query.data).toHaveLength(6));

  expect(view.result.current.query.data?.some((turn) => turn.text === 'Which records?')).toBe(true);

  expect(view.result.current.draft).toBe('');
});

test('keeps the draft and send failure on the originating conversation', async () => {
  const view = setup({
    read: createDemoAgentChat().read,
    async send() {
      throw new Error('Unavailable');
    },
  });

  await waitFor(() => expect(view.result.current.query.isSuccess).toBe(true));

  act(() => view.result.current.handleDraftChange('Try this later'));

  act(() => view.result.current.handleSend());

  await waitFor(() => expect(view.result.current.status).toBe('error'));

  view.rerender(other);

  expect(view.result.current.status).toBeUndefined();

  expect(view.result.current.draft).toBe('');

  view.rerender(globex);

  expect(view.result.current.status).toBe('error');

  expect(view.result.current.draft).toBe('Try this later');
});
