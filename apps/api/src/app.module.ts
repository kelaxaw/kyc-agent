import { Module } from '@nestjs/common';

import { HealthModule } from './health/health.module.js';

import { InvestigationsModule } from './investigations/investigations.module.js';

@Module({
  imports: [HealthModule, InvestigationsModule],
})
export class AppModule {}
