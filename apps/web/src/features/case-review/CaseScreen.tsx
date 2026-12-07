import { Link, useParams } from 'react-router';

import { AgentChat } from '@/features/agent-chat/AgentChat';

import { CaseHistory } from '@/features/case-history/CaseHistory';

import { CompanyMessages, prepareCompanyDraft } from '@/features/company-messages/CompanyMessages';

import { CaseHeader } from './components/CaseHeader';

import { EvidenceDialog } from './components/EvidenceDialog';

import { useCaseLocation } from './hooks/use-case-location';

import { useCaseReview } from './hooks/use-case-review';

export function CaseScreen() {
  const { caseId = '' } = useParams();

  const location = useCaseLocation();

  const { search, tab } = location;

  const { application, runs } = useCaseReview(caseId);

  const item = application.data;

  const latestRevision = item?.target.revision ?? 1;

  const revision = search.has('revision') ? Number(search.get('revision')) : undefined;

  const runId = search.get('run') ?? undefined;

  const selectedRun =
    runId &&
    runs.data?.find((run) => run.runId === runId && (!revision || run.revision === revision));

  const source =
    search.get('preview') ??
    (!search.has('turn') && !search.has('finding') && tab === 'review'
      ? search.get('material')
      : null);

  const sourceRevision = Number(search.get('sourceRevision') ?? revision ?? latestRevision);

  function handleCompanyAttachment(materialId: string, sourceRevision = latestRevision) {
    location.showEvidence(materialId, sourceRevision);
  }

  function handleRequestDraft(reportRevision: number, reportRunId: string) {
    if (!item) return;

    const run = runs.data?.find(
      (result) => result.runId === reportRunId && result.revision === reportRevision,
    );

    const missing = run?.status === 'completed' && run.report.missingEvidence[0];

    const request = missing
      ? 'Please provide a shareholder extract for ' + missing.company + '.'
      : undefined;

    prepareCompanyDraft(caseId, item.company, request);

    location.openCompanyMessage();
  }

  return (
    <section className="mx-auto w-full max-w-5xl">
      <Link
        className="inline-flex rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-ring"
        replace
        to={location.returnTo}
        state={{ returnRow: location.state?.returnRow }}
        onClick={location.handleBackToQueueClick}
      >
        ← Back to {location.returnLabel}
      </Link>
      {application.isPending && (
        <p role="status" className="mt-6">
          Opening application…
        </p>
      )}
      {application.isError && (
        <p role="alert" className="mt-6">
          Couldn’t open this application.
        </p>
      )}
      {application.isSuccess && !item && (
        <h1 className="my-7 text-workspace-heading font-medium tracking-tighter">
          Application not found
        </h1>
      )}
      {item && (
        <>
          <CaseHeader
            application={item}
            state={location.state}
            activeTab={tab}
            tabHref={location.tabHref}
          />
          <div hidden={tab !== 'review'}>
            {runId && runs.isSuccess && !selectedRun && (
              <p role="status">The linked investigation run is unavailable.</p>
            )}
            {selectedRun && selectedRun.status === 'failed' && (
              <p role="alert">The investigation failed at the {selectedRun.stage} stage.</p>
            )}
            <AgentChat
              key={caseId}
              caseId={caseId}
              company={item.company}
              active={tab === 'review'}
              selectedMessageId={search.get('turn') ?? undefined}
              jumpSequence={location.jumpSequence}
              selectedRunId={runId}
              selectedRevision={revision}
              onOpenEvidence={location.showEvidence}
              onOpenCompanyMessage={location.openCompanyMessage}
              onRequestDraft={handleRequestDraft}
            />
          </div>
          {tab === 'messages' && (
            <CompanyMessages
              key={caseId}
              caseId={caseId}
              company={item.company}
              revision={latestRevision}
              selectedMessageId={search.get('message') ?? undefined}
              onOpenEvidence={handleCompanyAttachment}
            />
          )}
          {tab === 'history' && (
            <CaseHistory
              key={caseId}
              caseId={caseId}
              revision={latestRevision}
              onOpenItem={location.openTarget}
            />
          )}
          {source && (
            <EvidenceDialog
              caseId={caseId}
              revision={sourceRevision}
              materialId={source}
              onDismiss={location.closeEvidence}
            />
          )}
        </>
      )}
    </section>
  );
}
