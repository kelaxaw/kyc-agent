import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';

import { Test } from '@nestjs/testing';

import { afterAll, beforeAll, expect, test } from 'vitest';

import { AppModule } from '../src/app.module.js';

let app: NestFastifyApplication;

beforeAll(async () => {
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();

  app = module.createNestApplication<NestFastifyApplication>(new FastifyAdapter());

  await app.init();

  await app.getHttpAdapter().getInstance().ready();
});

afterAll(async () => {
  await app?.close();
});

test('GET /ready returns the readiness status', async () => {
  const response = await app.inject({ method: 'GET', url: '/ready' });

  expect(response.statusCode).toBe(200);

  expect(response.json()).toEqual({ status: 'ready' });
});
