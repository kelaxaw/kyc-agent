import { Module } from '@nestjs/common';

import { LlmModule } from '../llm/llm.module.js';

import { ObservabilityModule } from '../observability/observability.module.js';

import { FileInvestigationInputs, investigationInputs } from './investigation-input.js';

import { InvestigationRunsService } from './investigation-runs.service.js';

import { InvestigationsController } from './investigations.controller.js';

import { InvestigationsService } from './investigations.service.js';

@Module({
  imports: [LlmModule, ObservabilityModule],
  controllers: [InvestigationsController],
  providers: [
    InvestigationsService,
    InvestigationRunsService,
    { provide: investigationInputs, useClass: FileInvestigationInputs },
  ],
  exports: [InvestigationsService],
})
export class InvestigationsModule {}
