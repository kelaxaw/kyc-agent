import { execFileSync } from 'node:child_process';

import { randomUUID } from 'node:crypto';

import { OutputParserException } from '@langchain/core/output_parsers';

import { type LangfuseGeneration, startObservation } from '@langfuse/tracing';

import { Inject, Injectable, NotFoundException } from '@nestjs/common';

import { ZodError } from 'zod';

import { LlmService } from '../llm/llm.service.js';

import { investigationInputs, type InvestigationInputReader } from './investigation-input.js';

import type { CaseContext } from './ownership/case-context.js';

import { ownershipPrompt, promptName, promptVersion } from './ownership/ownership.prompt.js';

import { OwnershipReportSchema, schemaVersion } from './ownership/ownership-report.js';

function applicationCommit() {
  if (process.env.APP_COMMIT) return process.env.APP_COMMIT;

  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: import.meta.dirname,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return 'unknown';
  }
}

@Injectable()
export class InvestigationsService {
  private readonly commit = applicationCommit();

  constructor(
    @Inject(LlmService) private readonly llm: LlmService,
    @Inject(investigationInputs) private readonly inputs: InvestigationInputReader,
  ) {}

  draftOwnershipReport(input: CaseContext, observation?: LangfuseGeneration) {
    return this.llm.generate({
      messages: [
        { role: 'system', content: ownershipPrompt },
        { role: 'user', content: JSON.stringify(input) },
      ],
      schema: OwnershipReportSchema,
      observation,
    });
  }

  async run(caseId: string, revision?: number) {
    const revisions = await this.inputs.listRevisions(caseId);

    if (!revisions.length) throw new NotFoundException(`Case ${caseId} has no snapshots.`);

    if (revision !== undefined && !revisions.includes(revision)) {
      throw new NotFoundException(`Case ${caseId} has no snapshot for revision ${revision}.`);
    }

    const selected = revision === undefined ? revisions.toSorted((a, b) => a - b) : [revision];

    const results = [];

    for (const item of selected) results.push(await this.runRevision(caseId, item));

    return results;
  }

  private async runRevision(caseId: string, revision: number) {
    const runId = randomUUID();

    const metadata = {
      runId,
      caseId,
      revision,
      promptName,
      promptVersion,
      schemaVersion,
      applicationCommit: this.commit,
    };

    const observation = startObservation(
      'ownership-report',
      { model: process.env.OPENROUTER_MODEL, metadata },
      { asType: 'generation' },
    );

    // A disabled tracer returns the OpenTelemetry all-zero trace ID.
    const traceId = /^0+$/.test(observation.traceId)
      ? randomUUID().replaceAll('-', '')
      : observation.traceId;

    const identity = { runId, caseId, revision, traceId };

    let stage: 'dataset' | 'model' | 'schema' = 'dataset';

    try {
      const input = await this.inputs.load(caseId, revision);

      observation.update({ input });

      stage = 'model';

      const report = await this.draftOwnershipReport(input, observation);

      observation.update({ output: report });

      return { ...identity, status: 'completed' as const, report };
    } catch (error) {
      if (
        stage === 'model' &&
        (error instanceof OutputParserException || error instanceof ZodError)
      )
        stage = 'schema';

      observation.update({
        level: 'ERROR',
        statusMessage: `Investigation failed at the ${stage} stage.`,
      });

      return { ...identity, status: 'failed' as const, stage };
    } finally {
      observation.end();
    }
  }
}
