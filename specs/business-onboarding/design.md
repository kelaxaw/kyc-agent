# Business onboarding technical design

Technical design for [spec.md](spec.md) and [product.md](product.md), using the terminology from [GLOSSARY.md](../../GLOSSARY.md).

## Components

The system consists of a React SPA (`apps/web`), a NestJS + Fastify HTTP API (`apps/api`), and a dedicated NestJS standalone investigation worker (`apps/worker`, sharing domain modules with `apps/api`), backed by PostgreSQL, RabbitMQ, and S3-compatible object storage. The API creates investigation runs and dispatches job IDs via RabbitMQ; the worker picks up each job by `runId`, executes the investigation, and persists findings and reports in PostgreSQL.

```mermaid
flowchart LR
    Web["Web workspace (apps/web)"] <-->|HTTP + JWT| API["NestJS API (apps/api)"]
    API --> Auth["Auth module (Better Auth)"]
    API --> Intake["Intake & Case module"]
    API --> Templates["Template & Rule Compiler"]

    Intake <--> DocStore["DocumentStore & Parser"]
    DocStore <--> S3[("S3-compatible storage")]
    Templates <--> Model["LLM adapter (OpenRouter)"]

    Auth <--> PG[("PostgreSQL")]
    Intake <--> PG
    Templates <--> PG
    API -->|Run + outbox| PG
    PG -->|Outbox publisher| MQ["RabbitMQ"]
    MQ -->|runId| Worker["Investigation worker"]

    Worker --> Harness["InvestigationHarness"]
    Harness <--> PG
    Harness <--> DocStore
    Harness <--> Agent["Single tool-calling LLM agent"]
    Harness --> Registry["ToolRegistry"]
    Registry --> SynthAdapters["Synthetic dataset adapters (data/kyb)"]
    Registry --> UkAdapters["UK demo source adapters"]
    Harness --> Scoring["ScoringEngine (deterministic)"]
    Agent <--> Model

    API --> Obs["ObservabilityModule (Langfuse + TracePolicy)"]
    Worker --> Obs
    Evals["Evaluations CLI (apps/api/src/evals)"] --> Harness
    Evals --> Scoring
    Evals --> Obs
```

### Web workspace (`apps/web`)

Single React SPA with a global left icon-rail sidebar for switching between pages:

- **Applications queue and Company intake:** Lists applications and opens a minimal **New application** drawer/form for UK intake fields and supporting document uploads.
- **Company Case page:** Displays case header (company title, dates, IDs, risk labels, and **Resolve** / **Escalate** actions) and two tabs in this iteration:
  - **Overview:** AI summary block, risk score sidebar (total score, rule contributions, thresholds, screening breakdown), and internal officer-only comments (with an optional **Show AI remarks** toggle).
  - **Evidence:** List of uploaded and retained documents (description, size, uploader, timestamp) with download and delete actions backed by S3.
- **Case Templates page:** Manages the recommended default template and named custom templates (rules, weights, missing-evidence points, medium/high thresholds). Supports inline clarification on a rule card when an officer enters an ambiguous plain-language condition.
- **Tools page:** Displays each registered tool's supported jurisdictions, checks, inputs, and outputs, and lets the compliance officer enable or disable tools for runs.
- **Deferred UI scope:** Free-form Agent Chat is deferred to a later iteration; rule clarification runs inline on the Case Templates page.

### Backend API and Worker (`apps/api`, `apps/worker`)

| Component | Responsibility and boundaries |
| --- | --- |
| **Auth module** | Better Auth with JWT and role-based access control (`compliance_officer`, `company_representative`), backed by PostgreSQL. Enforces officer-only permissions on tool selection, template edits, internal comments, and final onboarding decisions. |
| **Intake & Case module** | Accepts company applications and supporting documents, advances numbered case revisions when new materials arrive, creates investigation runs and outbox jobs, serves case snapshots and reports, persists internal officer comments, and records officer decisions separately from agent assessments. |
| **Outbox publisher & RabbitMQ** | Reliably delivers investigation job messages (`runId`) from PostgreSQL outbox records to the RabbitMQ investigation queue (with dead-letter queue for exhausted retries). |
| **Investigation worker** | Separate NestJS standalone process sharing domain logic with `apps/api`. Consumes job messages by `runId`, loads the persisted run, case revision, template snapshot, and tool allowlist from PostgreSQL, runs `InvestigationHarness`, persists step results and the final report, and acknowledges the message only after persistence. |
| **DocumentStore & Parser** | Stores raw uploaded documents and public UK filings in S3-compatible object storage via a standard S3 client, extracts text/fields from PDFs and text files, and stores metadata plus extracted text in PostgreSQL. Enforces strict case-scoped lookup by `(caseId, revision, materialId)`. |
| **Template & Rule Compiler module** | `TemplateService` stores the recommended default and named custom templates in PostgreSQL and snapshots the active template into each investigation run. `RuleCompilerService` sends plain-language conditions to the LLM and returns either a validated typed JSON predicate (AST / JSONLogic) or inline clarifying questions before saving. |
| **InvestigationHarness** | Deterministic execution wrapper around the LLM agent inside the worker. Enforces the officer's enabled tool allowlist, supplies case-scoped document access, executes parallel tool calls requested by the agent, reconciles all identified parties requiring screening against recorded searches, verifies mandatory check coverage, and invokes `ScoringEngine` before persisting the report. |
| **Single tool-calling LLM agent** | LangChain-based tool-calling loop over the `LlmService` (OpenRouter). Starts independent checks in parallel as inputs become available, follows corporate shareholder branches dynamically, and emits structured findings with evidence citations. Does not mutate tool permissions or waive mandatory checks. |
| **ToolRegistry & Source adapters** | Uniform tool catalog exposing metadata (jurisdictions, checks, input/output schemas) and pluggable adapters: **Synthetic dataset adapters** (extending `data/kyb` dated fixtures for tests and synthetic evaluations) and **UK demo adapters** (handling uploaded public UK filings plus live or cached UK registry, website, and screening sources). |
| **ScoringEngine** | Pure, deterministic TypeScript evaluator that runs compiled JSON predicates against recorded findings with zero LLM calls. Computes per-rule outcomes (`matched`, `not_matched`, `missing_evidence`), total score, tier thresholds, and `Insufficient evidence` status. Reused directly for offline weight/threshold comparisons. |
| **ObservabilityModule** | OpenTelemetry + Langfuse integration (`LangfuseTelemetry`) with a `TracePolicy` guard, shared by API and worker. Emits full traces for evaluation experiments and synthetic runs; restricts runs containing a real UK demo filing to metadata-only spans (timings, status, token/error counts) without document contents, prompts, or report text. |

### Infrastructure and data stores

- **PostgreSQL (Drizzle ORM):** Source of truth for Better Auth users/roles, cases, case revisions, document metadata and extracted text, scoring templates, tool configurations, investigation runs, outbox jobs, check outcomes, reports, officer comments, and officer decisions.
- **RabbitMQ:** Durable job queue and dead-letter queue (DLQ) decoupling HTTP run submission from background worker execution.
- **S3-compatible object storage:** Durable binary storage for uploaded supporting documents and company filings behind the `DocumentStore` interface (self-hosted provider choice is evaluated under Dependencies and Alternatives).

### Evaluations (`apps/api/src/evals`)

Standalone CLI module reusing `InvestigationsModule`, `ScoringEngine`, and `ObservabilityModule` without loading evaluation runners into the HTTP server runtime:

- Runs model and agent experiments via Langfuse against isolated evaluation datasets (synthetic cases and separate real UK companies strictly excluded from demo cases).
- Measures retrieval reliability across paired case revisions (missing material vs. material present).
- Runs zero-LLM deterministic checks on `ScoringEngine` to verify weight, missing-evidence point, and threshold changes against fixed reference findings.

### Key component design decisions

- Controllers delegate all mutations and queries to domain services; controllers never access PostgreSQL, S3, or external sources directly.
- Tool authorization, case-scoped document isolation, screening reconciliation, and final risk scoring execute in deterministic application code (`InvestigationHarness` and `ScoringEngine`), never solely inside model prompts.
- Evaluation datasets and demo cases remain strictly separated to prevent data leakage between demonstration runs and benchmark measurements.

## Interfaces

### Shared contracts (`packages/contracts`)

All cross-boundary schemas live in the shared workspace package `@kyc/contracts` using Zod for runtime validation and inferred TypeScript types across `apps/api`, `apps/worker`, and `apps/web`:

- HTTP request and response DTOs
- RabbitMQ job message envelopes
- Compiled rule JSON predicate DSL (`JsonPredicate`)
- Structured investigation findings (`RecordedFindings`), check outcomes, and report payloads
- Tool metadata and unified tool result contracts

`apps/api` also exposes OpenAPI documentation at `/docs` via NestJS Swagger.

### HTTP API (`apps/api`)

All protected endpoints authenticate via Better Auth JWT and enforce role-based access control (`compliance_officer`, `company_representative`).

| Area | Endpoint | Access | Behavior |
| --- | --- | --- | --- |
| **Auth** | `/api/auth/*` | Public / Authenticated | Better Auth session, JWT issuance, and role resolution. |
| **Cases & intake** | `GET /cases`, `POST /cases`, `GET /cases/:caseId` | Officer (intake also allows representative) | Lists cases, creates a new onboarding case (jurisdiction-specific fields, e.g., UK), and retrieves case metadata, case revisions, latest report, and officer decision. |
| **Officer decision** | `POST /cases/:caseId/decision` | `compliance_officer` | Records `resolve` (approve onboarding) or `escalate` (refer for EDD) linked to a specific `runId` / report version, stored separately from the agent assessment. |
| **Internal comments** | `GET /cases/:caseId/comments`, `POST /cases/:caseId/comments` | `compliance_officer` | Reads and appends internal officer comments (with optional AI remarks visibility). Never exposed to company representatives. |
| **Evidence (S3 presigned)** | `GET /cases/:caseId/materials` | `compliance_officer` | Lists case materials (file name, size, uploader, timestamp, revision). |
| **Evidence upload** | `POST /cases/:caseId/materials/upload-url` | Officer / Representative (own case) | Validates case scope, MIME type, and file size; reserves `materialId` and `s3Key`; returns a short-lived S3 presigned `PUT` URL. |
| **Evidence confirm** | `POST /cases/:caseId/materials/:materialId/confirm` | Officer / Representative (own case) | Verifies object presence and metadata in S3, parses text/fields, stores metadata and extracted text in PostgreSQL, and advances the case revision when adding materials to an existing case. |
| **Evidence download / delete** | `GET /cases/:caseId/materials/:materialId/download-url`, `DELETE /cases/:caseId/materials/:materialId` | `compliance_officer` | Verifies JWT and case scope before issuing a short-lived S3 presigned `GET` URL or removing a material from active display without breaking historical report citations. |
| **Investigation runs** | `POST /cases/:caseId/runs` | `compliance_officer` | Accepts optional `revision`. In one PostgreSQL transaction, snapshots the active scoring template and the case's effective tool allowlist into a new `run` (`status: 'queued'`) and writes an outbox record for RabbitMQ. Returns `202 Accepted` with `{ runId, status }`. |
| **Run status & report** | `GET /cases/:caseId/runs`, `GET /cases/:caseId/runs/:runId` | `compliance_officer` | Polled by `apps/web` (TanStack Query every 2–3 s while `queued` or `running`). Returns run status, per-check progress, rule contributions, thresholds, risk level or `Insufficient evidence`, cited evidence, and open checks. |
| **Scoring templates** | `GET /templates`, `POST /templates`, `PUT /templates/:templateId`, `POST /templates/:templateId/copy` | `compliance_officer` | Manages the recommended default and named custom templates. Validates all compiled rule predicates against the DSL schema and enforces `mediumThreshold < highThreshold`. |
| **Rule compiler** | `POST /templates/rules/compile` | `compliance_officer` | Stateless endpoint accepting `{ conditionText, clarifications?: [{ questionId, question, answer }] }`. Returns either `{ status: 'needs_clarification', questions }` or `{ status: 'compiled', normalizedCondition, predicate, requiredEvidence }`. |
| **Flow settings (Global Template)** | `GET /flow-settings`, `PATCH /flow-settings` | `compliance_officer` | Configures the active scoring template and the Global Template default tool allowlist (all UK demo tools enabled by default). |
| **Tools (Catalog & per-case)** | `GET /tools`, `GET /cases/:caseId/tools`, `PATCH /cases/:caseId/tools` | `compliance_officer` | `GET /tools` returns tool metadata (supported jurisdictions, checks, input/output schemas, Global Template default). Case-level endpoints view and override enabled tools for a specific company; cases inherit the Global Template until overridden. |

### Queue interface (RabbitMQ)

- **Queues:** `investigations.run` (durable primary queue) and `investigations.run.dlq` (dead-letter queue via DLX).
- **Job payload (Zod-validated):**

```json
{
  "messageId": "uuid",
  "schemaVersion": 1,
  "runId": "uuid",
  "caseId": "uuid",
  "revision": 1,
  "enqueuedAt": "2026-12-12T12:00:00Z"
}
```

- **Delivery semantics:** The worker fetches the full run, case snapshot, template snapshot, and tool allowlist from PostgreSQL by `runId`, and manually `ack`s the message only after persisting results. Transient system failures (e.g., DB/LLM outage) undergo bounded retries before routing to the DLQ and marking the run `failed`. External verification source outages (e.g., sanctions registry unavailable) are handled with short adapter-level retries and recorded as `unavailable` check outcomes in the report rather than dead-lettering the whole run.

### Internal domain interfaces

- **`InvestigationTool` / `SourceAdapter`:** Uniform tool interface covering `lookup_company_registry`, `find_prior_applications`, `screen_party_sanctions_pep`, `inspect_company_website`, `search_public_records`, `read_case_material`, and `verify_document_integrity`. Every execution returns a typed result with an explicit outcome:
  - `success` (completed lookup with `records[]`; empty array means verified zero hits)
  - `not_found_in_source` (completed lookup confirming required material is absent — eligible for rule missing-evidence points)
  - `unavailable` (source unreachable after short retries — leaves check open, no missing-evidence points)
  - `disabled_by_officer` (blocked by `InvestigationHarness` because the tool is not in the run's allowlist)
  - `error` (unexpected tool/parsing failure — leaves check open, no missing-evidence points)
- **`DocumentStore`:** `createUploadUrl`, `headObject`, `getObjectBuffer`, `createDownloadUrl`, and `deleteObject`. All methods require `caseId` so an uploaded reference cannot read another company's materials.
- **`ScoringEngine`:** Pure synchronous function `evaluateScoring(findings, templateSnapshot, checkCoverage) => ScoringResult` executed with zero LLM calls in both `apps/worker` and `apps/api/src/evals`.

## Data model

PostgreSQL (accessed via Drizzle ORM) is the source of truth for all application state, reports, and audit trails. Binary files live in S3-compatible object storage referenced by `case_materials.s3_key`. Langfuse stores observability traces and evaluation experiments only — linked via `investigation_runs.trace_id`, never used as primary storage.

```mermaid
erDiagram
    users ||--o{ case_materials : uploads
    users ||--o{ case_decisions : decides
    users ||--o{ case_comments : writes

    companies ||--o{ investigations : has
    investigations ||--|{ case_revisions : versions
    investigations ||--o{ case_materials : attaches
    investigations ||--o{ investigation_runs : executes
    investigations ||--o{ case_decisions : records
    investigations ||--o{ case_comments : discusses

    scoring_templates ||--o{ flow_settings : active_template
    investigation_runs ||--o{ run_tool_executions : logs
    investigation_runs ||--|| outbox_jobs : dispatches
    investigation_runs ||--o{ case_decisions : reviewed_by
```

### Core tables

| Table | Key columns and constraints | Purpose |
| --- | --- | --- |
| **Auth tables (Better Auth)** | `users` (`id`, `email`, `name`, `role` [`compliance_officer \| company_representative`]), `sessions`, `accounts` | Authentication, JWT issuance, and RBAC. |
| **`companies`** | `id` PK, `legal_name`, `jurisdiction`, `registration_number`, `created_at`; unique index on `(jurisdiction, registration_number)` | Applicant company identity across onboarding attempts (supports prior-application checks). |
| **`investigations`** | `id` PK, `company_id` FK → `companies`, `status`, `application_data` JSONB, `current_revision` INT, `enabled_tools_override` JSONB nullable, `created_at`, `updated_at` | One onboarding case. Preserves submitted application fields; `enabled_tools_override = NULL` inherits the Global Template. |
| **`case_revisions`** | `id` PK, `investigation_id` FK → `investigations`, `revision` INT, `review_date` DATE, `created_at`; unique `(investigation_id, revision)` | Numbered versions of a case with the `reviewDate` used by date-dependent rules (e.g., registration age). |
| **`case_materials`** | `id` PK, `investigation_id` FK → `investigations`, `file_name`, `mime_type`, `size_bytes`, `s3_key`, `upload_status`, `extracted_text` TEXT, `extracted_fields` JSONB, `added_in_revision` INT, `removed_in_revision` INT nullable, `uploaded_by` FK → `users`, `created_at` | Uploaded documents and retained filings. Uses cumulative revision ranges (`added_in_revision <= R AND (removed_in_revision IS NULL OR removed_in_revision > R)`) so soft-deleting a file on the Evidence tab preserves citations in earlier reports. |
| **`scoring_templates`** | `id` PK, `name` UNIQUE, `description`, `is_system_default` BOOL, `medium_threshold` INT, `high_threshold` INT (`CHECK medium_threshold < high_threshold`), `rules` JSONB, `created_at`, `updated_at` | Recommended default (protected from direct overwrite) and named custom templates. `rules` stores Zod-validated rule definitions (`conditionText`, compiled `predicate` JSON DSL, `weight`, `missingEvidencePoints`, `requiredEvidence`). |
| **`flow_settings`** | `id` PK, `active_template_id` FK → `scoring_templates`, `default_enabled_tools` JSONB, `updated_by` FK → `users`, `updated_at` | Global Template settings applied automatically to new investigations and runs unless overridden per case. |
| **`investigation_runs`** | `id` PK, `investigation_id` FK → `investigations`, `revision` INT, `status` [`queued \| running \| completed \| failed`], `data_class` [`synthetic \| demo_real \| eval_real`], `template_snapshot` JSONB, `enabled_tools_snapshot` JSONB, `recorded_findings` JSONB, `scoring_result` JSONB, `ai_summary` TEXT, `risk_level` [`low \| medium \| high \| insufficient_evidence` nullable], `total_score` INT nullable, `trace_id`, `error_message`, `started_at`, `completed_at`, `created_at` | Immutable snapshot of one investigation execution. Retaining `template_snapshot` and `enabled_tools_snapshot` guarantees historical reports stay reproducible even if templates or tool defaults change later. Retaining `recorded_findings` enables zero-LLM re-scoring. |
| **`run_tool_executions`** | `id` PK, `run_id` FK → `investigation_runs`, `tool_name`, `check_kind`, `source_name`, `outcome` [`success \| not_found_in_source \| unavailable \| disabled_by_officer \| error`], `input_summary` JSONB, `output_summary` JSONB, `evidence_ids` JSONB, `duration_ms` INT, `created_at` | Append-only (`INSERT`-only) log of every tool call and check outcome in a run. Avoids lost-update races during parallel checks and powers live polling progress and screening reconciliation. |
| **`outbox_jobs`** | `id` PK, `run_id` FK → `investigation_runs`, `queue_name`, `payload` JSONB, `status` [`pending \| sent \| failed`], `attempts` INT, `last_error`, `created_at`, `sent_at`; index on `(status, created_at)` | Transactional outbox written atomically with `investigation_runs` so no job is lost if RabbitMQ is temporarily unreachable. |
| **`case_decisions`** | `id` PK, `investigation_id` FK → `investigations`, `run_id` FK → `investigation_runs`, `officer_id` FK → `users`, `outcome` [`resolve \| escalate`], `note` TEXT, `created_at` | Single source of truth for officer onboarding decisions, stored separately from agent risk assessments for full audit history. |
| **`case_comments`** | `id` PK, `investigation_id` FK → `investigations`, `author_id` FK → `users` nullable, `author_type` [`officer \| ai_remark`], `body` TEXT, `created_at` | Internal compliance-officer comments on a case (never exposed to company representatives). |

### Key data model decisions

- **Single source of truth for decisions:** Officer verdicts live solely in `case_decisions` (never duplicated onto `investigation_runs`), linked to the reviewed `run_id`.
- **Historical reproducibility:** `case_materials` uses soft-delete revision ranges and `investigation_runs` embeds `template_snapshot` and `enabled_tools_snapshot`, ensuring past reports and evidence citations remain intact after later edits.
- **Parallel-safe execution logging:** Tool executions use append-only `INSERT` rows in `run_tool_executions` rather than mutating a JSONB array on `investigation_runs`.

## Sequence diagrams

### 1. Application intake and S3 presigned document upload

```mermaid
sequenceDiagram
    actor User as Representative / Officer
    participant Web as Web workspace
    participant API as NestJS API
    participant PG as PostgreSQL
    participant S3 as S3 storage
    participant Parser as DocumentParser

    User->>Web: Submit UK application and select files
    Web->>API: POST /cases (JWT)
    API->>PG: Upsert company, create investigation and revision 1 (or attach to active case)
    PG-->>API: caseId, revision
    API-->>Web: 201 Created (caseId, revision)

    loop For each supporting document
        Web->>API: POST /cases/:caseId/materials/upload-url (file metadata)
        API->>API: Validate JWT, case scope, MIME type, size
        API->>S3: Generate short-lived presigned PUT URL
        API->>PG: Insert case_materials (status: pending, s3_key)
        API-->>Web: materialId, uploadUrl

        Web->>S3: PUT binary file (presigned URL)
        S3-->>Web: 200 OK

        Web->>API: POST /cases/:caseId/materials/:materialId/confirm
        API->>S3: HeadObject + GetObject (verify size and type)
        API->>Parser: Extract text and structured fields
        Parser-->>API: extractedText, extractedFields
        API->>PG: Update case_materials (status: ready, added_in_revision; advance case_revisions if post-intake)
        API-->>Web: 200 OK (material metadata, revision)
    end
```

### 2. End-to-end investigation run and officer decision

```mermaid
sequenceDiagram
    actor Officer as Compliance officer
    participant Web as Web workspace
    participant API as NestJS API
    participant PG as PostgreSQL
    participant Pub as OutboxPublisher
    participant MQ as RabbitMQ
    participant Worker as Worker / Harness
    participant LLM as LLM (OpenRouter)
    participant Tools as ToolRegistry / Sources
    participant Score as ScoringEngine

    Officer->>Web: Start investigation run
    Web->>API: POST /cases/:caseId/runs (JWT, officer role)
    API->>PG: Tx: snapshot template & case tools -> INSERT investigation_runs (queued) + outbox_jobs (pending)
    PG-->>API: runId
    API-->>Web: 202 Accepted (runId, status: queued)

    Pub->>PG: Poll outbox_jobs (status: pending)
    Pub->>MQ: Publish { runId, caseId, revision } (publisher confirm)
    MQ-->>Pub: Confirmed
    Pub->>PG: Update outbox_jobs (status: sent)

    MQ->>Worker: Deliver message (consume, noAck: false)
    Worker->>PG: Load run, case revision, materials, template_snapshot, enabled_tools_snapshot
    Worker->>PG: Update investigation_runs (status: running)
    Worker->>Worker: Filter ToolRegistry to enabled_tools_snapshot only

    loop ReAct tool-calling loop (bounded steps)
        Worker->>LLM: Invoke with case context + allowed tool schemas
        LLM-->>Worker: tool_calls[] (or final RecordedFindings + ai_summary)
        alt Model requested tool calls
            Worker->>Tools: Execute allowed tool_calls in parallel (case-scoped)
            Tools-->>Worker: Typed outcomes (success | not_found_in_source | unavailable | error)
            Worker->>PG: INSERT rows into run_tool_executions
        end
    end

    Worker->>Worker: Reconcile screened parties vs identified parties & verify mandatory checks
    Worker->>Score: evaluateScoring(recordedFindings, templateSnapshot, checkCoverage)
    Score-->>Worker: ScoringResult (rule contributions, totalScore, riskLevel or Insufficient evidence)
    Worker->>PG: Update investigation_runs (status: completed, findings, scoring_result, ai_summary)
    Worker->>MQ: channel.ack(msg)

    loop Every 2-3s while queued or running
        Web->>API: GET /cases/:caseId/runs/:runId
        API->>PG: Read run + run_tool_executions
        API-->>Web: Status, check progress, or completed report
    end

    Officer->>Web: Review AI Summary, Evidence, and click Resolve / Escalate
    Web->>API: POST /cases/:caseId/decision (runId, outcome, note)
    API->>PG: INSERT case_decisions (officer_id, run_id, outcome)
    API-->>Web: 201 Created
```

### 3. Inline rule clarification and template save

```mermaid
sequenceDiagram
    actor Officer as Compliance officer
    participant Web as Case Templates UI
    participant API as NestJS API
    participant Compiler as RuleCompilerService
    participant LLM as LLM (OpenRouter)
    participant PG as PostgreSQL

    Officer->>Web: Enter plain-language rule ("short registration history")
    Web->>API: POST /templates/rules/compile ({ conditionText })
    API->>Compiler: Compile against RecordedFindings schema
    Compiler->>LLM: Analyze ambiguity + available finding fields
    LLM-->>Compiler: Ambiguous term ("short")
    Compiler-->>API: { status: "needs_clarification", questions }
    API-->>Web: 200 OK (render inline question on rule card)

    Officer->>Web: Answer ("less than 12 months on the review date")
    Web->>API: POST /templates/rules/compile ({ conditionText, clarifications })
    API->>Compiler: Compile with clarification
    Compiler->>LLM: Generate JsonPredicate + requiredEvidence
    LLM-->>Compiler: Candidate predicate
    Compiler->>Compiler: Validate predicate against Zod DSL & RecordedFindings schema
    Compiler-->>API: { status: "compiled", normalizedCondition, predicate, requiredEvidence }
    API-->>Web: 200 OK (compiled badge on rule card)

    Officer->>Web: Set weight, missing-evidence points, thresholds -> Save template
    Web->>API: POST /templates (or PUT /templates/:id)
    API->>API: Validate all predicates + mediumThreshold < highThreshold
    API->>PG: Persist scoring_templates
    API-->>Web: 200 OK
```

## Security considerations

### Threat model and mitigations

| Threat | Mitigation in design |
| --- | --- |
| **Indirect prompt injection** (malicious instructions inside uploaded PDFs, company websites, or external source responses trying to enable tools, waive checks, or approve onboarding) | Enforced in deterministic code, never solely in prompts. `InvestigationHarness` registers only tools in `enabled_tools_snapshot`; the agent has no approval or mutation tools; screening reconciliation and `ScoringEngine` run in TypeScript outside the model loop; only `compliance_officer` can submit `POST /cases/:caseId/decision`. |
| **SSRF via `inspect_company_website`** (applicant supplies an internal IP/host such as `127.0.0.1`, RabbitMQ, PostgreSQL, S3, or cloud metadata `169.254.169.254`) | Allow only `http`/`https` schemes; resolve DNS and reject loopback, RFC1918 private ranges, link-local (`169.254.0.0/16`), and private IPv6 addresses on every hop including HTTP redirects; enforce strict request timeouts (e.g., 10 s) and response size caps (e.g., 2 MB). |
| **Cross-case access / IDOR** (uploaded reference or API caller attempting to access another company's materials or internal comments) | `read_case_material` and `DocumentStore` bind `caseId` from the trusted run/session context (never from LLM tool arguments) and scope every SQL query by `(id, investigation_id)`. Better Auth RBAC restricts `company_representative` to their own cases and blocks access to `/comments`, `/templates`, `/tools`, and `/decision`. |
| **S3 presigned URL abuse & stored XSS** (oversized uploads, spoofed MIME types, or rendering uploaded HTML/SVG in browser) | Short TTL (2–5 min) on presigned PUT/GET URLs; strict MIME allowlist (`application/pdf`, `image/png`, `image/jpeg`, `text/plain`) and size limit (e.g., 20 MB); verify actual object size and magic bytes on `/confirm` and delete invalid objects; force `Content-Disposition: attachment` on presigned downloads; restrict bucket CORS to the `apps/web` origin. |
| **Arbitrary code execution in rule evaluation** | `RuleCompilerService` compiles plain-language conditions strictly into a Zod-validated JSON predicate DSL. `ScoringEngine` interprets predicates without `eval`, `new Function`, or dynamic code loading. |
| **Secret exposure and trace leakage** | Provider and storage credentials (`OPENROUTER_API_KEY`, S3 keys, Better Auth secret, DB URL) live strictly on the server, never in `apps/web`. `TracePolicy` suppresses document contents, prompts, and report text from Langfuse spans on runs with real UK demo filings; demo cases and evaluation datasets remain strictly isolated. |

### Pre-production data privacy path

For the initial UK demo, the model may receive full contents of a public UK company filing via OpenRouter while traces and evaluation datasets exclude demo filing contents. Before production with non-public customer PII, select one of two server-side privacy architectures behind `LlmService`:

1. **Enterprise Zero Data Retention (ZDR) cloud model + Pseudonymization layer:** Route `LlmService` to a regional ZDR endpoint (e.g., EU Bedrock/Vertex/Azure) and replace real entity names/identifiers with consistent tokens (`PERSON_1`, `COMPANY_2`) in `InvestigationHarness`, de-masking only when invoking external verification sources and rendering reports to authorized officers.
2. **Self-hosted LLM (`vLLM`) + self-hosted Langfuse inside private VPC:** Swap `LlmService` to an internal OpenAI-compatible vLLM endpoint so documents never leave the network perimeter, and re-run the full `Evaluations` suite to verify tool-calling and structured-output accuracy.

## Dependencies

### Infrastructure and external services

| Dependency | Role | Notes |
| --- | --- | --- |
| **PostgreSQL** (`pg_trgm` enabled) | Primary relational store and local fuzzy search index for sanctions/PEP screening | Managed via Drizzle migrations; Docker Compose for local development. |
| **RabbitMQ** (with Management UI) | Durable job queue (`investigations.run`) and DLQ (`investigations.run.dlq`) | Decouples HTTP run submission from `apps/worker`; Docker Compose for local development. |
| **AWS S3** | Binary object storage for uploaded supporting documents and public UK filings | Accessed via standard AWS S3 SDK with short-lived presigned PUT/GET URLs, private bucket (Block Public Access), SSE-KMS encryption, IAM least privilege, CloudTrail audit logging, and lifecycle retention. |
| **OpenRouter** | Initial LLM gateway for the ReAct investigation agent, `RuleCompilerService`, and vision-OCR fallback on scanned PDFs | Encapsulated behind `LlmService` so `vLLM` or regional ZDR cloud providers can replace it later. |
| **Langfuse** | Observability tracing (`ObservabilityModule`) and evaluation experiment tracking (`Evaluations` CLI) | Subject to `TracePolicy` for runs containing real UK demo filings. |
| **Companies House API** | Live UK company registry source (company profile, officers, PSCs/shareholders, filing history) | Authenticated via server-side API key behind the UK registry `SourceAdapter`. |
| **UK FCDO Sanctions List & OpenSanctions Bulk Data** | Free screening datasets for UK demo sanctions and PEP checks | UK FCDO CSV (`Open Government Licence v3.0`) and OpenSanctions bulk extracts (`CC BY-NC 4.0`, non-commercial demo use only) synced into PostgreSQL and queried locally via `pg_trgm`. Commercial deployment requires switching the adapter to a licensed screening provider. |

### New application libraries

Existing workspace dependencies (NestJS 12, Fastify, Swagger, `@langchain/core`, `@langchain/openrouter`, `@langfuse/*`, Zod 4, React 19, TanStack Query, React Router, Tailwind CSS 4, shadcn/ui, Vitest) remain in place. New additions:

| Area | Package(s) | Purpose |
| --- | --- | --- |
| **Shared contracts** | `@kyc/contracts` (`packages/contracts`) | Workspace package exporting Zod schemas and inferred TypeScript types across `apps/api`, `apps/worker`, and `apps/web`. |
| **Database & migrations** | `drizzle-orm`, `drizzle-kit`, `pg` | Type-safe PostgreSQL queries, schema definitions, and versioned SQL migrations. |
| **Authentication & RBAC** | `better-auth` | JWT issuance, session handling, and `compliance_officer` / `company_representative` roles backed by PostgreSQL via Drizzle adapter. |
| **RabbitMQ client** | `amqplib`, `amqp-connection-manager` | Publisher confirms, consumer `ack`/`nack`, reconnect handling, and DLX/DLQ setup. |
| **Object storage** | `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner` | Case-scoped presigned PUT/GET URL generation, `HeadObject` verification, and worker/parser reads. |
| **PDF parsing & OCR fallback** | `unpdf` | ESM-native page-by-page text extraction (`string[]`) for digital PDFs and page-to-image rendering when a scanned page (`< 50` chars) falls back to vision-LLM OCR. |

### Document reading strategy

`read_case_material(materialId, { pageStart?, pageEnd?, searchQuery? })` gives the agent a table of contents in initial context and returns page-numbered text on demand (full text for short filings up to ~15–20 pages; deterministic keyword search and page-range pagination for longer documents). Vector embeddings (`pgvector` / RAG) are intentionally omitted in this iteration and deferred until large multi-hundred-page document corpora, large internal policy libraries, or adverse-media clustering establish a measured need.

## Migrations

This feature starts from a greenfield database with no production user data to preserve:

- **Schema initialization:** Create all Better Auth, case, template, run, outbox, comment, decision, and local screening index tables in a single initial Drizzle SQL migration (`0001_initial`, enabling `pg_trgm`).
- **Idempotent seed / bootstrap:** Provide a repeatable seed script that inserts the recommended default scoring template (`is_system_default = true`, UK demo policy), initializes `flow_settings` with all UK demo tools enabled, seeds local dev Better Auth accounts (`compliance_officer`, `company_representative`), and loads the UK FCDO / OpenSanctions bulk screening dataset.
- **Direct prototype cutover:** Replace `DemoDataProviders` in `apps/web` with HTTP API providers backed by `apps/api`, and replace the single legacy `POST /cases/:caseId/investigations` endpoint with the new `/cases` and `/cases/:caseId/runs` routes without maintaining dual API versions. Keep and extend the existing `data/kyb` generator and `apps/api/src/evals` suite.

## Alternatives

| Decision area | Chosen approach | Rejected alternative(s) | Why rejected |
| --- | --- | --- | --- |
| **Background execution** | RabbitMQ + PostgreSQL transactional outbox + dedicated `apps/worker` | In-process execution inside `apps/api` | Long-running multi-tool LLM runs block or couple HTTP process lifecycles and lose durability across restarts; RabbitMQ + outbox isolates execution and supports DLQ recovery. |
| **Agent architecture** | Single ReAct tool-calling agent wrapped in deterministic `InvestigationHarness` | Multi-agent orchestration / LangGraph stateful supervisor | `spec.md` explicitly puts agent orchestration out of scope; a single tool-calling loop supports parallel tool calls and dynamic shareholder follow-up with far lower complexity and latency. |
| **Risk scoring** | Deterministic `ScoringEngine` evaluating Zod-validated JSON predicates over `RecordedFindings` | LLM-computed risk scores | Fails reproducibility and zero-LLM weight/threshold re-evaluation requirements; LLM math and threshold boundary handling are non-deterministic. |
| **Document retrieval** | Page-numbered `read_case_material` with deterministic keyword search and page pagination | Vector embeddings (`pgvector` / RAG) from day one | Standard UK filings (5–20 pages) fit comfortably in model context; vector chunking risks missing exact share figures, footnotes, or shareholder table rows. Deferred until multi-hundred-page corpora or large policy libraries require it. |
| **Cross-package contracts** | Shared workspace package `@kyc/contracts` with Zod schemas | OpenAPI-only code generation or duplicated manual types | OpenAPI covers HTTP only, whereas `apps/api`, `apps/worker`, and `apps/web` also share RabbitMQ payloads, `JsonPredicate` DSL, and `RecordedFindings` needing runtime validation. |
| **Object storage** | AWS S3 with short-lived presigned PUT/GET URLs | Local filesystem or self-hosted MinIO | Local disk does not scale across API and worker processes; AWS S3 provides SSE-KMS, IAM least privilege, CloudTrail auditing, and standard SDK compatibility without MinIO licensing/maintenance uncertainty. |
| **Sanctions & PEP source** | Local PostgreSQL (`pg_trgm`) index populated from UK FCDO + OpenSanctions non-commercial bulk data | Paid commercial API (OpenSanctions commercial / ComplyAdvantage) | Paid APIs are unnecessary for the non-commercial demo; isolating screening behind `SourceAdapter` allows swapping to a commercial provider later without changing the agent or scoring logic. |
| **Rule clarification UX** | Inline clarification on the Case Templates page via stateless `POST /templates/rules/compile` | Full conversational Agent Chat in v1 | Agent Chat is deferred to a later iteration; inline clarification satisfies `spec.md` ambiguity resolution with minimal UI and backend state. |

## Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| **Miscompiled officer rules in `RuleCompilerService`** (e.g., LLM compiles `<= 12` instead of `< 12` or maps to the wrong `RecordedFindings` field) | Silent scoring errors or broken boundary behavior across all future runs using the template | Enforce strict Zod validation against allowed `RecordedFindings` fields and operators; display a human-in-the-loop compiled formula preview and boundary check on the rule card requiring explicit officer confirmation before save; isolate per-rule evaluation errors in `ScoringEngine`; test boundary cases (`11` vs `12` months, threshold shifts) in automated tests. |
| **ReAct agent unreliability** (tool loops, hallucinated `sourceIds`, skipped screening parties, or missed evidence) | Incomplete investigations, false low-risk outcomes, or excessive token spend | Enforce hard `MAX_STEPS` and run timeout caps; validate all cited `sourceIds` against `case_materials` and `run_tool_executions` in `InvestigationHarness`; run deterministic screening reconciliation before scoring; measure retrieval reliability on paired revisions in `Evaluations`. |
| **External source flakiness** (Companies House rate limits, anti-bot blocking on company websites, stale local sanctions snapshot) | Open checks or degraded UK demo reliability | Apply short adapter-level retries and timeouts; record source failures as explicit `unavailable` outcomes (leaving the check open rather than dead-lettering the run); record sanctions dataset refresh timestamps; rely on `Synthetic dataset adapters` for deterministic CI and model evaluations. |
| **OpenSanctions Bulk non-commercial license (`CC BY-NC 4.0`)** | Blocks commercial deployment if left unchanged | Keep screening behind `SourceAdapter`; before any commercial launch, switch to a licensed screening provider or official government lists (UK FCDO / OFAC / EU). |
| **RabbitMQ message redelivery after worker crash** | Duplicate paid LLM/API calls or duplicate `run_tool_executions` rows | Check persisted `investigation_runs.status` on message receipt (immediately `ack` if already `completed`); reconcile or reset partial state idempotently on retry; cap retries before routing to `investigations.run.dlq`. |
| **Unresolved UK demo policy thresholds** (open questions in `spec.md`: exact definitions of long registration history, material discrepancy, and borderline reference combinations) | Ambiguous expected scores when building UK demo evaluation cases | Store the default UK demo policy as a configurable seed definition separate from `ScoringEngine` code so thresholds and weights can be finalized and verified via zero-LLM scoring tests. |
