import { createHash } from 'node:crypto';

export const promptName = 'ownership-report';

export const ownershipPrompt = `You assist a compliance officer reviewing company ownership.
Using the supplied evidence, identify the company's direct and indirect owners
and their ownership percentages. Cite the material IDs supporting each finding.
If an ownership link is unresolved, state what evidence is missing.`;

export const promptVersion = createHash('sha256').update(ownershipPrompt).digest('hex');
