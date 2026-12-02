export interface Snapshot {
  schemaVersion: 1;
  dataClass: 'synthetic';
  caseId: string;
  revision: number;
  reviewDate: string;
  reviewType: 'onboarding';
  policyId: string;
  subject: {
    legalName: string;
    jurisdiction: string;
    registrationNumber: string;
    sourceId: string;
  };
  materials: {
    id: string;
    type: string;
    origin: 'applicant' | 'registry' | 'document' | 'platform' | 'provider';
    fields: Record<string, unknown>;
  }[];
  checks: { kind: string; result: string; sourceId: string }[];
}

interface CaseLocation {
  root: string;
  caseId: string;
}

export function listRevisions(context: CaseLocation): Promise<number[]>;

export function readCase(context: CaseLocation & { revision: number }): Promise<Snapshot>;
