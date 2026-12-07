import { Link } from 'react-router';

import type { Application } from '@/features/applications/data/applications';

import type { CaseTab } from '../hooks/use-case-location';

interface Props {
  application: Application;
  activeTab: CaseTab;
  state: unknown;
  tabHref: (tab: CaseTab) => { search: string };
}

const tabs = [
  { id: 'review', label: 'Agent chat' },
  { id: 'messages', label: 'Company messages' },
  { id: 'history', label: 'Case history' },
] as const;

export function CaseHeader({ application, activeTab, state, tabHref }: Props) {
  return (
    <header className="mt-3 mb-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="text-3xl font-semibold tracking-tighter sm:text-4xl">
            {application.company}
          </h1>
          <span className="text-sm text-muted-foreground">Business onboarding</span>
        </div>
        <span className="font-mono text-xs text-muted-foreground">{application.target.caseId}</span>
      </div>
      <nav aria-label="Case sections" className="mt-3 flex flex-wrap gap-x-5 border-b sm:gap-x-8">
        {tabs.map(({ id, label }) => (
          <Link
            key={id}
            to={tabHref(id)}
            state={state}
            replace
            aria-current={id === activeTab ? 'page' : undefined}
            className="border-b-2 border-transparent py-3 font-medium text-muted-foreground hover:text-foreground focus-visible:outline-ring aria-[current=page]:border-primary aria-[current=page]:text-primary"
          >
            {label}
          </Link>
        ))}
        {activeTab === 'review' && (
          <span className="ml-auto hidden items-center text-xs text-muted-foreground sm:inline-flex">
            Internal · Demo agent
          </span>
        )}
      </nav>
    </header>
  );
}
