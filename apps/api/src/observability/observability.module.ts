import { Module } from '@nestjs/common';

import { LangfuseTelemetry } from './langfuse-telemetry.js';

@Module({
  providers: [LangfuseTelemetry],
})
export class ObservabilityModule {}
