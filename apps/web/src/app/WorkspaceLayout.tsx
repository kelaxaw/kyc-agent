import { Link, Outlet, useMatch } from 'react-router';

import { queuePath } from '@/features/applications/state/queue-location';

export function WorkspaceLayout() {
  const caseRoute = useMatch('/cases/:caseId');

  return (
    <div className="min-h-svh bg-background text-sm text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:bg-card focus:p-2"
      >
        Skip to content
      </a>
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-15 max-w-workspace items-center justify-between gap-4 px-workspace-gutter compact:h-18">
          <Link
            to={queuePath}
            className="inline-flex items-center gap-3 text-base font-semibold tracking-tight"
            aria-label="KYC Investigation applications"
          >
            <span
              aria-hidden="true"
              className="grid size-8 place-items-center rounded-md bg-primary"
            >
              <span className="h-4 w-3.5 -skew-y-10 rounded-b-md border-2 border-primary-foreground" />
            </span>
            KYC Investigation
          </Link>
          <span className="inline-flex items-center gap-2 text-xs text-muted-foreground before:size-2 before:rounded-full before:bg-primary/70">
            Synthetic workspace
          </span>
        </div>
      </header>
      <main
        className={
          'mx-auto max-w-workspace px-workspace-gutter outline-none ' +
          (caseRoute ? 'py-6' : 'py-9 compact:py-workspace-block')
        }
        id="main-content"
        tabIndex={-1}
      >
        <Outlet />
      </main>
    </div>
  );
}
