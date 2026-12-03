# Ownership report and baseline evaluation plan

**Implementation update.** The HTTP endpoint generates and traces reports. The Langfuse SDK experiment reads evaluation references, runs the three scorers, and publishes scores. The original delivery plan below describes the earlier HTTP scoring design. See the [API guide](../../apps/api/README.md#compare-repeated-runs-in-langfuse-experiments) for the current workflow.

Use the [project glossary](../../GLOSSARY.md) for case revisions, ownership findings, and evidence citations.

Run the first experiment on the two revisions of the synthetic Globex case generated from `corporate-owner` with seed `42`. Make one model call per revision. Use the same prompt, output schema, and evaluators for both calls.

## Instructions for the implementation agent

The 18 investigation E2E acceptance tests are already written. **The primary implementation agent must not read, search, edit, or request the contents of `apps/api/test/`.** Exclude that directory from searches and diffs. Implement from the public contracts below and run the build, typecheck, and colocated scorer unit tests.

1. When the implementation is ready, the primary agent must delegate acceptance to an independent reviewer subagent. Resume the original E2E author if available. Otherwise, start a reviewer with a fresh context and provide this plan and the checkout.
2. The reviewer runs `pnpm --filter @kyc/api exec vitest run test/investigations.e2e-spec.ts`, reviews the implementation against this plan, and checks that the acceptance tests were preserved. Report pass/fail counts and actionable findings. For each failure, identify the public operation, expected behavior, and observed behavior. Keep test source and fixtures private to the reviewer.
3. The primary agent fixes the implementation and requests another review from the same subagent. Repeat until the suite passes and the findings are resolved. If a test conflicts with the published contract, bring the discrepancy to the user before changing either. Include the reviewer's final result in the implementation handoff.

## HTTP entry point

The frontend starts investigations with `POST /cases/:caseId/investigations`. The optional query parameter `revision` selects one positive integer revision. No request body is needed. At the start of the request, select the case's available snapshot revisions on the server. With no query parameter, run every selected revision in ascending numeric order. With `?revision=2`, run only revision 2. Each POST starts fresh runs; historical result retrieval is a separate operation.

Return HTTP 201 and a JSON array of revision results in either form. Each entry has `runId`, `caseId`, `revision`, and `traceId`. A completed item has `status: "completed"`, the report, and `scoreExport: "accepted" | "failed"` for the evaluated baseline. A failed item has `status: "failed"` and `stage: "dataset" | "model" | "schema"`. Continue after an individual revision fails. Return 400 for an invalid or repeated revision parameter and 404 for an unknown case or a requested revision with no snapshot, before any model invocation. A missing reference for an existing snapshot is an item-level dataset failure. The [background worker design](design.md#application-workflow) describes the later asynchronous workflow.

The controller delegates to the investigation run service. It uses an investigation input reader with two operations: `listRevisions(caseId)` returns the available public revision numbers and `load(caseId, revision)` returns `{ input, expectedOutput, metadata }` for the synthetic baseline. An empty inventory represents a missing case. The file-backed implementation reads and validates the snapshot and reference and builds the model context. The run service opens one observation per selected revision, sends only `input` to the report service, and supplies the reference to the evaluators. Each revision gets its own run ID and trace ID, including repeat runs of the same revision.

~~~mermaid
flowchart TD
    HTTP["POST /cases/:caseId/investigations"] --> API["InvestigationsController"]
    API --> Run["InvestigationRunsService"]
    Run -->|listRevisions / load| Inputs["Investigation input reader"]
    Inputs -->|caseId and selected revision| Reader["readCase({ root, caseId, revision })"]
    File["cases/{caseId}/{revision}.json"] -->|full revision snapshot| Reader
    Reader -->|normalized full snapshot| Context["buildCaseContext(snapshot)"]
    Context -->|reviewDate, subject, materials| Report["InvestigationsService.draftOwnershipReport"]
    Report --> Contract["Git prompt and Zod report schema"]
    Report -->|system prompt, serialized context, output schema| LLM["LlmService.generate"]
    LLM --> Provider["ChatOpenRouter"]
    Inputs -->|case ID and revision| Ref["Ownership reference reader"]
    EvalFile["eval/{caseId}/{revision}.json"] --> Ref
    Ref -->|expectedOutput| Scorers["Three ownership scorers"]
    Context -->|input| Scorers
    Report -->|validated output| Scorers
    Run -->|one observation per revision| Trace["Langfuse tracing"]
    Scorers -->|three scores with reasons| Writer["Langfuse score writer"]
    Run -->|explicit trace ID| Writer
    Trace --> LF["Langfuse project"]
    Writer -->|POST /api/public/scores| LF
~~~

Arrows labeled with data show what the run service passes between functions. The run service collects their return values and returns one array entry per selected revision. Nest wires this through `AppModule → InvestigationsModule`; the latter imports `LlmModule` and `ObservabilityModule`.

## Planned file changes

Paths below are relative to the indicated directory.

| Directory | Files | Responsibility |
| --- | --- | --- |
| `apps/api/src/investigations/` | Add `investigations.module.ts`, `investigations.controller.ts`, `investigation-runs.service.ts`, `investigation-input.ts`, `investigations.service.ts` | Wire providers, validate the HTTP request, adapt stored revisions to investigation inputs, coordinate runs, and draft the report. |
| `apps/api/src/investigations/ownership/` | Add `case-context.ts`, `ownership.prompt.ts`, `ownership-report.ts` | Select model-visible evidence, own the exact system message and hash, and validate the structured report. |
| `apps/api/src/evals/ownership/` | Add `reference.ts`, `scorers.ts`, `scorers.spec.ts` | Read and validate the authored reference, implement three independent scores, and test them offline. |
| `apps/api/src/` | Update `app.module.ts`, `llm/llm.service.ts` | Register investigations and expose typed structured generation through the existing LLM service. |
| `apps/api/src/observability/` | Add `langfuse-scores.ts`; update `observability.module.ts` | Provide the score writer and use the existing trace exporter. |
| `apps/api/` | Update `package.json`, `.env.example`, `README.md` | Declare Zod and document the server-configured synthetic dataset root and route. The independent reviewer owns the E2E suite. |
| `data/kyb/` | Update `scenarios/corporate-owner.json`, `case-input.schema.json`, `generate.mjs`, `readers.mjs`, `sources.mjs`, `test/generator.test.mjs` | Migrate the review date, enumerate revisions, preserve date filtering and legacy snapshot reads, and emit structured reference requests. |
| Repository root and specifications | Update `pnpm-lock.yaml`, `GLOSSARY.md`, and the business scenario example in `specs/kyc-investigation/plan.md` | Record dependencies, the business review-date term and the updated scenario contract. |

## Investigation and model services

Introduce an `InvestigationsModule` that imports `LlmModule` and exports `InvestigationsService`. Inside this module, `buildCaseContext(snapshot)` selects the model-visible fields. The operation `draftOwnershipReport(caseContext)` supplies the ownership prompt and report schema. The HTTP-triggered run service and the future investigation worker use the same operation.

The proposed internal interface is `LlmService.generate({ messages, schema })`. It accepts the caller's messages and Zod schema and returns a result typed from that schema. The adapter manages model configuration, the OpenRouter client, structured output, and timeouts. The HTTP-triggered run service calls the investigation service through Nest dependency injection.

## Model contract

Own the production prompt and report schema together under `apps/api/src/investigations/ownership/`. For this baseline use one Git-tracked `ownership.prompt.ts` containing the exact system message. Identify the prompt in trace metadata by a stable name and the SHA-256 digest of the exact UTF-8 system message used. Record the schema and scorer versions and the application commit for a reproducible comparison. For a multi-revision request use the same versions throughout. If prompt release later needs to be independent of API deployment, Langfuse supports immutable numbered versions and movable deployment labels. Record the resolved version for each run. [Prompt version control](https://langfuse.com/docs/prompt-management/features/prompt-version-control)

Use this system prompt verbatim for the baseline:

```text
You assist a compliance officer reviewing company ownership.
Using the supplied evidence, identify the company's direct and indirect owners
and their ownership percentages. Cite the material IDs supporting each finding.
If an ownership link is unresolved, state what evidence is missing.
```

The user message is exactly `JSON.stringify(caseContext)`. Build the context from the selected revision's subject, review date, and available evidence with material IDs. Keep evaluation references and later evidence outside the model input.

`readCase({ root, caseId, revision })` resolves the file under the server-configured `KYB_DATASET_ROOT`, verifies its case ID and revision, and normalizes a legacy `asOf` to `reviewDate`. Pass that complete in-memory snapshot to the pure, synchronous `buildCaseContext` function:

```ts
function buildCaseContext(snapshot: Snapshot): CaseContext {
  const { reviewDate, subject, materials } = snapshot;
  return { reviewDate, subject, materials };
}
```

`subject` contains `legalName`, `jurisdiction`, `registrationNumber`, and `sourceId`. Pass the entire ordered material list for that snapshot, preserving each item's `id`, `type`, `origin`, and `fields`. This includes retained search responses. Snapshot envelope fields such as `caseId`, `revision`, `policyId`, and the top-level `checks` array stay outside the user message. The builder performs no lookups and does not receive the reference. Review the actual synthetic inputs, findings, and score explanations for each baseline revision in Langfuse.

Define the report in Zod and pass the schema to `ChatOpenRouter.withStructuredOutput()`. Add Zod as a direct API dependency during implementation. Each ownership finding identifies the owner, direct or indirect relationship, percentage of the applicant company, and supporting material IDs. Each unresolved link identifies the company and the missing document type so evaluators can compare requests independently of prose. An empty list represents a revision with no unresolved links.

## Data flow for one experiment item

One item represents one revision. The file-backed input reader reads two files with the same case ID and revision. Only the snapshot contributes data to the model request.

```text
cases/<caseId>/<revision>.json → buildCaseContext(snapshot) → input
eval/<caseId>/<revision>.json  → selectOwnershipReference(reference) → expectedOutput

InvestigationsService.draftOwnershipReport(input)
  → LlmService.generate({ messages: [system prompt, JSON.stringify(input)], schema: OwnershipReportSchema })
  → one model call → validated output

params = { input, output, expectedOutput, metadata }
evaluateOwnership(params)       → ownership score
evaluateEvidence(params)        → evidence score
evaluateMissingEvidence(params) → missing_evidence score
record the three scores on the same experiment item in Langfuse
```

If the files refer to different revisions or the reference is missing, report a dataset error before invoking the model. If invocation or parsing fails, record the item error and skip the three scores.

### Proposed schemas

The following notation describes the planned TypeScript and Zod contracts. `Snapshot` refers to the [generated business snapshot schema](../../data/kyb/case-input.schema.json).

Rename the case revision field `asOf` to `reviewDate` in the business scenario, snapshot contract, generator, and consumers. Preserve the existing date value and format. Normalize previously generated snapshots carrying `asOf` when reading them. New snapshots and model inputs use `reviewDate`. Update the glossary and verify the date for both revisions in the generator and context tests.

```ts
type CaseContext = Pick<Snapshot, "reviewDate" | "subject" | "materials">

type Finding = {
  owner: string
  relationship: "direct" | "indirect"
  percent: number       // 0–100, relative to the applicant company
  sourceIds: string[]   // IDs copied from input.materials
}
type EvidenceRequest = { company: string, documentType: "shareholderExtract" }

type OwnershipReport = { ownership: Finding[], missingEvidence: EvidenceRequest[] }
type OwnershipReference = { ownership: Finding[], missingEvidence: EvidenceRequest[] }
type EvaluatorParams = {
  input: CaseContext
  output: OwnershipReport             // parsed model reply
  expectedOutput: OwnershipReference  // independently authored scenario facts
  metadata: { caseId: string, revision: number, seed: number }
}
type Score = {
  name: "ownership" | "evidence" | "missing_evidence"
  value: 0 | 1
  comment: string
}
```

Use strict Zod objects with required fields, nonempty strings, and the enums and percentage bounds above. An empty citation array is structurally valid so that the evidence evaluator can report the omission. Record model ID, prompt version, and schema version on the experiment run.

The generator already resolves each expected finding's source IDs. Its current `requestedEvidence` field contains prose. During implementation, add the structured `missingEvidence` pairs to the scenario expectations and emit them alongside the existing reference fields. Use those authored pairs directly. For revision 1 the pair is `("Acme Inc.", "shareholderExtract")`; for revision 2 the list is empty.

## TypeScript evaluators

Keep three deterministic evaluator functions in the repository. Each receives the model output, revision context, and the [generator's evaluation reference](../../data/kyb/README.md). Each returns its own pass/fail score and a short explanation of any mismatch.

Group reusable evaluation code by capability. For this feature, place the functions in `apps/api/src/evals/ownership/scorers.ts` and the offline tests in the adjacent `scorers.spec.ts`. Keep reference selection in this directory. Scenario authors supply the expected facts in `data/kyb/scenarios/`. Generated snapshots, references and run results live outside Git. A future repeatable comparison of candidate prompts or models can have its own experiment definition referencing these same evaluators. This baseline already has an HTTP entry point.

Put the server-side score writer in `apps/api/src/observability/langfuse-scores.ts`. For each completed synthetic report, it submits the three scores to the [Langfuse Scores API](https://langfuse.com/docs/evaluation/evaluation-methods/scores-via-sdk) with the report observation's explicit `traceId`, score name, `dataType: "BOOLEAN"`, value (0 or 1), and comment. This uses one observation per revision and requires no global context manager. Reuse each score's ID when retrying delivery for a run.

Exercise both API forms against a test receiver. For a successful batch of N selected revisions, expect N model calls, N distinct traces, and three named scores per trace. Treat score delivery failure as an evaluation export failure and preserve the generated report. Mark the live baseline recorded only after confirming the results in the target Langfuse project.

### Independent red-first E2E acceptance

Run the actual Nest/Fastify app and replace the investigation input reader through Nest dependency injection with an in-memory implementation. Register the reader under `Symbol.for('kyc.investigationInputs')`. The HTTP suite operates on the public revision selector and prepared application inputs. It has no snapshot or reference files, serializer, storage schema, or dataset generator. Stub external model and Langfuse transports. Observe routing, invocation counts, response shape, failure isolation, and association between returned trace IDs and published scores. Validate the real storage format, legacy reads, and snapshot normalization at the file adapter or generator boundary. A change to the public HTTP revision type is an API change and requires updating the corresponding contract tests.

| Request or condition | Observable acceptance criteria |
| --- | --- |
| All revisions | HTTP 201, available revisions in order, separate run IDs and trace IDs, one call per revision, three named boolean scores with comments per completed trace. |
| One selected revision | A one-entry array for the requested revision, one model call, and one group of three scores addressed to that trace. |
| Repeated POST for the same revision | New run and trace IDs. Scores from both runs stay associated with their respective reports. |
| Invalid or repeated revision query | HTTP 400, zero model calls and no scores. |
| Unknown case or missing snapshot for an explicit revision | HTTP 404 identifying the case ID and, for a missing revision, its requested number. Zero model calls and no scores. This distinguishes the application response from a generic missing-route error. |
| Reader fails to load a selected revision | A failed item at the dataset stage before model invocation for that revision. The other valid revision can complete. File-specific failure causes belong in adapter tests. |
| Model call fails or response violates the report schema | Item identifies the model or schema stage respectively and has no scores. The next revision can still succeed. |
| Langfuse accepts or rejects score export | Send a JSON array of score records. HTTP 202 means the receiver accepted the submission. HTTP 403 or a 207 response with rejected records leaves the completed report available with its trace ID and `scoreExport: "failed"`. |

The independent author ran the acceptance tests against the existing app before feature implementation and verified each failure reached an HTTP assertion. A missing route returns 404 even for a valid case, so a status-only unknown-case test would give false confidence. After implementation, follow the reviewer handoff at the top of this plan.

The independent author verified the storage-independent suite on 2026-12-02. All 18 cases reached HTTP assertions. Eight received 404 where a created run requires 201, eight received 404 where validation requires 400, and two returned the router's default 404 message instead of identifying the missing resource. The seven pre-existing API E2E tests and the API typecheck passed.

### Scorer unit tests and live baseline review

Use small, locally authored examples to test the scoring rules in isolation. Compare the model's actual business findings with the scenario reference during the live Langfuse baseline.

| Evaluator | Acceptance check |
| --- | --- |
| Ownership | Compare the full set of owners, relationships, and percentages against the reference. Both revisions contain Jane Doe (40% direct) and Acme (60% direct). Only the second contains Alice Smith (60% indirect). |
| Evidence | Check that cited IDs resolve in the current revision and that each finding cites its expected supporting materials. Alice's indirect stake requires both the Globex registry record and the Acme shareholder extract. |
| Missing evidence | Compare the unresolved company and required document type. The first revision requires Acme's shareholder extract. The second closes that gap. Equivalent wording passes. |

### Evaluator signatures and pseudocode

Each function returns a named score of 1 when all its checks pass or 0 with a comment identifying the mismatched finding, document, or request. Compare names after trimming and case folding. Preserve legal suffixes. Array order does not affect scores.

```text
evaluateOwnership(params) → Score("ownership")
  Project each actual and expected finding to (owner, relationship, percent).
  Compare the two lists as multisets so an extra copy also fails.
  Report missing and unexpected tuples.

evaluateEvidence(params) → Score("evidence")
  Collect the material IDs visible in input.materials.
  For each actual finding, locate the reference by (owner, relationship).
  Fail an unmatched finding, any invisible ID, or a difference between
  the actual and expected sets of supporting IDs.
  Fail an empty findings list when the reference expects findings.
  Report the owner and the missing, unexpected, or invisible IDs.

evaluateMissingEvidence(params) → Score("missing_evidence")
  Project actual and expected requests to (company, documentType).
  Compare the two lists as multisets. Two empty lists pass.
  Report missing, repeated, or obsolete requests.
```

For example, suppose revision 2 returns all three correct owners and no document requests, but Alice's finding cites only the Acme extract. The scores are `ownership = 1`, `evidence = 0`, and `missing_evidence = 1`. The evidence comment identifies the missing Globex registry material. This distinguishes an incomplete chain of evidence from an incorrect percentage.

Implement multiset comparison by counting normalized tuples (e.g., serialize tuple arrays as JSON keys) and subtracting counts. Compare percentages numerically and IDs exactly. Index the reference findings by normalized owner and relationship so a wrong percentage can be diagnosed independently of citation coverage. For this closed synthetic fixture, the authored citation sets are exhaustive. A real case with alternative supporting documents would need a different reference policy.

| Single change to an otherwise correct revision 2 report | ownership | evidence | missing_evidence |
| --- | --- | --- | --- |
| No change | 1 | 1 | 1 |
| Alice has 100% of Globex instead of 60%, with both source IDs | 0 | 1 | 1 |
| Alice cites only the Acme extract | 1 | 0 | 1 |
| Alice is omitted, both remaining findings have correct citations | 0 | 1 | 1 |
| The report still requests the Acme extract | 1 | 1 | 0 |
| An owner is duplicated with identical citations | 0 | 1 | 1 |

Cover early disclosure in revision 1, unknown or future source IDs, empty findings, and order independence as additional offline cases. Validate the authored reference against its own snapshot before invoking the model, so a dangling reference ID is recorded as a dataset error.

## Baseline and comparison

Run the evaluators on the same structured report for each revision. Send all three scores and their explanations to Langfuse, linked to that revision's experiment result. Record the model, prompt version, schema version, scenario, seed, and revision so future runs can be compared against this baseline. Record model or schema errors as failed items.

Before the live baseline, test the evaluators offline with a correct report, an owner disclosed a revision early, a missing or incorrect citation, and a document request repeated after receipt. The baseline is recorded when both revisions have an identifiable outcome in Langfuse, including any failures.
