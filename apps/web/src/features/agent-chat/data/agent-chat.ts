export interface AgentCitation {
  materialId: string;
  revision: number;
  label: string;
  detail?: string;
}

export type AgentReportPart = {
  type: 'report';
  label: string;
  title: string;
  summary: string;
  issue: string;
  citations: AgentCitation[];
  needsAction: boolean;
};

export type AgentMessagePart =
  | AgentReportPart
  | { type: 'sources'; citations: AgentCitation[] }
  | { type: 'company-message'; messageId: string; label: string };

export interface AgentTurn {
  id: string;
  role: 'officer' | 'agent' | 'company';
  text: string;
  sentAt: string;
  revision?: number;
  runId?: string;
  finding?: string;
  parts?: AgentMessagePart[];
}

export interface AgentChatData {
  read(caseId: string, signal: AbortSignal): Promise<AgentTurn[]>;

  send(caseId: string, question: string): Promise<void>;
}

export function threadKey(caseId: string) {
  return ['agent-chat', caseId] as const;
}
