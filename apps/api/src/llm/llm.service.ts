import { ChatOpenRouter } from '@langchain/openrouter';

import { BadGatewayException, Injectable, ServiceUnavailableException } from '@nestjs/common';

@Injectable()
export class LlmService {
  async complete(prompt: string): Promise<{ model: string; text: string }> {
    const apiKey = process.env.OPENROUTER_API_KEY?.trim();

    const model = process.env.OPENROUTER_MODEL?.trim();

    if (!apiKey || !model) {
      throw new ServiceUnavailableException('Model connection is not configured.');
    }

    let text: string;

    try {
      const client = new ChatOpenRouter({ apiKey, model, maxRetries: 0 });

      const response = await client.invoke(prompt, { signal: AbortSignal.timeout(15_000) });

      text = response.text;
    } catch {
      throw new BadGatewayException('Model request failed.');
    }

    if (!text.trim()) {
      throw new BadGatewayException('The model returned an empty reply.');
    }

    return { model, text };
  }
}
