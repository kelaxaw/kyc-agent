# KYC Investigation technology stack

Draft architecture, November 27, 2026. See the [product specification](../../specs/kyc-investigation/spec.md) and [open decisions](../../specs/kyc-investigation/clarifications.md).

## Selected stack

| Area | Selection |
| --- | --- |
| Repository | Turborepo monorepo |
| Application language | TypeScript |
| Backend | NestJS |
| Web application | React SPA |
| Interface | Tailwind CSS and shadcn/ui, with the default light theme |
| Primary data store | PostgreSQL |
| Demo evidence | Generated synthetic JSON with extracted document fields and text |
| Background jobs | RabbitMQ and a separate investigation worker |
| Initial model provider | OpenRouter with a server-side key. Model selection is pending. |
| Possible self-hosted model service | vLLM, subject to compatibility and quality checks |
| Model observability and evaluation | Langfuse. Hosting and trace payloads are open. |
| Application tests | Vitest with `expect` imported from `vitest` |
| Additional runtimes | Keep the application in TypeScript. Introduce Python only for a separately established need. |

The recommended runtime is Node.js LTS. The NestJS HTTP adapter is open. Consider pgvector if evaluation establishes a need for embedding-based retrieval.

## Proposed dependencies

| Area | Candidate | Purpose |
| --- | --- | --- |
| Workspace and dependencies | pnpm workspaces | Manage packages in the monorepo |
| Web build | Vite | Build and serve the React SPA |
| Backend runtime | Node.js LTS | Run the API and worker |
| Database and migrations | Drizzle ORM and Drizzle Kit | PostgreSQL access and versioned migrations |
| Validation | Zod | Validate API payloads, tool arguments, and model results |
| Server state in the UI | TanStack Query | Fetch, refresh, and cache server data |
| Web navigation | React Router | Application queue, investigation view, and review |
| Background execution | RabbitMQ consumer in a dedicated worker process | Run investigations outside the HTTP request |
| Model and tool calls | AI SDK Core | TypeScript API for model access, tools, and structured output |
| React testing | React Testing Library with Vitest | Test interface behavior |
| Local environment | Docker Compose | Run the application and its dependencies |

Pin compatible versions when the scaffold is implemented.

## Runtime and framework

NestJS provides explicit dependency injection for substituting model clients, source adapters, the database, and the broker. The proposal uses one modular application with an HTTP API and separate worker process. Start with investigation, integrations, and infrastructure modules and refine boundaries as responsibilities emerge.

The worker can use a Nest standalone application context without an HTTP server. Put authorization and tool validation in the application layer so those checks run outside HTTP guards and pipes. Allow for dependency injection setup, decorator support, and test configuration when building the scaffold.

The TypeScript application calls OpenRouter and a possible vLLM service over HTTP.

## Investigation execution

RabbitMQ delivers background jobs. PostgreSQL is the source of truth for investigation state and results.

1. The demo API accepts a manual launch request from the compliance workspace and validates input and access. Provider events can be added with a future integration.
2. Create a run and an outbox record in one PostgreSQL transaction.
3. The publisher reads the outbox, sends the message to RabbitMQ, and marks it sent after publisher confirmation and successful routing. Retry publication after failure.
4. The API returns the persisted run ID. The workspace reads status separately while processing continues.
5. The worker runs mandatory and approved additional checks, then saves step results and evidence.
6. The worker manually acknowledges the message after persistence. The officer reviews the report and records a decision through the API.

The outbox durably records publication intent, so work accepted during a broker outage remains available for retry. A crash between publication and updating the outbox can cause redelivery. Design for this outcome.

Start with status polling. Consider server-sent events if progress needs to appear more promptly.

Use action IDs, persisted step results, bounded retries, and cancellation handling to prevent duplicate paid calls, reports, or external effects. Persist enough state to resume after a worker restart.

### Initial queue configuration

- Use one investigation queue and a dead-letter queue (DLQ) for messages that remain unprocessable after bounded retries.
- Include the message ID, run ID, and contract version. The worker loads evidence and case data by ID from approved storage.
- Use a durable queue, persistent messages, publisher confirms, and handling for unroutable messages. Confirm queue type and deployment settings during implementation.
- Acknowledge manually after persistence. Bound prefetch and worker concurrency.
- Retry transient failures with a delay and an attempt limit. Send malformed messages and exhausted retries to the DLQ.
- Handle redelivery and concurrent runs idempotently. For external actions, use source-supported idempotency keys or define how to reconcile an uncertain outcome.
- Align job duration with acknowledgment timeout and worker shutdown behavior. Job granularity, retry settings, and DLQ recovery remain open.

RabbitMQ requires persistent storage, credentials, health checks, and reconnect handling. The proposed local setup uses Docker Compose and the management interface. The Node.js client is open.

## Model and agent workflow

AI SDK Core is a candidate for model and tool calls from TypeScript. Store investigation state in PostgreSQL.

### Initial OpenRouter integration

Use a server-side API key and generated synthetic cases. Model selection is pending. The handling of live personal data and documents is an open decision in C-08.

A small model adapter contains OpenRouter routing behavior. Configuration selects the provider, endpoint, model, credentials, timeouts, and call limits. Design the adapter contract around the investigation workflow.

Select a model and serving provider with the required tool and structured-output support. For comparable evaluations, record routing configuration, prompt version, model, actual provider when available, latency, and cost. Track fallback routing explicitly.

### Possible vLLM deployment

Validate tool calling, structured output, JSON Schema support, chat templates, tool parsing, cancellation, and error behavior. Run the same acceptance cases against both configurations. Migration may require changes to the adapter, prompt, and server settings.

The application runs mandatory checks. The model may propose approved follow-up actions. The server validates permissions and arguments before execution and validates results before persistence and display.

## Policies, documents, and observability

- **Policy.** Start with versioned Markdown and clause IDs. Evaluate RAG and pgvector against a demonstrated retrieval need. Choose an embedding model separately if needed.
- **Evidence.** The demo uses synthetic JSON with extracted fields and text. C-07 and C-08 cover placement and retention of original documents.
- **Redis.** Application requirements have yet to establish a role for Redis. Track self-hosted Langfuse dependencies separately.
- **Langfuse.** Use approved traces and evaluation data to investigate model quality. Store evidence, report versions, and officer decisions in PostgreSQL. C-08 covers Langfuse hosting and filtering.
- **Logs.** Propagate an investigation ID across requests and jobs. Define allowable personal data in logs with the rest of the data boundary.

## Staff access

A live workspace requires staff sign-in and server-side authorization for applications, evidence, and decisions. The identity provider, roles, and authentication library remain open.

Enforce permissions in the API and worker tools.

## Implementation and quality checks

- Run application unit and integration tests in Vitest with `expect` imported from `vitest`.
- Test the API with a Nest test application. Configure decorator and dependency injection support in the scaffold.
- Run integration tests with test PostgreSQL and RabbitMQ instances. Cover redelivery, failed outbox publication, and persistence before acknowledgment.
- Test React behavior with React Testing Library and Vitest.
- Evaluate factual accuracy, mandatory check coverage, and evidence references on selected cases. C-10 covers thresholds.
- Use application tests for action authorization, isolation between cases, and decision persistence.
- Define type-check, lint, test, and build commands in the scaffold. Formatting and lint tooling remain open.

## Proposed monorepo layout

```text
apps/
  web/                 # React SPA
  api/                 # NestJS HTTP API and webhooks
  worker/              # Investigation worker
packages/
  contracts/           # Shared data contracts
  db/                  # Database access and migrations
  investigation/       # Procedure, tools, and model calls
docs/
specs/
```

The API and worker share domain logic. Refine package boundaries during implementation and extract configuration or interface packages when they have multiple consumers.

## Open technical decisions

1. Node.js LTS version and NestJS HTTP adapter.
2. Model call library, initial OpenRouter model, and possible vLLM configuration.
3. RabbitMQ client, topology, queue settings, job granularity, and progress persistence.
4. Authentication, roles, and server-side authorization.
5. KYC provider contract, webhooks, and approved external sources.
6. Storage, retention, and deletion of original documents and evidence.
7. Application and Langfuse hosting, permitted hosted model data, and the possible vLLM boundary.
8. Need for RAG or embedding search.

## References

- [NestJS custom providers and dependency injection](https://docs.nestjs.com/fundamentals/custom-providers)
- [NestJS standalone application context](https://docs.nestjs.com/standalone-applications)
- [AI SDK Core](https://ai-sdk.dev/docs/ai-sdk-core/overview)
- [OpenRouter tool calling](https://openrouter.ai/docs/guides/features/tool-calling)
- [OpenRouter structured outputs](https://openrouter.ai/docs/guides/features/structured-outputs)
- [vLLM tool calling](https://docs.vllm.ai/en/stable/features/tool_calling/)
- [RabbitMQ work queue example](https://www.rabbitmq.com/tutorials/tutorial-two-javascript)
- [RabbitMQ publisher confirms and consumer acknowledgments](https://www.rabbitmq.com/docs/confirms)
- [RabbitMQ reliability](https://www.rabbitmq.com/docs/reliability)
- [RabbitMQ dead-letter exchanges](https://www.rabbitmq.com/docs/dlx)
- [Vitest expect](https://vitest.dev/api/expect)
- [Langfuse data masking](https://langfuse.com/docs/observability/features/masking)
