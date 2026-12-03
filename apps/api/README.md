# Investigation API

This NestJS application uses Fastify with request logging enabled. In the scaffold, `GET /ready` reports that the HTTP application can serve requests.

See [local development](../../README.md#local-development) for startup and verification commands.

Run `pnpm --filter @kyc/api dev` from the repository root and open [Swagger UI](http://127.0.0.1:3000/docs). Expand `GET /ready`, select **Try it out**, then **Execute**. The API returns HTTP 200 with `{"status":"ready"}`. If you set `PORT`, use that port in the URL.

## Structure

- `src/main.ts` starts NestJS and configures Fastify.
- `src/app.module.ts` assembles the API modules.
- `src/health/` owns the readiness endpoint.
- `src/observability/` owns trace export and its application lifecycle.
- `test/` covers behavior through the assembled API.

Group controllers, providers, and unit tests by feature. Each feature module registers its own components, and `AppModule` imports the modules needed by the API.

## Langfuse

Set `LANGFUSE_BASE_URL` to the origin of the project's Langfuse instance and set `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` to that project's API key pair. Use the API process environment or the local `apps/api/.env` file. Restart the API after changing these settings. All three values are required for export.

To check delivery, start the API with `pnpm --filter @kyc/api dev`, send `curl -X POST http://127.0.0.1:3000/model/smoke`, then open Tracing in the Langfuse project and look for `openrouter-completion`. The generation records the configured model, duration, token counts when available, and a generic error status on failure. Prompt and response text stay out of the trace. The API flushes completed observations on shutdown. See [C-08](../../specs/kyc-investigation/clarifications.md#c-08-processing-boundary-and-access) for the data boundary.

## Synthetic ownership investigation

Generate the baseline from the repository root with `pnpm generate:kyb --scenario corporate-owner --seed 42`. Set `KYB_DATASET_ROOT` to the absolute dataset directory printed by the generator. In deployments without a Git checkout, set `APP_COMMIT` to the application commit SHA.

Start the API, substitute the generated case ID below, and send one request for the two-revision baseline.

```sh
curl -X POST "http://127.0.0.1:3000/cases/<caseId>/investigations"
```

Append `?revision=2` to select only the second revision. Each POST starts fresh runs. HTTP 201 returns an ordered array with the run and trace IDs for each revision. Completed items contain the generated report. Failed items identify the dataset, model, or schema stage. An invalid revision selector returns 400. A missing case or revision returns 404.

The synthetic baseline sends the selected snapshot's review date, subject and materials to OpenRouter. The configured Langfuse exporter sends each completed observation with its synthetic input, report or failure stage, and version metadata. Use the returned trace ID to inspect the generation. Run the experiment below to compare reports against revision references.

### Compare repeated runs in Langfuse Experiments

Set `KYB_DATASET_ROOT` to the absolute path printed by the generator. Configure the OpenRouter and Langfuse settings in the environment or in `apps/api/.env`. From the repository root, run the following for the seed 42 Globex case:

```sh
pnpm eval:ownership --case-id B-2270adc1b2e36bc2 --repeats 5
```

Each repeat creates a separate Langfuse experiment over all revisions of that case. Five repeats of the two-revision case make ten model calls. Omit `--repeats` for a single series. The command reads the synthetic dataset once, invokes the same report generator as the API, and scores ownership, evidence citations, and missing evidence against the revision reference. The reference is available to the evaluators and stored with the experiment item. Only the case input goes to the model.

Open the printed experiment links to compare the same revision across runs. A failed task or missing evaluation gives the command a nonzero exit status. A completed evaluation with a false score remains available for comparison.
