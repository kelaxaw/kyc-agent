# Open decisions for KYC Investigation

Draft for review, November 27, 2026. Decisions are recorded with their topics. See the [specification](spec.md) for the officer workflow and the [technical design](design.md) for component boundaries.

## Decision sequence

Walk through the first case, define sources and procedures, and agree on the data-processing boundary. Then specify retention, the review interface, and quality metrics. When a decision requires an experiment, give the experiment a bounded scope and an observable outcome.

## C-01 Initial scenario

The initial release shows the investigation workflow across generated profiles with different outcomes.

On November 30, business onboarding became the MVP focus. The generator covers consistent evidence, an explained director change, a missing ownership link resolved in a later revision, and an extract integrity alert. [Demo scenario](spec.md#demo-scenario)

## C-02 Trigger and end-to-end case

The participant selects a case in the compliance workspace and starts an investigation manually. Automatic triggers can be added with a later integration.

The corporate ownership case is the first end-to-end scenario. Its initial evidence identifies a corporate shareholder. A later extract identifies its sole individual owner and establishes her indirect stake. The director-change scenario remains part of the four-case demo. Generate prior-application and sanctions responses and produce the expected summary separately.

## C-03 Input contract

Company snapshots contain legal identifiers, independently attributed sources, check results, and material IDs. Validate the server contract on the first end-to-end run. [Data contracts](design.md#data-contracts)

The demo uses synthetic JSON with extracted fields and text. The model receives identity fields in NeuroVision's `ocr.fields[]` shape. A future provider adapter maps the live response to that contract. [Model input contract](design.md#llm-input-json-contract)

The [version 2 individual KYC contract](../../data/kyc/README.md) defines the separate individual review format. Recognized identity fields follow NeuroVision OCR terminology and structure. Application fields reuse NeuroVision AML names when they have the same meaning. The application tracks evidence provenance and arrival time.

Provider access, access to originals, and result updates remain open for a live integration. Collect examples of success, failure, incomplete input, and unsupported documents. Define citizenship, residence, and issuing country separately where needed. Validate status and error mappings against representative provider responses.

## C-04 Sources and record attribution

Select the internal systems, registries, AML sources, and eligible publication sources. Define access rights, API contracts, licenses, and query costs.

For each source, determine allowed query fields, available identifiers, response types, limits, effective dates, and retention rules. Specify evidence sufficient to confirm or exclude a match. A name-only result remains a possible match until resolved with additional evidence.

## C-05 Policy and mandatory checks

Every demo run searches prior applications by company jurisdiction and registration number. It also screens the company and identified related parties for sanctions. The demo policy verifies registration, authority, ownership, and first-transaction details and records available integrity findings.

The proposed procedure also checks for a usable initial verification result and compares key application and extracted values using field-specific rules. Normalize dates and identifiers safely, show possible name variants for review, retain original values, and mark missing values explicitly.

The demo lets the officer compare retained fields and text. A workflow with original documents can support manual comparison of an image with the provider response. Agree on the field list, normalization rules, and versioned policy wording.

Start with a proposed Markdown policy that has clause IDs and an effective date. Use the director-change scenario to decide which clauses run in code and which require document interpretation. Decide on retrieval after measuring the corpus size and testing clause selection.

## C-06 Agent authority and stop conditions

Define approved tools, agent actions, completion criteria, and time, request, and cost limits.

The proposed agent gathers evidence and drafts a report. Final approval belongs to an authorized officer. Outbound actions such as sending a document request need a separately defined workflow.

Define the officer-visible outcomes for completed evidence gathering, an unresolved match, a run that reached a limit, and a technical failure.

For example, a name hit without a date of birth yields a possible match. Another approved source may return identifiers that distinguish the applicant from the record subject. If evidence remains insufficient, explain the gap and cite the results collected. Store match status and the officer decision separately.

A specific unresolved case question, such as distinguishing people with the same name, may justify searching publications or public profiles. A sanctions search with zero hits completes without triggering that follow-up by itself. The demo can use prepared synthetic responses. Eligible sources and selection criteria remain open.

## C-07 Documents and evidence retention

The demo workspace opens retained JSON fields and text. Upload, storage, and review of originals are planned for a later stage.

For live documents, decide whether to store copies or access originals through the provider. Define material types, retention periods, deletion procedures, and which evidence from each source may be retained and shown to the officer.

## C-08 Processing boundary and access

Identify the operating entity, licenses, supported markets, applicable requirements, staff roles, and permitted recipients.

For every component, define the permitted fields, processing and storage locations, employee access, and retention period. Include providers, hosted or self-hosted models, databases, web search, future embedding models, Langfuse, and evaluation systems.

Assess the complete data flow, including any component outside a self-hosted model and any use of placeholders such as `[PERSON_1]`. The legal assessment depends on the selected operating context.

OpenRouter is the first evaluation option. Model selection remains open. A self-hosted vLLM server is a later option. Initial evaluation uses synthetic cases. Approval to process live data in the hosted environment is pending.

## C-09 Officer review and new evidence

Define the actions **Pass**, **Request documents**, and **Stop**, comment requirements, manual review steps, and rerun rules.

Determine which documents officers may open, when viewing is mandatory, how review completion is recorded, who may revisit a decision, and what happens after new evidence arrives.

The document request workflow covers drafting, officer confirmation, and delivery to the customer as distinct actions.

## C-10 Quality and MVP boundaries

Quality thresholds and measures of operator benefit remain open. [Acceptance criteria](spec.md#acceptance-criteria)

Proposed cases cover same-name records, conflicting evidence, missing identifiers, source unavailability, insufficient evidence, an exhausted limit, and an ordinary case with consistent evidence.

Measure factual accuracy, procedure coverage, evidence references, and officer review time independently. Define acceptance thresholds independently of the tracing tool or any aggregate model score.

KYC-11 implements a synthetic case generator. The scenario definitions supply facts for reproducible inputs and independently evaluated expected findings. [Generator task](tasks.md#kyc-11-implement-the-synthetic-case-generator)

## Decision record

The November 27 decisions on manual triggering, prior-application search, and sanctions screening appear in C-01, C-02, and C-05. The November 30 decision to use synthetic JSON in the demo appears in C-03 and C-07.

## Design readiness

Resolve C-01 through C-09 to the extent needed for the MVP and establish acceptance examples from C-10. Select implementation details in the technical design where they leave behavior and constraints intact. An individual check needs example inputs and expected outcomes for at least one selected case.
