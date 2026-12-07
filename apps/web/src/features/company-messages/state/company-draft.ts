import { useSyncExternalStore } from 'react';

const drafts = new Map<string, { text: string; id: string }>();

const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function updateCompanyDraft(caseId: string, text: string) {
  if (drafts.get(caseId)?.text === text) return;

  drafts.set(caseId, { text, id: crypto.randomUUID() });

  notify();
}

export function prepareCompanyDraft(caseId: string, company: string, request?: string) {
  if (drafts.get(caseId)?.text.trim()) return;

  updateCompanyDraft(
    caseId,
    request ?? `Hello ${company}, please send the documents needed for your onboarding review.`,
  );
}

export function clearDeliveredDraft(caseId: string, deliveredId: string) {
  if (drafts.get(caseId)?.id !== deliveredId) return;

  drafts.delete(caseId);

  notify();
}

export function useCompanyDraft(caseId: string) {
  return useSyncExternalStore(subscribe, () => drafts.get(caseId));
}
