import { existsSync } from 'node:fs';

import { NestFactory } from '@nestjs/core';

import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';

import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from './app.module.js';

async function bootstrap() {
  if (existsSync('.env')) {
    process.loadEnvFile('.env');
  }

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ logger: true }),
  );

  app.enableShutdownHooks();

  const config = new DocumentBuilder()
    .setTitle('KYC Investigation API')
    .setVersion('0.0.1')
    .build();

  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, config));

  await app.listen(Number(process.env.PORT ?? 3000), '127.0.0.1');
}

await bootstrap();
