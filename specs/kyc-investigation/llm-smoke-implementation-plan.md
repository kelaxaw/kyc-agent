# First LLM call through the API

## Goal and contract

Add `POST /model/smoke`. A request with an empty body makes one model call through LangChain and OpenRouter. The route sends the fixed prompt `Reply with exactly: KYC model connection OK.` and returns `{ model, text }`, where `model` is the configured model identifier and `text` is the model's actual response.

| Scenario | Expected result |
| --- | --- |
| The model returns nonempty text | HTTP `200` with `{ model, text }` |
| `OPENROUTER_API_KEY` or `OPENROUTER_MODEL` is missing | HTTP `503`, with no provider call |
| The provider call fails, times out, or returns blank text | HTTP `502` with a short message that omits credentials and provider error details |

## Architecture and constraints

- `LlmModule` registers `LlmController` and `LlmService`. Import it into [AppModule](../../apps/api/src/app.module.ts).
- `LlmController` handles `POST /model/smoke` and passes the fixed prompt to `LlmService.complete(prompt)`. Set the successful POST status to `200` explicitly.
- `LlmService.complete(prompt: string)` returns `Promise<{ model: string; text: string }>`. It reads the server environment at call time, creates `ChatOpenRouter` with `maxRetries: 0`, and calls `invoke()` once with `AbortSignal.timeout(15_000)`. It reads `AIMessage.text` and treats blank text as a provider failure. Reading configuration at call time lets the app start and serve `/ready` without OpenRouter credentials.
- Use TypeScript, NestJS, `@langchain/openrouter`, `@langchain/core`, and Vitest. See the [project architecture](../../docs/architecture/technical-stack.md#initial-openrouter-integration) and [ChatOpenRouter documentation](https://docs.langchain.com/oss/javascript/integrations/chat/openrouter).

**Out of scope** — frontend, case data, KYC analysis, tools, and a multistep agent loop.

## Implementation sequence

1. **Test subagent establishes the failing tests.** Before the coding agent starts, add `apps/api/test/llm.e2e-spec.ts` following the [readiness test](../../apps/api/test/health.e2e-spec.ts). Boot the real `AppModule`, call the route with Fastify `inject`, and stub `ChatOpenRouter.invoke()` at the SDK boundary. Check the fixed prompt, one invocation, the response body, and the error scenarios in the contract. Assert that a missing configuration causes zero invocations. Run the tests and capture the `404` failures from the missing route.
2. **Coding agent implements the route.** Add `llm.module.ts`, `llm.controller.ts`, and `llm.service.ts` under `apps/api/src/llm/`. Add the dependencies to the [API package](../../apps/api/package.json), update the workspace lockfile, and import `LlmModule` into `AppModule`. Run the API tests, type check, and build. Run the live smoke check when credentials and a model are configured.
3. **The original test subagent reviews the implementation.** Read the coding agent's diff, rerun the verification commands, and confirm that the tests exercise the real controller and service through HTTP injection. Check the implementation against the contract and review the result of the live call if it ran. Send findings back to the coding agent and verify the fixes.

## Verification

Run from the repository root:

```sh
pnpm --filter @kyc/api test
pnpm --filter @kyc/api typecheck
pnpm --filter @kyc/api build
```

Start the API with `pnpm --filter @kyc/api dev` in a shell where `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` are set. Then run:

```sh
curl --fail-with-body -i -X POST http://127.0.0.1:3000/model/smoke
```

Expect HTTP `200` and JSON containing the configured model ID and the text `KYC model connection OK.`. Record the initial failing test run, the passing checks, and the outcome of the live check. If credentials are unavailable, record that the live call remains unverified.

### Verification results

- Before implementation, all six smoke endpoint tests received HTTP `404`. The readiness test passed.
- After implementation, all seven API tests passed. The API typecheck, API build, and repository lint also passed.
- On December 1, 2026, the live check used the OpenRouter settings from the API's local environment file. `POST /model/smoke` returned HTTP `200`, the configured model ID, and the exact text `KYC model connection OK.`.
