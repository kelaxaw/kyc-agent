import { Link } from 'react-router';

import type { QueueView } from '../data/applications';

import { viewNames } from '../state/queue-location';

interface Props {
  active: QueueView;
  counts?: Record<QueueView, number>;
  href: (view: QueueView) => string;
}

const views: QueueView[] = ['needs-action', 'all', 'automation'];

export function QueueNavigation({ active, counts, href }: Props) {
  return (
    <nav
      aria-label="Application views"
      className="mt-6 flex gap-5 overflow-x-auto border-b compact:mt-9 compact:gap-8"
    >
      {views.map((view) => (
        <Link
          key={view}
          to={href(view)}
          aria-current={view === active ? 'page' : undefined}
          className="group inline-flex min-h-12 shrink-0 items-center gap-1.5 border-b-2 border-transparent font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:border-primary aria-[current=page]:text-primary compact:gap-2.5"
        >
          {viewNames[view]}
          {counts && (
            <span className="rounded bg-muted px-1.5 text-xs font-semibold text-muted-foreground tabular-nums group-aria-[current=page]:bg-active-subtle group-aria-[current=page]:text-primary">
              {counts[view].toLocaleString('en-US')}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
