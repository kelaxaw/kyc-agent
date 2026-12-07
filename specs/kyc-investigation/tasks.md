# KYC Investigation tasks

Draft for review, November 30, 2026. See the [delivery sequence](plan.md) and [requirements and acceptance criteria](spec.md).

## Upcoming work

### KYC-01 Define the first generated scenario

- **Inputs.** The demo scenario, REQ-004, AC-005, and AC-013 in the [specification](spec.md), and C-04 through C-06 and C-10 in the [open decisions](clarifications.md).
- **Scope.** A corporate shareholder whose individual owner becomes known in a later revision.
- **Deliverable.** Specify the declared owner, direct stakes, missing shareholder evidence and later extract. Record the expected ownership findings and screening subjects at each revision. Define prior-application and sanctions responses and the evidence each response supplies.
- **Verification.** Walk through the case manually from the inputs to the summary. Identify which response supports each finding and what the officer sees.

### KYC-02 Scaffold the applications and verification commands

- **Inputs.** The [technology stack](../../docs/architecture/technical-stack.md) and the API, worker, and workspace boundaries in the [design](design.md).
- **Scope.** Root monorepo configuration and minimal React and NestJS applications.
- **Deliverable.** Run the React workspace locally and expose a readiness endpoint in NestJS. Provide root build and type-check commands. Import `expect` from `vitest`. Check contracts and integrations are covered by subsequent tasks.
- **Verification.** Run the build, type checks, and Vitest, open the workspace, and verify the readiness endpoint. Record the exact commands in the scaffold.

### KYC-11 Implement the synthetic case generator

- **Inputs.** [Business scenarios](spec.md#demo-scenario) and the [LLM input contract](design.md#llm-input-json-contract). KYC-01 defines the first scenario and its source responses. See the [generator implementation plan](plan.md#synthetic-generator-implementation-plan).
- **Scope.** A local command accepts a scenario and seed. It builds linked company and person identities, applications, extracted document evidence, registry records, sanctions entries and publications from scenario facts and seeded background data. The scenario determines discrepancies, gaps, new revisions, and integrity signals.
- **Deliverable.** Emit input snapshots, searchable source records and expected results separately outside Git. Evidence has stable IDs. OCR identity fields use `ocr.fields[]` with `title` and `value`. The evaluator retains expected results and scenario labels.
- **Verification.** Confirm identical inputs generate identical JSON. Validate snapshot structure and evidence references within each revision, and verify that the generated evidence supports expected findings. For a follow-up case, confirm the new evidence first appears in the later revision.

KYC-01 and KYC-02 can proceed independently. KYC-11 depends on KYC-01 and can proceed alongside the scaffold. KYC-03 uses generated data from KYC-11. KYC-04 uses that data through KYC-03.

## Later iterations

The [frontend delivery plan](frontend-implementation-plan.md) breaks the officer workspace into page and feature handoffs, starting with the applications queue.

| Task | Dependencies | Verifiable outcome |
| --- | --- | --- |
| **KYC-03 Validate generated inputs and integrate test sources** | KYC-02, KYC-11 | Validate snapshots and model input fields. Deterministic prior-application and sanctions adapters distinguish a match, a zero-hit response, and an error. |
| **KYC-04 Implement the investigation workflow** | KYC-03 | A single call runs mandatory checks and returns an evidence-backed report. Verify unresolved same-name matches and visible source failures. |
| **KYC-05 Persist the run and job atomically** | KYC-02 | A manual request creates the run and outbox record in one transaction. A rollback leaves neither record. |
| **KYC-06 Deliver jobs through RabbitMQ and persist results** | KYC-04, KYC-05 | The worker receives the run and saves progress and the report. Redelivery leaves one report for the run. Broker outages preserve the job for retry. |
| **KYC-07 Open evidence from the report** | KYC-02, KYC-03 | The API authorizes access to the case and revision and returns retained fields or text by material ID. |
| **KYC-08 Display the investigation and record decisions** | KYC-06, KYC-07 | The officer sees progress, the report, and retained evidence and records a decision against the selected report version. |
| **KYC-09 Add demonstration cases** | KYC-08, KYC-11 | Four generated business cases appear in the workspace. The consistent case completes without a model call. Verify the director change, new beneficial ownership evidence, and manual escalation of an integrity alert. |
| **KYC-10 Integrate OpenRouter summaries and run offline evaluations** | KYC-04, KYC-11, model selection | Compare summaries with expected facts, evidence links, and proposed actions on repeatable cases. Retain mandatory check results separately. |

Before starting each task, record the inputs, scope, acceptance criteria, and verification command that applies to the current codebase.
