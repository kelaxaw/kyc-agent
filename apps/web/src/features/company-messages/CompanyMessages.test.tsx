import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { afterEach, expect, test, vi } from 'vitest';

import { CompanyMessages, prepareCompanyDraft } from './CompanyMessages';

import { CompanyMessagesDataContext } from './data/company-messages';

import { createDemoCompanyMessages } from './data/demo-company-messages';

afterEach(cleanup);

test('returns to an edited draft, opens its revision-scoped attachment and explicitly retries delivery', async () => {
  const caseId = 'B-2270adc1b2e36bc2';

  const company = 'Globex LLC';

  const data = createDemoCompanyMessages();

  const send = vi.spyOn(data, 'send').mockRejectedValueOnce(new Error('Unavailable'));

  const openEvidence = vi.fn();

  const client = new QueryClient();

  function mount() {
    return render(
      <QueryClientProvider client={client}>
        <CompanyMessagesDataContext.Provider value={data}>
          <CompanyMessages
            caseId={caseId}
            revision={2}
            company={company}
            onOpenEvidence={openEvidence}
          />
        </CompanyMessagesDataContext.Provider>
      </QueryClientProvider>,
    );
  }

  prepareCompanyDraft(caseId, company, 'Please confirm ownership.');

  const view = mount();

  const attachment = await screen.findByRole('button', { name: 'Acme shareholder extract' });

  fireEvent.click(attachment);

  expect(openEvidence).toHaveBeenCalledWith('E-051f509ac70914e9', 2);

  fireEvent.change(screen.getByRole('textbox'), {
    target: { value: 'Confirm the ownership date.' },
  });

  view.unmount();

  prepareCompanyDraft(caseId, company, 'Another request');

  mount();

  expect(screen.getByDisplayValue('Confirm the ownership date.')).toBeTruthy();

  expect(send).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Send to Globex LLC' }));

  await screen.findByRole('alert');

  expect(screen.getByDisplayValue('Confirm the ownership date.')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Send to Globex LLC' }));

  await waitFor(() => expect(screen.getByRole('textbox')).toHaveProperty('value', ''));

  expect(send.mock.calls[0]).toEqual(send.mock.calls[1]);

  await screen.findByText('Confirm the ownership date.');
});
