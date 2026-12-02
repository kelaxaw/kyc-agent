import type { BaseMessageLike } from '@langchain/core/messages';

import type { z } from 'zod';

import { ChatOpenRouter } from '@langchain/openrouter';

import { startObservation } from '@langfuse/tracing';

import { BadGatewayException, Injectable, ServiceUnavailableException } from '@nestjs/common';

@Injectable()
export class LlmService {
  private client?: ChatOpenRouter;

  private configuredClient() {
    const apiKey = process.env.OPENROUTER_API_KEY?.trim();

    const model = process.env.OPENROUTER_MODEL?.trim();

    if (!apiKey || !model) {
      throw new ServiceUnavailableException('Model connection is not configured.');
    }

    if (!this.client || this.client.model !== model || this.client.apiKey !== apiKey) {
      this.client = new ChatOpenRouter({ apiKey, model, maxRetries: 0 });
    }

    return this.client;
  }

  async generate<S extends z.ZodObject>({
    messages,
    schema,
  }: {
    messages: BaseMessageLike[];
    schema: S;
  }): Promise<z.output<S>> {
    const generator = this.configuredClient().withStructuredOutput(schema);

    const result = await generator.invoke(messages, { signal: AbortSignal.timeout(60_000) });

    return schema.parse(result);
  }

  async smoke(): Promise<{ model: string; text: string }> {
    const client = this.configuredClient();

    const model = client.model;

    const generation = startObservation(
      'openrouter-completion',
      { model },
      { asType: 'generation' },
    );

    try {
      const response = await client.invoke('Reply with exactly: KYC model connection OK.', {
        signal: AbortSignal.timeout(15_000),
      });

      const usage = response.usage_metadata;

      if (usage) {
        generation.update({
          usageDetails: {
            input: usage.input_tokens,
            output: usage.output_tokens,
            total: usage.total_tokens,
          },
        });
      }

      const text = response.text;

      if (text.trim()) return { model, text };

      generation.update({ level: 'ERROR', statusMessage: 'Empty model reply.' });
    } catch {
      generation.update({ level: 'ERROR', statusMessage: 'Model request failed.' });

      throw new BadGatewayException('Model request failed.');
    } finally {
      generation.end();
    }

    throw new BadGatewayException('The model returned an empty reply.');
  }
}
