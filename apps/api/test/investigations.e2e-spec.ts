import { randomBytes } from 'node:crypto';

import { setLangfuseTracerProvider } from '@langfuse/tracing';

import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';

import { Test } from '@nestjs/testing';

import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
  TracerProvider,
} from '@opentelemetry/sdk-trace';

import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';

import { AppModule } from '../src/app.module.js';

import { LangfuseTelemetry } from '../src/observability/langfuse-telemetry.js';

const revisions = [2, 10] as const;

const [earlier, later] = revisions;

const emptyReport = { ownership: [], missingEvidence: [] };

type Run = { runId: string; traceId: string };

type Score = { traceId: string; name: string; value: number; dataType: string; comment: string };

let app: NestFastifyApplication;

let caseId: string;

let firstFailure: 'model' | 'schema' | undefined;

let scoreStatus: number;

let modelCalls: number;

const scores: Score[] = [];

const exporter = new InMemorySpanExporter();

const tracer = new TracerProvider({ spanProcessors: [new SimpleSpanProcessor({ exporter })] });

function opaqueCaseId() {
  return 'B-' + randomBytes(8).toString('hex');
}

const investigationInputs = {
  listRevisions: vi.fn(async (id: string) => (id === caseId ? [later, earlier] : [])),
  load: vi.fn(async (id: string, revision: number) => ({
    input: { materials: [] },
    expectedOutput: { ownership: [], missingEvidence: [] },
    metadata: { caseId: id, revision, seed: 1 },
  })),
};

async function receive(input: Parameters<typeof fetch>[0], init?: RequestInit) {
  const request = new Request(input, init);

  if (
    request.method === 'POST' &&
    request.url === 'https://scores.example.test/api/public/scores'
  ) {
    const batch: Score[] = await request.json();

    if (!Array.isArray(batch))
      return Response.json({ message: 'Expected a score array' }, { status: 400 });

    scores.push(...batch);

    if (scoreStatus === 207) {
      return Response.json(
        {
          accepted: batch.length - 1,
          rejected: 1,
          errors: [{ message: 'Score rejected' }],
        },
        { status: 207 },
      );
    }

    return Response.json(
      { message: scoreStatus === 202 ? 'Accepted' : 'Forbidden' },
      { status: scoreStatus },
    );
  }

  if (
    request.method !== 'POST' ||
    request.url !== 'https://openrouter.ai/api/v1/chat/completions'
  ) {
    throw new Error('Unexpected outbound request: ' + request.url);
  }

  modelCalls += 1;

  if (modelCalls === 1 && firstFailure === 'model') {
    return Response.json({ error: { message: 'Provider rejected the request' } }, { status: 400 });
  }

  const content = JSON.stringify(modelCalls === 1 && firstFailure === 'schema' ? {} : emptyReport);

  const tool = (await request.json()).tools?.[0]?.function;

  const message = tool
    ? {
        role: 'assistant',
        content: null,
        tool_calls: [
          { id: 'call-1', type: 'function', function: { name: tool.name, arguments: content } },
        ],
      }
    : { role: 'assistant', content };

  return Response.json({
    id: 'synthetic-completion',
    choices: [{ index: 0, message, finish_reason: tool ? 'tool_calls' : 'stop' }],
  });
}

beforeAll(async () => {
  vi.stubEnv('LANGFUSE_BASE_URL', 'https://scores.example.test');

  vi.stubEnv('LANGFUSE_PUBLIC_KEY', 'pk-test');

  vi.stubEnv('LANGFUSE_SECRET_KEY', 'sk-test');

  vi.stubEnv('OPENROUTER_API_KEY', 'test-key');

  vi.stubEnv('OPENROUTER_MODEL', 'openai/gpt-4o-mini');

  vi.stubGlobal('fetch', receive);

  setLangfuseTracerProvider(tracer);

  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(Symbol.for('kyc.investigationInputs'))
    .useValue(investigationInputs)
    .overrideProvider(LangfuseTelemetry)
    .useValue({})
    .compile();

  app = module.createNestApplication<NestFastifyApplication>(new FastifyAdapter());

  await app.init();

  await app.getHttpAdapter().getInstance().ready();
});

beforeEach(() => {
  caseId = opaqueCaseId();

  investigationInputs.listRevisions.mockClear();

  investigationInputs.load.mockReset();

  firstFailure = undefined;

  scoreStatus = 202;

  modelCalls = 0;

  scores.length = 0;

  exporter.reset();
});

afterAll(async () => {
  try {
    await app?.close();

    setLangfuseTracerProvider(null);

    await tracer.shutdown();
  } finally {
    vi.unstubAllGlobals();

    vi.unstubAllEnvs();
  }
});

function investigate(query = '', id = caseId) {
  return app.inject({ method: 'POST', url: '/cases/' + id + '/investigations' + query });
}

function assertScores(traceId: string) {
  const received = scores.filter((score) => score.traceId === traceId);

  expect(received.map((score) => score.name).sort()).toEqual([
    'evidence',
    'missing_evidence',
    'ownership',
  ]);

  for (const score of received) {
    expect(score.dataType).toBe('BOOLEAN');

    expect([0, 1]).toContain(score.value);

    expect(score.comment).toMatch(/\S/);
  }
}

function assertRun(item: Run, revision: number) {
  expect(item).toMatchObject({
    caseId,
    revision,
    runId: expect.stringMatching(/\S/),
    traceId: expect.stringMatching(/^[0-9a-f]{32}$/),
  });

  expect(
    exporter.getFinishedSpans().some((span) => span.spanContext().traceId === item.traceId),
  ).toBe(true);
}

test('starts one run and exports three scores per available revision in numeric order', async () => {
  const response = await investigate();

  expect(response.statusCode).toBe(201);

  const items = response.json();

  expect(items).toHaveLength(revisions.length);

  expect(investigationInputs.listRevisions).toHaveBeenCalledExactlyOnceWith(caseId);

  expect(investigationInputs.load.mock.calls).toEqual(
    revisions.map((revision) => [caseId, revision]),
  );

  expect(modelCalls).toBe(revisions.length);

  expect(scores).toHaveLength(3 * revisions.length);

  for (const [index, revision] of revisions.entries()) {
    const item = items[index];

    assertRun(item, revision);

    expect(item).toMatchObject({
      status: 'completed',
      report: expect.any(Object),
      scoreExport: 'accepted',
    });

    assertScores(item.traceId);
  }

  expect(items[0].runId).not.toBe(items[1].runId);

  expect(items[0].traceId).not.toBe(items[1].traceId);
});

test('starts one run and exports three linked scores for the selected revision', async () => {
  const response = await investigate('?revision=' + later);

  expect(response.statusCode).toBe(201);

  const items = response.json();

  expect(items).toHaveLength(1);

  const [item] = items;

  assertRun(item, later);

  expect(item).toMatchObject({
    status: 'completed',
    report: expect.any(Object),
    scoreExport: 'accepted',
  });

  expect(investigationInputs.listRevisions).toHaveBeenCalledExactlyOnceWith(caseId);

  expect(investigationInputs.load).toHaveBeenCalledExactlyOnceWith(caseId, later);

  expect(modelCalls).toBe(1);

  expect(scores).toHaveLength(3);

  assertScores(item.traceId);
});

test('assigns fresh run and trace IDs and exports separate scores on repeated POSTs', async () => {
  const first = await investigate('?revision=' + later);

  expect(first.statusCode).toBe(201);

  const a = first.json()[0];

  assertRun(a, later);

  assertScores(a.traceId);

  const second = await investigate('?revision=' + later);

  expect(second.statusCode).toBe(201);

  const b = second.json()[0];

  assertRun(b, later);

  expect(a.runId).not.toBe(b.runId);

  expect(a.traceId).not.toBe(b.traceId);

  expect(modelCalls).toBe(2);

  expect(scores).toHaveLength(6);

  assertScores(a.traceId);

  assertScores(b.traceId);
});

test.each(['0', '-1', '1.5', 'abc', '', '9007199254740992', '1&revision=2', '2&revision=2'])(
  'rejects the revision query "%s" before calling the model or exporting scores',
  async (query) => {
    const response = await investigate('?revision=' + query);

    expect(response.statusCode).toBe(400);

    expect(investigationInputs.load).not.toHaveBeenCalled();

    expect(modelCalls).toBe(0);

    expect(scores).toHaveLength(0);
  },
);

test.each(['unknown case', 'absent revision'])(
  'returns a case-specific 404 for an %s',
  async (missing) => {
    const id = missing === 'unknown case' ? opaqueCaseId() : caseId;

    const response = await investigate(missing === 'absent revision' ? '?revision=99' : '', id);

    expect(response.statusCode).toBe(404);

    const { message } = response.json();

    expect(message).not.toMatch(/Cannot POST/i);

    expect(message).toContain(id);

    if (missing === 'absent revision') expect(message).toContain('99');

    expect(investigationInputs.load).not.toHaveBeenCalled();

    expect(modelCalls).toBe(0);

    expect(scores).toHaveLength(0);
  },
);

function assertMixedBatch(items: Run[], stage: 'dataset' | 'model' | 'schema') {
  expect(items).toHaveLength(2);

  const [failed, completed] = items;

  assertRun(failed, earlier);

  expect(failed).toMatchObject({ status: 'failed', stage });

  assertRun(completed, later);

  expect(completed).toMatchObject({
    status: 'completed',
    report: expect.any(Object),
    scoreExport: 'accepted',
  });

  expect(scores).toHaveLength(3);

  assertScores(completed.traceId);

  expect(failed.traceId).not.toBe(completed.traceId);
}

test('skips the model after an input read failure and completes the remaining revision', async () => {
  investigationInputs.load.mockRejectedValueOnce(new Error('Input unavailable'));

  const response = await investigate();

  expect(response.statusCode).toBe(201);

  assertMixedBatch(response.json(), 'dataset');

  expect(investigationInputs.load.mock.calls).toEqual([
    [caseId, earlier],
    [caseId, later],
  ]);

  expect(modelCalls).toBe(1);
});

test.each(['model', 'schema'] as const)(
  'continues after a %s failure and scores only the completed run',
  async (stage) => {
    firstFailure = stage;

    const response = await investigate();

    expect(response.statusCode).toBe(201);

    assertMixedBatch(response.json(), stage);

    expect(modelCalls).toBe(2);
  },
);

test.each([403, 207])(
  'keeps the run completed and flags score delivery failure on HTTP %i',
  async (status) => {
    scoreStatus = status;

    const response = await investigate('?revision=' + earlier);

    expect(response.statusCode).toBe(201);

    const items = response.json();

    expect(items).toHaveLength(1);

    const [completed] = items;

    assertRun(completed, earlier);

    expect(completed).toMatchObject({
      status: 'completed',
      report: expect.any(Object),
      scoreExport: 'failed',
    });

    expect(modelCalls).toBe(1);

    expect(scores.length).toBeGreaterThan(0);

    expect(scores.every((score) => score.traceId === completed.traceId)).toBe(true);
  },
);
