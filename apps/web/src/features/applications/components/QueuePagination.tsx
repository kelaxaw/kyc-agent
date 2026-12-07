import { Button } from '@/components/ui/button';

import { pageSize, type QueueResult } from '../data/applications';

export function QueuePagination({
  result,
  log,
  onPage,
}: {
  result: QueueResult;
  log: boolean;
  onPage: (page: number) => void;
}) {
  const start = (result.page - 1) * pageSize + 1;

  const end = start + result.entries.length - 1;

  const noun = log ? 'event' : 'application';

  function handlePreviousPage() {
    onPage(result.page - 1);
  }

  function handleNextPage() {
    onPage(result.page + 1);
  }

  return (
    <footer className="flex min-h-15 flex-wrap items-center justify-between gap-3 border-t px-3 py-3 text-xs text-muted-foreground tabular-nums compact:flex-nowrap compact:px-6">
      <p>
        {start}–{end} of {result.total.toLocaleString('en-US')} {noun}
        {result.total === 1 ? '' : 's'}
      </p>
      <nav aria-label="Pagination" className="flex items-center gap-3">
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-label="Previous page"
          disabled={result.page === 1}
          onClick={handlePreviousPage}
        >
          Previous
        </Button>
        <span>
          {result.page} / {result.pages}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-label="Next page"
          disabled={result.page === result.pages}
          onClick={handleNextPage}
        >
          Next
        </Button>
      </nav>
    </footer>
  );
}
