import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

import { afterEach, expect, test, vi } from 'vitest';

import { ApplicationsDataContext } from '@/app/data';

import { demoApplications } from '@/features/applications/data/demo-applications';

import { globexCaseId } from '@/features/case-review/data/demo-case-review';

import { CompanyMessagesDataContext } from '@/features/company-messages/data/company-messages';

import { createDemoCompanyMessages } from '@/features/company-messages/data/demo-company-messages';

import { CaseHistory } from './CaseHistory';

afterEach(cleanup);

test('opens the retained finding, original correspondence and revision-scoped evidence from history', async () => {
  const openItem = vi.fn();

  const messages = createDemoCompanyMessages();

  await messages.send(globexCaseId, {
    id: 'follow-up',
    revision: 2,
    text: 'Please confirm the effective date.',
  });

  const client = new QueryClient();

  function view(revision: number) {
    return (
      <QueryClientProvider client={client}>
        <ApplicationsDataContext.Provider value={demoApplications}>
          <CompanyMessagesDataContext.Provider value={messages}>
            <CaseHistory caseId={globexCaseId} revision={revision} onOpenItem={openItem} />
          </CompanyMessagesDataContext.Provider>
        </ApplicationsDataContext.Provider>
      </QueryClientProvider>
    );
  }

  const { rerender } = render(view(2));

  const followUp = await screen.findByText('Please confirm the effective date.');

  const report = await screen.findByText('Alice Smith holds 60% indirectly.');

  const rows = screen.getAllByRole('listitem');

  const reportRow = rows.find((row) => row.contains(report))!;

  const sentRow = rows.find((row) => row.contains(followUp))!;

  fireEvent.click(within(reportRow).getByRole('button', { name: 'Open finding' }));

  expect(openItem).toHaveBeenLastCalledWith({
    tab: 'review',
    revision: 2,
    run: 'demo-globex-r2',
    finding: 'indirect-alice-smith',
  });

  fireEvent.click(screen.getByRole('button', { name: 'Acme shareholder extract' }));

  expect(openItem).toHaveBeenLastCalledWith({
    tab: 'review',
    revision: 2,
    material: 'E-051f509ac70914e9',
  });

  fireEvent.click(within(sentRow).getByRole('button', { name: 'Open message' }));

  expect(openItem).toHaveBeenLastCalledWith({ tab: 'messages', revision: 2, message: 'follow-up' });

  rerender(view(1));

  fireEvent.click(await screen.findByRole('button', { name: 'Open message' }));

  expect(openItem).toHaveBeenLastCalledWith({
    tab: 'messages',
    revision: 1,
    message: 'globex-request',
  });

  fireEvent.click(screen.getByRole('button', { name: 'Open finding' }));

  expect(openItem).toHaveBeenLastCalledWith({
    tab: 'review',
    revision: 1,
    run: 'demo-globex-r1',
    finding: 'direct-acme-inc',
  });

  expect(screen.queryByRole('button', { name: 'Acme shareholder extract' })).toBeNull();
});
