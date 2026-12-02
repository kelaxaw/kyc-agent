import { Inject, Injectable } from '@nestjs/common';

import { LlmService } from '../llm/llm.service.js';

import type { CaseContext } from './ownership/case-context.js';

import { ownershipPrompt } from './ownership/ownership.prompt.js';

import { OwnershipReportSchema } from './ownership/ownership-report.js';

@Injectable()
export class InvestigationsService {
  constructor(@Inject(LlmService) private readonly llm: LlmService) {}

  draftOwnershipReport(input: CaseContext) {
    return this.llm.generate({
      messages: [
        { role: 'system', content: ownershipPrompt },
        { role: 'user', content: JSON.stringify(input) },
      ],
      schema: OwnershipReportSchema,
    });
  }
}
