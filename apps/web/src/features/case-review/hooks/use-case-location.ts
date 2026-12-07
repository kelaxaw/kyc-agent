import { useState, type MouseEvent } from 'react';

import { useLocation, useNavigate, useSearchParams } from 'react-router';

import {
  queuePath,
  readQueueParams,
  viewNames,
} from '@/features/applications/state/queue-location';

export type CaseTab = 'review' | 'messages' | 'history';

export interface CaseTarget {
  revision: number;
  tab: CaseTab;
  finding?: string;
  material?: string;
  message?: string;
  run?: string;
}

export function useCaseLocation() {
  const { state } = useLocation();

  const navigate = useNavigate();

  const [jumpSequence, setJumpSequence] = useState(0);

  const [search, setSearch] = useSearchParams();

  const rawTab = search.get('tab');

  const tab: CaseTab = rawTab === 'messages' || rawTab === 'history' ? rawTab : 'review';

  const returnTo =
    typeof state?.returnTo === 'string' && /^\/applications(?:\?|$)/.test(state.returnTo)
      ? state.returnTo
      : queuePath;

  const queueView = readQueueParams(new URLSearchParams(returnTo.split('?')[1])).view;

  function handleBackToQueueClick(event: MouseEvent<HTMLAnchorElement>) {
    if (
      !state?.returnRow ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;

    event.preventDefault();

    void navigate(-1);
  }

  function showEvidence(materialId: string, revision: number) {
    const next = new URLSearchParams(search);

    next.set('preview', materialId);

    next.set('sourceRevision', String(revision));

    setSearch(next, { replace: true, state });
  }

  function closeEvidence() {
    const next = new URLSearchParams(search);

    next.delete('preview');

    next.delete('sourceRevision');

    if (!next.has('finding') && !next.has('turn')) next.delete('material');

    setSearch(next, { replace: true, state });
  }

  function openCompanyMessage(message?: string) {
    const next = new URLSearchParams(search);

    next.set('tab', 'messages');

    if (message) next.set('message', message);
    else next.delete('message');

    setSearch(next, { replace: true, state });
  }

  function openTarget(target: CaseTarget) {
    if (target.tab === 'messages') return openCompanyMessage(target.message);

    if (target.material) return showEvidence(target.material, target.revision);

    setJumpSequence((value) => value + 1);

    const next = new URLSearchParams({ revision: String(target.revision) });

    if (target.tab !== 'review') next.set('tab', target.tab);

    if (target.run) next.set('run', target.run);

    if (target.finding) next.set('finding', target.finding);

    setSearch(next, { replace: true, state });
  }

  function tabHref(destination: CaseTab) {
    const next = new URLSearchParams(search);

    if (destination === 'review') next.delete('tab');
    else next.set('tab', destination);

    return { search: next.toString() };
  }

  return {
    state,
    jumpSequence,
    search,
    tab,
    returnTo,
    returnLabel: viewNames[queueView],
    handleBackToQueueClick,
    openTarget,
    showEvidence,
    closeEvidence,
    openCompanyMessage,
    tabHref,
  };
}
