import { Button } from '@/components/ui/button';

import type { AgentCitation } from '../data/agent-chat';

export type OpenEvidence = (materialId: string, revision: number, originMessageId: string) => void;

interface SourceProps {
  citation: AgentCitation;
  messageId: string;
  onOpenEvidence: OpenEvidence;
}

function SourceLink({ citation, messageId, onOpenEvidence }: SourceProps) {
  function handleOpenEvidence() {
    onOpenEvidence(citation.materialId, citation.revision, messageId);
  }

  return (
    <li className="min-w-0">
      <Button
        variant="outline"
        onClick={handleOpenEvidence}
        className="h-auto max-w-full justify-start gap-3 border-primary/20 bg-card px-3 py-2 text-left whitespace-normal hover:border-primary/50 hover:bg-card"
      >
        <span className="flex min-w-0 flex-col">
          <span className="text-sm text-primary">{citation.label}</span>
          {citation.detail && (
            <span className="text-xs font-normal text-muted-foreground">{citation.detail}</span>
          )}
        </span>
        <span aria-hidden="true" className="ml-auto text-primary">
          ↗
        </span>
      </Button>
    </li>
  );
}

export function AgentReplySources({
  citations,
  messageId,
  onOpenEvidence,
}: {
  citations: AgentCitation[];
  messageId: string;
  onOpenEvidence: OpenEvidence;
}) {
  return (
    <ul aria-label="Evidence sources" className="flex flex-wrap gap-2">
      {citations.map((citation) => (
        <SourceLink
          key={citation.materialId}
          citation={citation}
          messageId={messageId}
          onOpenEvidence={onOpenEvidence}
        />
      ))}
    </ul>
  );
}
