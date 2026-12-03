import { AIMessageChunk } from '@langchain/core/messages';

import { ChatOpenRouter } from '@langchain/openrouter';

import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';

import { Test } from '@nestjs/testing';

import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';

import { AppModule } from '../src/app.module.js';

const model = 'test/smoke';

const key = 'test-openrouter-key';

let app: NestFastifyApplication;

beforeAll(async () => {
  vi.stubEnv('OPENROUTER_API_KEY', undefined);

  vi.stubEnv('OPENROUTER_MODEL', undefined);

  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();

  app = module.createNestApplication<NestFastifyApplication>(new FastifyAdapter());

  await app.init();

  await app.getHttpAdapter().getInstance().ready();
});

beforeEach(() => {
  vi.stubEnv('OPENROUTER_API_KEY', key);

  vi.stubEnv('OPENROUTER_MODEL', model);
});

afterEach(() => {
  vi.restoreAllMocks();

  vi.unstubAllEnvs();
});

afterAll(async () => {
  await app?.close();
});

function smoke() {
  return app.inject({ method: 'POST', url: '/model/smoke' });
}

test('returns the configured model and actual reply from a single fixed prompt', async () => {
  const text = 'A different reply from the model.';

  const signal = new AbortController().signal;

  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(signal);

  const invoke = vi
    .spyOn(ChatOpenRouter.prototype, 'invoke')
    .mockResolvedValue(new AIMessageChunk({ content: [{ type: 'text', text }] }));

  const response = await smoke();

  expect(response.statusCode).toBe(200);

  expect(response.json()).toEqual({ model, text });

  expect(timeout).toHaveBeenCalledWith(15_000);

  expect(invoke).toHaveBeenCalledExactlyOnceWith(
    'Reply with exactly: KYC model connection OK.',
    expect.objectContaining({ signal }),
  );
});

test.each(['OPENROUTER_API_KEY', 'OPENROUTER_MODEL'])(
  'returns 503 without calling the provider when %s is missing',
  async (name) => {
    vi.stubEnv(name, undefined);

    const invoke = vi
      .spyOn(ChatOpenRouter.prototype, 'invoke')
      .mockRejectedValue(new Error('Unexpected provider call'));

    const response = await smoke();

    expect(response.statusCode).toBe(503);

    expect(invoke).not.toHaveBeenCalled();
  },
);

test.each([
  new Error(`Provider authentication failed for ${key}`),
  new DOMException('Provider deadline exceeded', 'TimeoutError'),
])('returns a sanitized 502 when the provider rejects with $name', async (error) => {
  const invoke = vi.spyOn(ChatOpenRouter.prototype, 'invoke').mockRejectedValue(error);

  const response = await smoke();

  expect(response.statusCode).toBe(502);

  expect(response.json().message).toEqual(expect.any(String));

  expect(response.json().message.trim().length).toBeGreaterThan(0);

  expect(response.body).not.toContain(error.message);

  expect(response.body).not.toContain(key);

  expect(invoke).toHaveBeenCalledTimes(1);
});

test('returns 502 for a whitespace-only reply', async () => {
  vi.spyOn(ChatOpenRouter.prototype, 'invoke').mockResolvedValue(new AIMessageChunk(' \n\t'));

  expect((await smoke()).statusCode).toBe(502);
});
