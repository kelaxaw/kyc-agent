import { execFileSync } from 'node:child_process';

import { randomUUID } from 'node:crypto';

import { OutputParserException } from '@langchain/core/output_parsers';

import { startObservation } from '@langfuse/tracing';

import { Inject, Injectable, NotFoundException } from '@nestjs/common';

import { ZodError } from 'zod';

import {
  evaluateOwnership,
  evaluateEvidence,
  evaluateMissingEvidence,
  scorerVersion,
} from '../evals/ownership/scorers.js';

import { LangfuseScores } from '../observability/langfuse-scores.js';

import { investigationInputs, type InvestigationInputReader } from './investigation-input.js';

import { InvestigationsService } from './investigations.service.js';

import { promptName, promptVersion } from './ownership/ownership.prompt.js';

import { schemaVersion } from './ownership/ownership-report.js';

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
export class InvestigationRunsService {
  private readonly commit = applicationCommit();

  constructor(
    @Inject(investigationInputs) private readonly inputs: InvestigationInputReader,
    @Inject(InvestigationsService) private readonly investigations: InvestigationsService,
    @Inject(LangfuseScores) private readonly scores: LangfuseScores,
  ) {}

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
      scorerVersion,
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
      const item = await this.inputs.load(caseId, revision);

      observation.update({ input: item.input, metadata: { ...metadata, ...item.metadata } });

      stage = 'model';

      const report = await this.investigations.draftOwnershipReport(item.input);

      const params = { ...item, output: report };

      const scores = [
        evaluateOwnership(params),
        evaluateEvidence(params),
        evaluateMissingEvidence(params),
      ];

      const scoreExport = await this.scores.write(traceId, scores);

      observation.update({
        output: report,
        metadata: { ...metadata, ...item.metadata, scoreExport },
      });

      return { ...identity, status: 'completed' as const, report, scoreExport };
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
