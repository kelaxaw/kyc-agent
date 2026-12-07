export interface OwnershipFinding {
  owner: string;
  relationship: 'direct' | 'indirect';
  percent: number;
  sourceIds: string[];
}

export interface OwnershipReport {
  ownership: OwnershipFinding[];
  missingEvidence: { company: string; documentType: 'shareholderExtract' }[];
}

interface RunIdentity {
  runId: string;
  caseId: string;
  revision: number;
  traceId: string;
}

export type InvestigationResult = RunIdentity &
  (
    | { status: 'completed'; report: OwnershipReport; scoreExport?: 'accepted' | 'failed' }
    | { status: 'failed'; stage: 'dataset' | 'model' | 'schema' }
  );

export interface Material {
  id: string;
  type: string;
  origin: string;
  fields: Record<string, unknown>;
}

export interface CaseReviewData {
  retainedRuns(caseId: string, signal: AbortSignal): Promise<InvestigationResult[]>;

  materials(caseId: string, revision: number, signal: AbortSignal): Promise<Material[]>;
}

export function findingKey(finding: OwnershipFinding) {
  return (
    finding.relationship +
    '-' +
    finding.owner
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/-$/, '')
  );
}

export function materialName(material: Material) {
  const legalName = material.fields.legalName;

  const name = typeof legalName === 'string' ? legalName.replace(/\s+(LLC|Inc\.?)$/i, '') : '';

  if (material.type === 'shareholderExtract')
    return name ? name + ' shareholder extract' : 'Shareholder extract';

  if (material.type === 'registryRecord')
    return name ? name + ' registry record' : 'Registry record';

  if (material.type === 'application') return 'Onboarding application';

  return material.type;
}
