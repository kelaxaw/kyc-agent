# KYC Investigation technical design

Draft for review, November 30, 2026.

The system accepts onboarding data, runs an investigation in the background, and assembles a case file. A compliance officer opens the report and source evidence and records a decision. See the [early workflow sketch](../../docs/product/assets/onboarding-sketch.png), [workflow specification](spec.md) and [technology stack](../../docs/architecture/technical-stack.md).

The first milestone supports [four generated business scenarios](spec.md#demo-scenario). An officer starts a selected case from the workspace. The input is JSON containing application data, extracted fields and text, registry evidence, and prepared check outcomes. Workers use RabbitMQ and PostgreSQL. PDF upload, OCR, S3 storage, and live NeuroVision checks are candidates for later integration.

## Components and boundaries

| Component | Responsibility |
| --- | --- |
| Verification source interface | Supplies registry records, screening outcomes, and document checks. The initial implementation uses generated responses. A future NeuroVision adapter supplies identity fields and related-party check results through the same interface. |
| Synthetic data generator | Produces JSON snapshots, extracted fields or text, and source responses from scenario definitions and an explicit seed. Evaluation references are emitted separately. |
| NestJS API | Accepts onboarding data and officer requests, authorizes access, creates runs, serves progress and evidence, and records decisions. |
| PostgreSQL | Persists applications, runs, evidence, report versions, officer decisions, and outbox records. |
| RabbitMQ | Delivers investigation jobs. Each message carries a message ID, run ID, and format version. |
| Worker | Runs the procedure, calls approved sources and the model, persists step results, and assembles reports. The API and worker are separate processes with shared domain logic. |
| Integration adapters | Map provider and source data to internal contracts. The model client encapsulates OpenRouter and a possible vLLM integration. |
| React workspace | Shows status, checks, discrepancies, and cited evidence. Submits officer actions through the API. |
| Langfuse | Receives permitted traces and evaluation results. PostgreSQL serves investigation evidence and decisions. |

```mermaid
flowchart LR
    KYC[NeuroVision and other live providers] -.-> Adapter[Verification source interface]
    Adapter -->|Check result| API[NestJS API]
    Generator[Synthetic data generator] -->|Versioned JSON files| Generated[Generated case snapshots]
    Generated -->|Case and revision| Worker
    Generator --> Synthetic[Generated source responses]
    Synthetic --> Adapter
    UI[React compliance workspace] <-->|Run, review, and decide| API
    API <--> DB[(PostgreSQL)]
    DB -->|Outbox| Publisher[Publisher]
    Publisher --> MQ[RabbitMQ]
    MQ -->|Run ID| Worker[Investigation worker]
    Worker <-->|Progress and evidence| DB
    Worker <-->|Adapters| Sources[Approved sources]
    Worker <-->|JSON context and output| Model[Model adapter]
    Worker -->|Approved fields| Trace[Langfuse]
```

## Application workflow

1. **Intake.** The participant opens a generated JSON case. The synthetic source adapter supplies check results through the verification interface. Store application and extracted values with separate evidence references. Show input gaps and affected check status.
2. **Start.** The participant clicks **Run investigation**. The API writes the run and outbox record in one transaction. The workspace receives the run ID and reads persisted status. The publisher sends the job to RabbitMQ and marks it sent after confirming broker acknowledgment and routing. A broker outage leaves the record available for retry.
3. **Checks.** The worker loads the input by run ID and records the policy version. Application code performs mandatory checks and stores the results. The model receives approved context and can propose an approved follow-up tool. The worker validates authorization, arguments, and limits. Code compares exact identifiers, and the model can interpret text and draft a summary.
4. **Report.** The worker validates the output structure and evidence references, then saves a report version. Material findings cite supporting evidence. Open items carry a reason. If a limit stops the run, the officer can see collected material and incomplete checks.
5. **Review.** The officer opens the report and compares retained fields or text with application values. Each value retains provenance. Store the decision separately with author, time, action, report version, and policy version. Preserve earlier report versions when evidence changes.

## Data contracts

A generated business snapshot contains legal identifiers, application and document data, independent source records, and available check results. A material ID resolves within a specific revision. In the ownership scenario, new shareholder evidence creates a second revision and resolves an ownership branch. The [individual KYC contract](../../data/kyc/README.md) describes NeuroVision OCR field conventions.

### LLM input JSON contract

The worker validates the snapshot and constructs model context from `asOf`, `reviewType`, `policy`, `subject`, `materials[]`, and `checks[]`. A material has `id`, `type`, `origin`, and `fields`. Extracted text goes in `fields.extractedText` when available. The report cites retained IDs. Evaluation labels and provider credentials stay outside the model context.

Identity OCR uses NeuroVision's `ocr.fields[]` structure, including `title`, `value`, and optional `conf`. The generator supplies synthetic fields and text. Include `conf` when the scenario explicitly models OCR confidence or the provider supplies it. Application and registry data use their own field names. [Published NeuroVision OCR example](https://neurovision.ru/raspoznavanie-dokumentov/pasporta/mrz/)

Example material for a company representative.

```json
{
  "id": "D02",
  "type": "passport",
  "origin": "provider",
  "fields": {
    "relatedPartyId": "P01"
  },
  "ocr": {
    "fields": [
      { "title": "Surname", "value": "LESOVA" },
      { "title": "Date of birth", "value": "14.02.1987" }
    ]
  }
}
```

The synthetic source adapter reads generated JSON. A future NeuroVision adapter validates the selected response, copies allowed OCR fields, and associates them with a related party and material. Separate `checks[]` entries carry `kind`, `result`, and `sourceId`. Preserve missing, skipped, failed, and negative outcomes as distinct states. Verify mappings against representative provider responses before enabling live calls. [NeuroVision AML results](https://neurovision.ru/docs/produkty/aml/api-i-integracziya/poluchenie-rezultata/)

Prior-application search uses jurisdiction and registration number and excludes the current application. Sanctions screening covers the company and identified related parties. Retain the outcome and evidence and show unknown ownership parties for whom screening is still pending. The generator emits dated source records shared by applications in a synthetic dataset. A JSON-backed reader answers registry, prior-application, sanctions and publication queries using the selected case access and revision date. Publications can support a specific unresolved question. The [source operations and examples](plan.md#shared-synthetic-sources) define the first implementation.

| Boundary | Payload |
| --- | --- |
| Source adapter → API | Result ID, application association, check type and outcome, extracted values with provenance, and references to supporting data or documents. |
| API → worker via RabbitMQ | Persisted run ID. The worker retrieves the snapshot and materials through approved interfaces. |
| Worker → source | Fields approved for that source. Persist the outcome, result reference or permitted excerpt, and retrieval timestamp. |
| Worker ↔ model | Selected evidence and policy clauses, proposed approved tool calls, and a structured draft report. Validate evidence references within the current case. |
| API ↔ workspace | Run status, versioned report, check results, discrepancies, retained material fields and text, and officer actions for the selected report version. |

| Record | Relationships |
| --- | --- |
| Application | Customer, original inputs, documents, and one or more runs. |
| Investigation run | Application, input revision, policy version, progress, step results, and stop reason. The outbox job references the run. |
| Evidence | Run and check, source, retrieval time, available record ID, and retained material or reference according to retention policy. |
| Document material | Application and revision, extracted fields or text, and provenance. |
| Report and decision | A report version references evidence and policy clauses. A decision references the reviewed report version, author, and timestamp. |

## Onboarding integration

A live onboarding interface can define required steps by jurisdiction and legal form. Common business inputs include registration and tax records, governing documents, financial statements, licenses where applicable, director and representative identification, appointment and power-of-attorney records, beneficial owner declarations and ownership structure, and transaction and bank evidence. Sole proprietors, public companies, and foreign entities may require different records.

After an application enters review, a server adapter can assemble the case snapshot. Store application fields, attached document fields, OCR, and initial verification outcomes with their own provenance. Retain original file references and upload metadata behind authorized document access. When identity checks are pending, show that state on the case. A document service can retain the relationship between readable content and an original signed container. [Snapshot contract and evidence access](../../data/kyc/README.md)

A live service may queue a run after application submission and the availability of required initial checks. Code verifies submission completeness against a versioned schema. The agent investigates discrepancies and proposes specific requests for missing evidence. The officer decides whether to send a request. Accepted evidence creates a new revision, and duplicate notifications for the same revision reuse the existing run.

## Failures and retries

- Retry outbox publication after failure. The worker acknowledges a job after persisting its result. If a separate job continues the run, persist its outbox record before acknowledging.
- Redelivery uses the same run ID. Reuse saved step results and enforce one report per run. Safe retry after an interrupted external call depends on the source's support for idempotency keys or status queries.
- Retry transient errors with a delay and an attempt limit. Route jobs that exhaust retries to the dead-letter queue and persist the resulting run status.
- Store run status, check outcomes, and officer actions independently. Source unavailable, zero hits, and unresolved match each have separate meanings in review.

## Policy, documents, and data boundaries

- **Policy.** Start with versioned Markdown and stable clause IDs. The application selects the policy and mandatory checks. Evaluate RAG and pgvector after measuring corpus size and clause retrieval quality.
- **Evidence.** The demo API authorizes case and revision access before serving retained fields or text. C-07 and C-08 cover access to originals.
- **Model.** Evaluate OpenRouter using a server-side key and synthetic cases. Model choice is pending. Moving to vLLM would require adapter changes and renewed checks for tool calling, output structure, and quality. C-08 covers approval for live data.
- **Access.** The API authorizes officer actions. The worker checks each proposed tool call. Document contents and external results are investigation data. Integration credentials and onboarding approval are restricted to the responsible components and roles.
- **Tracing.** Send only permitted fields to Langfuse. Step duration and error category can be traced without request contents. Define deployment, permissions, and payloads with the data boundary.
- **State.** Store investigation state in PostgreSQL. The role and retention of pseudonym mappings and any requirement for Redis are open.

## Verification

The first end-to-end check uses generated JSON and synthetic source responses. Verify that the officer decision references its report version, report links resolve to retained fields or text, and source failures are shown. A contract check compares synthetic OCR with a documented NeuroVision response. An integration scenario verifies persistence during a broker outage and safe redelivery. Use Vitest for workflow behavior and offline evaluations for model quality. [Acceptance criteria](spec.md#acceptance-criteria)

## Open design decisions

| Decision | Remaining question | Affected area |
| --- | --- | --- |
| C-01, C-02 | Business onboarding, the corporate ownership scenario, and manual triggering are selected. | First run and evidence-backed ownership findings across two revisions. |
| C-03, C-07 | Synthetic JSON and OCR shape are selected. Verify live response mapping and access to originals. | Provider adapter and file retention. |
| C-04–C-06 | Confirm sources, match criteria, comparison rules, and follow-up triggers. | Worker tools, query fields, and stop conditions. |
| C-08 | Confirm approved recipients and fields for live data, including model, external sources, and tracing. | Deployment and data flows. |
| C-09, C-10 | Define officer actions, reruns, and representative acceptance examples. | Review contract, state transitions, and evaluations. |

See [open decisions](clarifications.md) for context.
