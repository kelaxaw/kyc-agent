export type QueueView = 'needs-action' | 'all' | 'automation';

export type QueueSort = 'oldest' | 'newest' | 'company';

export interface QueueParams {
  view: QueueView;
  search: string;
  sort: QueueSort;
  page: number;
}

export interface ReviewTarget {
  caseId: string;
  revision: number;
  turnId?: string;
  materialId?: string;
  finding?: string;
}

export interface Application {
  target: ReviewTarget;
  company: string;
  needsAction: boolean;
  reason: string;
  assignedTo: string | null;
  occurredAt: string;
}

export interface AutomationEvent {
  id: string;
  application: Application;
  occurredAt: string;
  description: string;
}

export type QueueEntry =
  | { kind: 'application'; application: Application }
  | { kind: 'event'; event: AutomationEvent };

export interface QueueResult {
  entries: QueueEntry[];
  counts: Record<QueueView, number>;
  total: number;
  page: number;
  pages: number;
  asOf: string;
}

export const pageSize = 25;

export interface ApplicationsData {
  list(params: QueueParams, signal: AbortSignal): Promise<QueueResult>;

  find(caseId: string, signal: AbortSignal): Promise<Application | null>;
}
