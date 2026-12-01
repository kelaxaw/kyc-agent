# Investigation API

This NestJS application uses Fastify with request logging enabled. In the scaffold, `GET /ready` reports that the HTTP application can serve requests.

See [local development](../../README.md#local-development) for startup and verification commands.

## Structure

- `src/main.ts` starts NestJS and configures Fastify.
- `src/app.module.ts` assembles the API modules.
- `src/health/` owns the readiness endpoint.
- `src/observability/` owns trace export and its application lifecycle.
- `test/` covers behavior through the assembled API.

Group controllers, providers, and unit tests by feature. Each feature module registers its own components, and `AppModule` imports the modules needed by the API.

## Langfuse

To enable trace export, set `LANGFUSE_BASE_URL`, `LANGFUSE_PUBLIC_KEY`, and `LANGFUSE_SECRET_KEY` in the API process environment before running `pnpm dev`. The base URL selects the Langfuse Cloud region or self-hosted instance. Export is disabled if any of the three values is missing.

The API registers a dedicated tracer for explicit Langfuse observations and flushes completed spans on shutdown. The scaffold does not emit investigation traces yet. Use synthetic cases for initial traces and evaluations. See [C-08](../../specs/kyc-investigation/clarifications.md#c-08-processing-boundary-and-access) for the open decisions on hosting and permitted trace data.
