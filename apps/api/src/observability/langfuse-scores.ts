import { Injectable } from '@nestjs/common';

import type { Score } from '../evals/ownership/scorers.js';

@Injectable()
export class LangfuseScores {
  async write(traceId: string, scores: Score[]): Promise<'accepted' | 'failed'> {
    const { LANGFUSE_BASE_URL, LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY } = process.env;

    if (!LANGFUSE_BASE_URL || !LANGFUSE_PUBLIC_KEY || !LANGFUSE_SECRET_KEY) return 'failed';

    const timestamp = new Date().toISOString();

    const body = JSON.stringify(
      scores.map((score) => ({
        ...score,
        traceId,
        id: traceId + '-' + score.name,
        dataType: 'BOOLEAN',
        timestamp,
      })),
    );

    const auth = Buffer.from(LANGFUSE_PUBLIC_KEY + ':' + LANGFUSE_SECRET_KEY).toString('base64');

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetch(new URL('/api/public/scores', LANGFUSE_BASE_URL), {
          method: 'POST',
          redirect: 'error',
          headers: { authorization: 'Basic ' + auth, 'content-type': 'application/json' },
          body,
          signal: AbortSignal.timeout(10_000),
        });

        if (response.status === 202) return 'accepted';

        if (response.status < 500) return 'failed';
      } catch {
        // A timed-out submission may have reached Langfuse. Reuse its IDs and timestamp.
      }
    }

    return 'failed';
  }
}
