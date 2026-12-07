import { useEffect, useRef, type SyntheticEvent } from 'react';

import { Button } from '@/components/ui/button';

import { useCaseMaterials } from '../hooks/use-case-review';

import { EvidencePane } from './EvidencePane';

interface Props {
  caseId: string;
  revision: number;
  materialId: string;
  onDismiss: () => void;
}

export function EvidenceDialog({ caseId, revision, materialId, onDismiss }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  const materials = useCaseMaterials(caseId, revision);

  useEffect(() => {
    const dialog = ref.current;

    dialog?.showModal();

    return () => dialog?.close();
  }, []);

  function handleClosePreview() {
    ref.current?.close();

    onDismiss();
  }

  function handleCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();

    handleClosePreview();
  }

  return (
    <dialog
      ref={ref}
      aria-label="Evidence preview"
      onCancel={handleCancel}
      className="fixed inset-0 m-auto max-h-5/6 w-11/12 max-w-lg overflow-y-auto rounded-xl border bg-card text-foreground shadow-xl backdrop:bg-foreground/35"
    >
      <EvidencePane
        material={materials.data?.find((item) => item.id === materialId)}
        revision={revision}
        status={materials.status}
      />
      <div className="flex justify-end border-t px-5 py-3">
        <Button onClick={handleClosePreview} variant="outline">
          Close preview
        </Button>
      </div>
    </dialog>
  );
}
