import { Module } from '@nestjs/common';

import { LangfuseTelemetry } from './langfuse-telemetry.js';

import { LangfuseScores } from './langfuse-scores.js';

@Module({
  providers: [LangfuseTelemetry, LangfuseScores],
  exports: [LangfuseScores],
})
export class ObservabilityModule {}
