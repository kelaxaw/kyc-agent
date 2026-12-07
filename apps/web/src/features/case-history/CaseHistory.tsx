import { Button } from '@/components/ui/button';

import { useCaseReview } from '@/features/case-review/hooks/use-case-review';

import { useCompanyMessages } from '@/features/company-messages/hooks/use-company-messages';

import { historyEvents } from './data/history-events';

import type { HistoryEvent, HistoryTarget } from './data/history-events';

interface CaseHistoryProps {
  caseId: string;
  revision: number;
  onOpenItem: (target: HistoryTarget) => void;
}

const eventTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
  timeZoneName: 'short',
});

function HistoryLink({
  link,
  onOpenItem,
}: {
  link: HistoryEvent['links'][number];
  onOpenItem: CaseHistoryProps['onOpenItem'];
}) {
  function handleOpenItem() {
    onOpenItem(link.target);
  }

  return (
    <Button variant="link" className="px-0" onClick={handleOpenItem}>
      {link.label}
    </Button>
  );
}

export function CaseHistory({ caseId, revision, onOpenItem }: CaseHistoryProps) {
  const { runs, application } = useCaseReview(caseId);

  const thread = useCompanyMessages(caseId, revision);

  const events = historyEvents(
    caseId,
    revision,
    application.data?.company ?? 'Applicant company',
    runs.data ?? [],
    thread.data ?? [],
  );

  return (
    <section aria-labelledby="case-history-heading" className="rounded-xl border bg-card p-5">
      <h2 id="case-history-heading" className="text-lg font-semibold tracking-tight">
        Case history
      </h2>
      {runs.isError && <p role="alert">Investigation history could not be loaded.</p>}
      {thread.isError && <p role="alert">Company correspondence could not be loaded.</p>}
      {(runs.isPending || thread.isPending) && <p role="status">Loading case history…</p>}
      {runs.isSuccess && thread.isSuccess && events.length === 0 && (
        <p className="mt-4 text-muted-foreground">No events recorded through this revision.</p>
      )}
      {events.length > 0 && (
        <ol className="mt-4 divide-y">
          {events.map((event) => (
            <li key={event.id} className="grid gap-2 py-4 md:grid-cols-4">
              <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                {event.occurredAt && (
                  <time dateTime={event.occurredAt}>
                    {eventTime.format(new Date(event.occurredAt))}
                  </time>
                )}
                <span>Revision {event.revision}</span>
              </div>
              <div className="min-w-0 md:col-span-3">
                <h3 className="font-medium">{event.title}</h3>
                <p className="text-sm text-muted-foreground">{event.actor}</p>
                {event.detail && (
                  <p className="mt-2 whitespace-pre-wrap wrap-anywhere">{event.detail}</p>
                )}
                <div className="flex flex-wrap gap-x-4">
                  {event.links.map((link) => (
                    <HistoryLink key={link.target.tab} link={link} onOpenItem={onOpenItem} />
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
