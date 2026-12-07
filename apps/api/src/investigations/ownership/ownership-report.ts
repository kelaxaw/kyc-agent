import { z } from 'zod';

export const schemaVersion = '1';

const text = z.string().nonempty();

export const OwnershipReportSchema = z.strictObject({
  ownership: z.array(
    z.strictObject({
      owner: text.describe(
        'Full name of the person or legal entity as written in the supporting material.',
      ),
      relationship: z.enum(['direct', 'indirect']),
      percent: z.number().min(0).max(100),
      sourceIds: z.array(text),
    }),
  ),
  missingEvidence: z.array(
    z.strictObject({
      company: text,
      documentType: z.literal('shareholderExtract'),
    }),
  ),
});

export type OwnershipReport = z.infer<typeof OwnershipReportSchema>;
