import { useEffect, useRef } from 'react';

import { useLocation } from 'react-router';

import { Button } from '@/components/ui/button';

import { QueueNavigation } from './components/QueueNavigation';

import { QueuePagination } from './components/QueuePagination';

import { QueueTable } from './components/QueueTable';

import { QueueToolbar } from './components/QueueToolbar';

import type { QueueSort } from './data/applications';

import { useApplications } from './hooks/use-applications';

import { recalledQueuePosition } from './state/queue-return';

export function ApplicationsScreen() {
  const { query, params, update, switchView, returnTo } = useApplications();

  const { state, key } = useLocation();

  const position = recalledQueuePosition(key);

  const row = position?.row ?? state?.returnRow;

  const result = query.data;

  const returnLinkRef = useRef<HTMLAnchorElement>(null);

  function handleSort(sort: QueueSort) {
    update({ sort });
  }

  function handleSearch(search: string) {
    update({ search }, true);
  }

  function handlePage(page: number) {
    update({ page });
  }

  function handleClearSearch() {
    update({ search: '' });
  }

  function handleRetry() {
    void query.refetch();
  }

  useEffect(() => {
    if (row && result) {
      const link = returnLinkRef.current;

      link?.focus({ preventScroll: true });

      if (position && window.scrollY !== position.scrollY) window.scrollTo(0, position.scrollY);
      else link?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [row, result, position]);

  return (
    <section>
      <h1 className="text-workspace-heading font-medium tracking-tighter">
        Onboarding applications
      </h1>
      <QueueNavigation active={params.view} counts={result?.counts} href={switchView} />
      <QueueToolbar
        search={params.search}
        sort={params.sort}
        view={params.view}
        onSort={handleSort}
        onSearch={handleSearch}
      />
      <div className="overflow-hidden rounded-lg border bg-card">
        {query.isPending && (
          <p role="status" className="grid justify-items-center gap-3 px-4 py-12">
            Loading applications…
          </p>
        )}
        {query.isError && (
          <div role="alert" className="grid justify-items-center gap-3 px-4 py-12">
            <h2 className="text-base font-medium">Applications couldn’t be loaded</h2>
            <Button variant="outline" onClick={handleRetry}>
              Try again
            </Button>
          </div>
        )}
        {result &&
          (result.entries.length ? (
            <>
              <QueueTable
                view={params.view}
                result={result}
                returnTo={returnTo}
                returnRow={row}
                returnLinkRef={returnLinkRef}
              />
              <QueuePagination
                result={result}
                log={params.view === 'automation'}
                onPage={handlePage}
              />
            </>
          ) : (
            <div className="grid justify-items-center gap-3 px-4 py-12" role="status">
              <h2 className="text-base font-medium">
                {params.search
                  ? 'No matches found'
                  : params.view === 'needs-action'
                    ? 'No applications need action'
                    : 'No records to show'}
              </h2>
              {params.search && (
                <Button variant="outline" onClick={handleClearSearch}>
                  Clear search
                </Button>
              )}
            </div>
          ))}
      </div>
    </section>
  );
}
