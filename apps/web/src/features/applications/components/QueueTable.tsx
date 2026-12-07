import type { MouseEvent, Ref } from 'react';

import { Link, useLocation, useNavigate } from 'react-router';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

import type { Application, QueueEntry, QueueResult, QueueView } from '../data/applications';

import { reviewLocation } from '../state/queue-location';

import { rememberQueueRow } from '../state/queue-return';

interface Props {
  result: QueueResult;
  view: QueueView;
  returnTo: string;
  returnRow?: string;
  returnLinkRef: Ref<HTMLAnchorElement>;
}

function waitingSince(date: string, asOf: string) {
  const minutes = Math.max(0, Math.floor((Date.parse(asOf) - Date.parse(date)) / 60_000));

  const hours = Math.floor(minutes / 60);

  return hours ? hours + 'h ' + (minutes % 60) + 'm' : minutes + 'm';
}

const eventTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const initialColors = [
  'bg-active-subtle text-primary',
  'bg-violet-100 text-violet-900',
  'bg-orange-100 text-orange-900',
];

function CompanyName({ application, index }: { application: Application; index: number }) {
  return (
    <span className="inline-flex items-center gap-3">
      <span
        className={`grid size-10 place-items-center rounded-lg text-base font-semibold ${initialColors[index % initialColors.length]}`}
        aria-hidden="true"
      >
        {application.company.slice(0, 1)}
      </span>
      <span className="grid gap-0.5 font-semibold">
        <span>{application.company}</span>
        <small className="font-mono text-xs font-normal text-muted-foreground">
          {application.target.caseId}
        </small>
      </span>
    </span>
  );
}

interface RowProps {
  entry: QueueEntry;
  index: number;
  asOf: string;
  view: QueueView;
  returnTo: string;
  linkRef?: Ref<HTMLAnchorElement>;
}

function QueueRow({ entry, index, asOf, view, returnTo, linkRef }: RowProps) {
  const navigate = useNavigate();

  const location = useLocation();

  const application = entry.kind === 'event' ? entry.event.application : entry.application;

  const rowId = entry.kind === 'event' ? entry.event.id : application.target.caseId;

  const href = reviewLocation(application.target);

  const state = { returnTo, returnRow: rowId };

  const occurredAt = entry.kind === 'event' ? entry.event.occurredAt : application.occurredAt;

  function handleLinkClick(event: MouseEvent<HTMLAnchorElement>) {
    event.stopPropagation();

    rememberQueueRow(location.key, rowId);
  }

  function handleRowClick(event: MouseEvent<HTMLTableRowElement>) {
    if (event.defaultPrevented || window.getSelection()?.toString()) return;

    rememberQueueRow(location.key, rowId);

    void navigate(href, { state });
  }

  return (
    <TableRow
      className="cursor-pointer hover:bg-data-highlight focus-within:bg-data-highlight"
      onClick={handleRowClick}
    >
      <TableCell className="h-19 px-4 pl-6">
        <Link
          ref={linkRef}
          to={href}
          state={state}
          className="inline-flex items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          aria-label={'Open ' + application.company}
          onClick={handleLinkClick}
        >
          <CompanyName application={application} index={index} />
        </Link>
      </TableCell>
      <TableCell className="px-4 whitespace-normal">
        {application.needsAction && (
          <span
            aria-hidden="true"
            className="mr-2 mb-0.5 inline-block size-1.5 rounded-full bg-review-marker"
          />
        )}
        {entry.kind === 'event' ? entry.event.description : application.reason}
      </TableCell>
      {view !== 'automation' && (
        <TableCell className="px-4">
          <span className={application.assignedTo ? undefined : 'text-muted-foreground'}>
            {application.assignedTo ?? 'Unassigned'}
          </span>
        </TableCell>
      )}
      <TableCell className="px-4 tabular-nums">
        {view === 'needs-action'
          ? waitingSince(application.occurredAt, asOf)
          : eventTime.format(new Date(occurredAt))}
      </TableCell>
      <TableCell className="px-4">
        <span aria-hidden="true" className="text-xl text-muted-foreground">
          ›
        </span>
      </TableCell>
    </TableRow>
  );
}

export function QueueTable({ result, view, returnTo, returnRow, returnLinkRef }: Props) {
  const isLog = view === 'automation';

  const columnNames = isLog
    ? ['Company', 'Event', 'Time (UTC)']
    : [
        'Company',
        view === 'all' ? 'Latest update' : 'Reason for review',
        'Assignee',
        view === 'all' ? 'Updated (UTC)' : 'Waiting',
      ];

  return (
    <Table className="min-w-172">
      <caption className="sr-only">{isLog ? 'Automation events' : 'Onboarding case queue'}</caption>
      <TableHeader>
        <TableRow className="bg-table-header hover:bg-table-header">
          {columnNames.map((name) => (
            <TableHead
              className="h-11 px-4 text-xs font-medium text-muted-foreground first:pl-6"
              scope="col"
              key={name}
            >
              {name}
            </TableHead>
          ))}
          <TableHead scope="col">
            <span className="sr-only">Open case</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {result.entries.map((entry, index) => {
          const id = entry.kind === 'event' ? entry.event.id : entry.application.target.caseId;

          return (
            <QueueRow
              key={id}
              entry={entry}
              index={index}
              asOf={result.asOf}
              view={view}
              returnTo={returnTo}
              linkRef={returnRow === id ? returnLinkRef : undefined}
            />
          );
        })}
      </TableBody>
    </Table>
  );
}
