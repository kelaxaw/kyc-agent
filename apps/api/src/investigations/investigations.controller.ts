import { BadRequestException, Controller, Inject, Param, Post, Query } from '@nestjs/common';

import { ApiCreatedResponse, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';

import { InvestigationRunsService } from './investigation-runs.service.js';

@ApiTags('Investigations')
@Controller('cases/:caseId/investigations')
export class InvestigationsController {
  constructor(@Inject(InvestigationRunsService) private readonly runs: InvestigationRunsService) {}

  @Post()
  @ApiOperation({ summary: 'Generate an ownership report for each selected case revision' })
  @ApiParam({ name: 'caseId', type: String, description: 'Synthetic case ID' })
  @ApiQuery({
    name: 'revision',
    required: false,
    schema: { type: 'integer', minimum: 1 },
    description: 'Omit to run all case revisions in order.',
  })
  @ApiCreatedResponse({ description: 'Run results and trace IDs for the selected revisions.' })
  run(@Param('caseId') caseId: string, @Query('revision') raw?: unknown) {
    if (raw === undefined) return this.runs.run(caseId);

    if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(Number(raw))) {
      throw new BadRequestException('Supply revision once as a positive integer.');
    }

    return this.runs.run(caseId, Number(raw));
  }
}
