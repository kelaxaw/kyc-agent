import type { Snapshot } from '../../../../../data/kyb/readers.mjs';

export type CaseContext = Pick<Snapshot, 'reviewDate' | 'subject' | 'materials'>;

export function buildCaseContext({ reviewDate, subject, materials }: Snapshot): CaseContext {
  return { reviewDate, subject, materials };
}
