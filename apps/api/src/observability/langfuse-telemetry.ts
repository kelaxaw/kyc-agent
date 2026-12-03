import { LangfuseSpanProcessor } from '@langfuse/otel';

import { setLangfuseTracerProvider } from '@langfuse/tracing';

import { Injectable, type OnApplicationShutdown, type OnModuleInit } from '@nestjs/common';

import { TracerProvider } from '@opentelemetry/sdk-trace';

@Injectable()
export class LangfuseTelemetry implements OnModuleInit, OnApplicationShutdown {
  private tracerProvider?: TracerProvider;

  onModuleInit() {
    const {
      LANGFUSE_BASE_URL: baseUrl,
      LANGFUSE_PUBLIC_KEY: publicKey,
      LANGFUSE_SECRET_KEY: secretKey,
    } = process.env;

    if (!baseUrl || !publicKey || !secretKey) {
      return;
    }

    this.tracerProvider = new TracerProvider({
      spanProcessors: [new LangfuseSpanProcessor({ baseUrl, publicKey, secretKey })],
    });

    setLangfuseTracerProvider(this.tracerProvider);
  }

  async onApplicationShutdown() {
    if (this.tracerProvider) {
      setLangfuseTracerProvider(null);

      await this.tracerProvider.shutdown();
    }
  }
}
