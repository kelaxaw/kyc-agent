import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { cleanup, render, screen } from '@testing-library/react';

import { MemoryRouter, Route, Routes } from 'react-router';

import { afterEach, expect, test } from 'vitest';

import { DemoDataProviders } from '@/app/DemoDataProviders';

import { CaseScreen } from './CaseScreen';

import { CaseReviewDataContext } from './hooks/use-case-review';

import { demoCaseReview, globexCaseId } from './data/demo-case-review';

import type { CaseReviewData } from './data/case-review';

afterEach(cleanup);

function openReview(search: string, data: CaseReviewData) {
  const location = '/cases/' + globexCaseId + search;

  render(
    <QueryClientProvider client={new QueryClient()}>
      <DemoDataProviders>
        <CaseReviewDataContext.Provider value={data}>
          <MemoryRouter initialEntries={[location]}>
            <Routes>
              <Route path="/cases/:caseId" element={<CaseScreen />} />
            </Routes>
          </MemoryRouter>
        </CaseReviewDataContext.Provider>
      </DemoDataProviders>
    </QueryClientProvider>,
  );
}

test('opens the requested failed run even when the revision also has a completed report', async () => {
  const data: CaseReviewData = {
    ...demoCaseReview,
    async retainedRuns(caseId, signal) {
      return [
        ...(await demoCaseReview.retainedRuns(caseId, signal)),
        {
          caseId,
          revision: 2,
          runId: 'failed-run',
          traceId: 'failed-trace',
          status: 'failed',
          stage: 'schema',
        },
      ];
    },
  };

  openReview('?revision=2&run=failed-run', data);

  expect((await screen.findByRole('alert')).textContent).toContain('schema');

  expect(await screen.findByRole('region', { name: 'Agent chat' })).toBeTruthy();
});

test('keeps both source citations in the resolved report and the new extract out of the earlier snapshot', async () => {
  const signal = new AbortController().signal;

  const runs = await demoCaseReview.retainedRuns(globexCaseId, signal);

  const earlier = await demoCaseReview.materials(globexCaseId, 1, signal);

  const later = await demoCaseReview.materials(globexCaseId, 2, signal);

  const resolved = runs.find((run) => run.revision === 2);

  expect(resolved?.status).toBe('completed');

  if (resolved?.status !== 'completed') throw new Error('Missing completed revision');

  const finding = resolved.report.ownership.find((item) => item.owner === 'Alice Smith');

  expect(finding?.percent).toBe(60);

  expect(finding?.sourceIds).toEqual([
    later.find((item) => item.type === 'registryRecord')?.id,
    later.find((item) => item.type === 'shareholderExtract')?.id,
  ]);

  expect(earlier.some((item) => item.type === 'shareholderExtract')).toBe(false);
});
