import { parseArgs } from 'node:util';

import { LangfuseClient } from '@langfuse/client';

import { getLangfuseTracerProvider } from '@langfuse/tracing';

import { NestFactory } from '@nestjs/core';

import { context, trace } from '@opentelemetry/api';

import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';

import {
  investigationInputs,
  type InvestigationInputReader,
} from '../../investigations/investigation-input.js';

import { InvestigationsModule } from '../../investigations/investigations.module.js';

import { InvestigationsService } from '../../investigations/investigations.service.js';

import { schemaVersion } from '../../investigations/ownership/ownership-report.js';

import { promptName, promptVersion } from '../../investigations/ownership/ownership.prompt.js';

import {
  evaluateEvidence,
  evaluateMissingEvidence,
  evaluateOwnership,
  scorerVersion,
} from './scorers.js';

import { readOwnershipReference, type OwnershipExperimentItem } from './reference.js';

async function main() {
  const { values } = parseArgs({
    options: { 'case-id': { type: 'string' }, repeats: { type: 'string', default: '1' } },
  });

  const caseId = values['case-id'];

  const repeats = Number(values.repeats);

  if (!caseId || !/^[1-9]\d*$/.test(values.repeats) || !Number.isSafeInteger(repeats)) {
    throw new Error('Usage: pnpm eval:ownership --case-id CASE_ID [--repeats N]');
  }

  const root = process.env.KYB_DATASET_ROOT?.trim();

  if (!root) throw new Error('Missing configuration: KYB_DATASET_ROOT');

  for (const key of [
    'OPENROUTER_MODEL',
    'OPENROUTER_API_KEY',
    'LANGFUSE_BASE_URL',
    'LANGFUSE_PUBLIC_KEY',
    'LANGFUSE_SECRET_KEY',
  ]) {
    if (!process.env[key]?.trim()) throw new Error('Missing configuration: ' + key);
  }

  // The SDK attaches experiment attributes to the active item span.
  context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());

  const app = await NestFactory.createApplicationContext(InvestigationsModule, { logger: false });

  trace.setGlobalTracerProvider(getLangfuseTracerProvider());

  const langfuse = new LangfuseClient();

  try {
    const reader = app.get<InvestigationInputReader>(investigationInputs);

    const reports = app.get(InvestigationsService);

    const revisions = await reader.listRevisions(caseId);

    if (!revisions.length) throw new Error('No case revisions found for ' + caseId);

    const data = await Promise.all(
      revisions.map(async (revision) => {
        const input = await reader.load(caseId, revision);

        return { input, ...(await readOwnershipReference(root, caseId, revision, input)) };
      }),
    );

    const series = new Date().toISOString();

    for (let repeat = 1; repeat <= repeats; repeat++) {
      const result = await langfuse.experiment.run<
        OwnershipExperimentItem['input'],
        OwnershipExperimentItem['expectedOutput'],
        OwnershipExperimentItem['metadata']
      >({
        name: promptName,
        runName: `${promptName} ${caseId} ${series} (${repeat}/${repeats})`,
        data,
        maxConcurrency: 1,
        metadata: {
          model: process.env.OPENROUTER_MODEL,
          promptVersion,
          schemaVersion,
          scorerVersion,
          repeat,
        },
        task: async (item) => {
          if ('datasetId' in item || !item.input)
            throw new Error('Expected a local case revision.');

          return reports.draftOwnershipReport(item.input);
        },
        evaluators: [
          async ({ input, expectedOutput, metadata, output }) => {
            if (!expectedOutput || !metadata) throw new Error('Missing revision reference.');

            const params = { input, expectedOutput, metadata, output };

            return [
              evaluateOwnership(params),
              evaluateEvidence(params),
              evaluateMissingEvidence(params),
            ].map((score) => ({ ...score, dataType: 'BOOLEAN' as const }));
          },
        ],
      });

      console.log(await result.format());

      if (
        result.itemResults.length !== data.length ||
        result.itemResults.some((item) => item.evaluations.length !== 3)
      ) {
        console.error('Incomplete experiment: some revisions or evaluations failed.');

        process.exitCode = 1;
      }
    }
  } finally {
    try {
      await langfuse.shutdown();
    } finally {
      await app.close();

      trace.disable();

      context.disable();
    }
  }
}

await main();
