import type { ReactNode } from 'react';

import type { Material } from '../data/case-review';

import { materialName } from '../data/case-review';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 border-b py-3 last:border-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  );
}

function ShareholderLines({ shareholders }: { shareholders: unknown[] }) {
  return (
    <ul className="grid gap-2">
      {shareholders.map((holder) => {
        if (
          !holder ||
          typeof holder !== 'object' ||
          !('name' in holder) ||
          !('percent' in holder) ||
          typeof holder.name !== 'string' ||
          typeof holder.percent !== 'number'
        )
          return null;

        return (
          <li key={holder.name} className="flex justify-between gap-4">
            <span>{holder.name}</span>
            <span className="font-medium tabular-nums">{holder.percent}%</span>
          </li>
        );
      })}
    </ul>
  );
}

export function EvidencePane({
  material,
  revision,
  status,
}: {
  material?: Material;
  revision: number;
  status: 'pending' | 'error' | 'success';
}) {
  const fields = material?.fields;

  return (
    <section aria-label="Evidence" className="min-w-0 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">Evidence</h2>
        <span className="text-xs text-muted-foreground">Revision {revision}</span>
      </div>
      {status === 'pending' && (
        <p role="status" className="mt-5">
          Loading material…
        </p>
      )}
      {status === 'error' && (
        <p role="alert" className="mt-5">
          The material could not be loaded.
        </p>
      )}
      {status === 'success' && !material && (
        <p className="mt-5 text-muted-foreground">Material unavailable in this revision.</p>
      )}
      {material && fields && (
        <>
          <div className="mt-5 border-l-2 border-primary pl-3">
            <h3 className="text-lg font-medium">{materialName(material)}</h3>
            <span className="font-mono text-xs text-muted-foreground">{material.id}</span>
          </div>
          <dl className="mt-4">
            {typeof fields.legalName === 'string' && (
              <Field label="Company">{fields.legalName}</Field>
            )}
            {typeof fields.registrationNumber === 'string' && (
              <Field label="Registration number">{fields.registrationNumber}</Field>
            )}
            {typeof fields.sourceDate === 'string' && (
              <Field label="Source date">{fields.sourceDate}</Field>
            )}
            {Array.isArray(fields.shareholders) && (
              <Field label="Registered shareholders">
                <ShareholderLines shareholders={fields.shareholders} />
              </Field>
            )}
            {Array.isArray(fields.declaredOwners) && (
              <Field label="Declared owners">{fields.declaredOwners.join(', ')}</Field>
            )}
          </dl>
          {typeof fields.extractedText === 'string' && (
            <div className="mt-3 rounded-lg bg-data-highlight p-4">
              <h4 className="text-xs font-medium text-muted-foreground">Extracted text</h4>
              <blockquote className="mt-2 leading-relaxed">{fields.extractedText}</blockquote>
            </div>
          )}
        </>
      )}
    </section>
  );
}
