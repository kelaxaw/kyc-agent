import type { ChangeEvent } from 'react';

import { Input } from '@/components/ui/input';

import type { QueueSort, QueueView } from '../data/applications';

interface Props {
  search: string;
  sort: QueueSort;
  view: QueueView;
  onSearch: (text: string) => void;
  onSort: (sort: QueueSort) => void;
}

export function QueueToolbar({ search, sort, view, onSearch, onSort }: Props) {
  function handleSearchChange(event: ChangeEvent<HTMLInputElement>) {
    onSearch(event.currentTarget.value);
  }

  function handleSortChange(event: ChangeEvent<HTMLSelectElement>) {
    onSort(event.currentTarget.value as QueueSort);
  }

  return (
    <div className="mt-6 mb-4 flex flex-wrap items-center justify-between gap-3 compact:flex-nowrap compact:gap-4">
      <div className="relative w-full compact:w-84">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-3.5 left-3.5 z-1 size-3 rounded-full border-2 border-muted-foreground after:absolute after:top-2 after:left-2 after:h-0.5 after:w-1.5 after:rotate-45 after:bg-muted-foreground"
        />
        <Input
          className="h-10 rounded-md bg-card pl-9.5 shadow-none"
          aria-label="Search by company or case ID"
          type="search"
          placeholder="Search by company or case ID"
          value={search}
          onChange={handleSearchChange}
        />
      </div>
      <label className="inline-flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
        <span>Sort by</span>
        <select
          className="h-10 cursor-pointer rounded-md border bg-card px-3 font-medium text-foreground"
          value={sort}
          onChange={handleSortChange}
        >
          <option value="oldest">
            {view === 'needs-action' ? 'Longest waiting' : 'Oldest first'}
          </option>
          <option value="newest">
            {view === 'needs-action' ? 'Shortest waiting' : 'Newest first'}
          </option>
          <option value="company">Company A–Z</option>
        </select>
      </label>
    </div>
  );
}
