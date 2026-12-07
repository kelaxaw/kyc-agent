export type OfficerAction = 'pass' | 'hold' | 'request';

export interface ReviewedCase {
  caseId: string;
  revision: number;
  runId: string;
}

/** Demo decisions have no persistence or delivery side effects. */
export function confirmDemoCaseAction(_action: OfficerAction, _review: ReviewedCase): void {}
