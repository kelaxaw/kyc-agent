import { Module } from '@nestjs/common';

import { HealthModule } from './health/health.module.js';

import { LlmModule } from './llm/llm.module.js';

import { ObservabilityModule } from './observability/observability.module.js';

@Module({
  imports: [HealthModule, LlmModule, ObservabilityModule],
})
export class AppModule {}
