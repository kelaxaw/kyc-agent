import { BaseCallbackHandler } from '@langchain/core/callbacks/base';

import type { BaseMessageLike } from '@langchain/core/messages';

import type { z } from 'zod';

import { ChatOpenRouter } from '@langchain/openrouter';

import { type LangfuseGeneration, startObservation } from '@langfuse/tracing';

import { BadGatewayException, Injectable, ServiceUnavailableException } from '@nestjs/common';

function usageCallback(generation: LangfuseGeneration) {
  const handler = BaseCallbackHandler.fromMethods({
    handleLLMEnd(result) {
      const usage = result.llmOutput?.tokenUsage;

      if (!usage) return;

      generation.update({
        usageDetails: {
          input: usage.prompt_tokens,
          output: usage.completion_tokens,
          total: usage.total_tokens,
        },
        costDetails:
          Number.isFinite(usage.cost) && usage.cost >= 0 ? { total: usage.cost } : undefined,
      });
    },
  });

  // Record the provider charge before structured output parsing can fail or end the span.
  handler.awaitHandlers = true;

  return handler;
}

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
    observation,
  }: {
    messages: BaseMessageLike[];
    schema: S;
    observation?: LangfuseGeneration;
  }): Promise<z.output<S>> {
    const client = this.configuredClient();

    const generation =
      observation ??
      startObservation('openrouter-completion', { model: client.model }, { asType: 'generation' });

    try {
      const result = await client.withStructuredOutput(schema).invoke(messages, {
        signal: AbortSignal.timeout(60_000),
        callbacks: [usageCallback(generation)],
      });

      return schema.parse(result);
    } catch (error) {
      generation.update({ level: 'ERROR', statusMessage: 'Structured generation failed.' });

      throw error;
    } finally {
      if (!observation) generation.end();
    }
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
        callbacks: [usageCallback(generation)],
      });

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
