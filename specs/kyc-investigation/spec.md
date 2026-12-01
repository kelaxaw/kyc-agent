# KYC Investigation specification

Draft for review, November 30, 2026. This specification covers the initial business onboarding workflow. See [open decisions](clarifications.md) and [product discovery](../../docs/product/discovery.md).

## Objective

Give compliance officers a verifiable case file assembled from application data, KYC results, and approved sources. The case file presents facts, possible matches, discrepancies, completed checks, and outstanding evidence. The officer makes the final decision.

## Participants

- **Demo participant** acts as a compliance officer and investigates a prepared case.
- **Compliance officer** reviews documents and findings and records a decision or a request for more information.
- **Applicant** is a legal entity represented by an authorized person. Directors and beneficial owners are reviewed in relation to the company.
- **KYC provider or component** performs initial document and biometric checks and supplies results and available materials.
- **Internal and external sources** provide information within agreed access limits.
- **Investigation system** runs checks, retains evidence, and prepares the case file.

## Terms

| Term | Definition |
| --- | --- |
| Application | A request to onboard a customer |
| Investigation | The checks and evidence assembled for an officer to review an application |
| Evidence | A retained source response, excerpt, or document that supports a specific fact or finding |
| Possible match | A record whose connection to the customer has yet to be established |
| Policy | The applicable version of the platform's procedures and requirements |
| Report | A versioned investigation summary prepared by the system |
| Decision | An officer action recorded separately from provider statuses and model recommendations |

## Current state

The local generator supplies the corporate shareholder scenario in two revisions. The investigation workflow and the other three business scenarios are pending implementation.

## Demo scenario

The participant opens the compliance workspace, selects a generated synthetic case, and clicks **Run investigation**. They can track progress, open the report, and follow references to the field values and text used as evidence. The participant records a decision in the officer role.

The generator produces a synthetic JSON snapshot from a scenario and seed, including an application, extracted document fields and text, and registry records. It supplies prepared check responses and separate evaluation references. File upload, OCR, original document storage, live NeuroVision calls, and additional external datasets can be added later.

The four cases cover consistent evidence, an explained director change with verification of the representative's authority, an unresolved ownership branch resolved in a later revision, and a document integrity alert. [Generator task](tasks.md#kyc-11-implement-the-synthetic-case-generator)

### Mandatory checks

- Verify registration, authority, ownership, and first-transaction details. When an independent integrity result is available, show the outcome and identify the document concerned.
- Search prior applications by company jurisdiction and registration number. Screen the company and identified related parties for sanctions. Distinguish a successful search with zero hits, a possible match, and a check that could not run. Generate responses for both checks.

C-05 and C-06 cover proposed checks for consistency between application and provider data, manual review, and additional searches.

## Inputs and outputs

A case snapshot contains the application at a specific revision, the company, available materials with provenance, and check results. The model receives approved fields and the applicable policy as JSON. For a disputed value, the officer sees the recorded values and dates and can open the relevant evidence from the same revision.

**NeuroVision compatibility.** JSON for related-party identity documents uses the published `ocr.fields[]` structure with `title`, `value`, and `conf` when supplied. The application, registry records, authority documentation, and transaction evidence have their own material types. A future server adapter will map the selected NeuroVision response to the shared contract used by the model and investigation workflow. [Model input contract](design.md#llm-input-json-contract) · [NeuroVision OCR example](https://neurovision.ru/raspoznavanie-dokumentov/pasporta/mrz/)

The output includes a report and the evidence it references. The proposed report contains the following.

1. Application and customer identifiers.
2. A summary of material facts and gaps.
3. A list of successful, failed, and unperformed checks.
4. Possible matches and relationships, with supporting and conflicting evidence.
5. Discrepancies across applications, source documents, and extracted data.
6. References to evidence and applicable policy clauses.
7. A proposed next action for the officer.

Adding a numerical risk or confidence score requires its own definition and validation.

## Main workflow

1. Receive the application and associate its inputs and materials.
2. Validate the minimum inputs and identify missing information.
3. Select the applicable policy version and mandatory checks.
4. Run checks against approved sources and record outcomes and errors.
5. Investigate matches and discrepancies. Select an approved additional check when warranted.
6. Stop under the defined conditions and produce a report that identifies the stop reason and any unfinished checks.
7. Let the officer open the report and its evidence and record a decision or the need for additional information.

The demo uses a manual trigger. C-06 and C-09 cover stopping and resuming when new information arrives. The [technical design](design.md) covers APIs, status values, and components.

## Scope

The initial workflow covers prepared check results, evidence comparison, queries to test sources, evidence review, and recording the officer's decision.

Out of scope for this release are file upload and OCR, file authenticity verification, liveness and face matching, automated final onboarding decisions, asset operations, ongoing transaction monitoring, and unrestricted internet searches.

## Functional requirements

| ID | Requirement |
| --- | --- |
| REQ-001 | Each investigation belongs to one application and customer. Its data is isolated from other investigations. |
| REQ-002 | Preserve input provenance and distinguish application values, document values, and provider responses. |
| REQ-003 | Store the evidence source, retrieval time, and associated check. Retain the source record ID and effective date when available. |
| REQ-004 | Run mandatory checks defined by the applicable procedure independently of model choices. |
| REQ-005 | Select additional actions from approved tools within configured limits and record each action and result. |
| REQ-006 | Distinguish a possible match from a confirmed association. Show supporting evidence, conflicting evidence, and missing identifiers. |
| REQ-007 | Preserve conflicting source values with their provenance and display them to the officer. |
| REQ-008 | Distinguish errors, source unavailability, and searches that return zero records. |
| REQ-009 | Record the policy version used by each investigation. Findings on compliance with a clause reference that clause and the supporting evidence. |
| REQ-010 | Provide evidence for every material assertion or finding. Label unestablished facts as unknown or requiring review. |
| REQ-011 | Allow an authorized officer to open cited evidence and compare retained text or fields with the application and other sources. |
| REQ-012 | Version reports so that newly received materials preserve the report previously used for an officer decision. |
| REQ-013 | Record the officer decision separately, including author, timestamp, action, report version, policy version, and any comment. |
| REQ-014 | Keep incomplete investigations and their gaps visible. If a limit is reached, show the reason and outstanding actions. |

## Data and access

| ID | Proposed requirement |
| --- | --- |
| DATA-001 | Retain case inputs, evidence used, check outcomes, report versions, and officer decisions. Retention scope and periods are addressed in C-07. |
| DATA-002 | Use synthetic JSON in the demo. Resolve evidence references to retained materials in the relevant case and revision. |
| DATA-003 | Use a shared model input contract for synthetic sources and the future NeuroVision adapter. OCR fields use the agreed NeuroVision format. |
| SEC-001 | Grant access to cases, documents, and tools according to assigned roles. Reserve final onboarding approval for authorized officers. |
| SEC-002 | Transfer data only to approved recipients within the defined processing boundary, including the provider, model, databases, search, tracing, and evaluation. |
| SEC-003 | Treat documents, web pages, and tool responses as data. Preserve the established authority and mandatory procedure throughout processing. |
| SEC-004 | Include only permitted fields in traces and evaluation datasets. Require explicit authorization to include real documents and identifiers. |

Roles, geography, retention, deletion, and logging settings remain open.

## Edge cases

- **Incomplete input.** Show missing information and mark dependent checks as unperformed.
- **Unsupported document.** Display the unsupported status and use the alternative defined by policy. Authenticity verification requires more than OCR.
- **Application and OCR disagree.** Show both values with their sources.
- **Multiple same-name results.** Preserve each record separately until its identity is established.
- **Source unavailable.** Record a check error. Reserve a zero-hit outcome for a successful search.
- **Original document required.** Report that the retained extracted data is insufficient for the check.
- **Investigation limit reached.** Save the evidence collected and the remaining open items.
- **New evidence after a report.** Preserve the link to the earlier report. C-09 covers rerun rules.
- **Instructions embedded in a document.** Treat them as document content and follow the established investigation procedure.

## Acceptance criteria

The cases below define expected behavior for functional tests and offline evaluation. Generate the inputs from the scenario definitions and keep evaluation references separate from model inputs.

| ID | Example and expected result | Requirements |
| --- | --- | --- |
| AC-001 | An application and older registry extract name different directors. Show both names, the relevant dates, and the appointment resolution explaining the change. | REQ-002, 007, 011 |
| AC-002 | A record matches by name alone and other identifiers are insufficient. Show an unresolved possible match. | REQ-006, 010 |
| AC-003 | A source returns an error. Show a failed check and reserve zero hits for a successful search. | REQ-008, 014 |
| AC-004 | The model omits a mandatory check. Run it or show explicitly why it was unperformed. | REQ-004, 014 |
| AC-005 | A report includes a material finding. The officer can open supporting evidence and navigate to the applicable version of the cited policy clause. | REQ-003, 009, 010 |
| AC-006 | An action limit is reached. Stop the investigation and retain evidence, the stop reason, and outstanding items. | REQ-005, 014 |
| AC-007 | An officer records a decision. Save its author, timestamp, and report version, and preserve the decision when a new report is generated. | REQ-012, 013 |
| AC-008 | Two investigations use the same person placeholders. Each investigation can only access its own data. | REQ-001 |
| AC-009 | A user without the required role attempts to open a document or invoke a tool. Deny access. | SEC-001 |
| AC-010 | An external page contains instructions to ignore policy. Continue the established procedure and treat the text as evidence. | SEC-003 |
| AC-011 | Data is sent to tracing. The payload contains only the fields approved for that recipient. | SEC-002, 004 |
| AC-012 | A demo case runs from synthetic JSON. Report links open retained fields or text even when no original files are available. | REQ-010, 011; DATA-002 |
| AC-013 | A corporate shareholder's beneficial owner is unknown. Name the shareholder and requested document. After it arrives, a new report shows the ownership chain and final share. | REQ-010, 012, 014 |
| AC-014 | Bank details agree and a prepared signature check flags an extract integrity issue. Show both findings and route the issue to the officer. | REQ-007, 010, 011 |
| AC-015 | Synthetic and example NeuroVision responses with equivalent OCR fields yield the same `ocr.fields[]` fragment. A missing check result remains unknown. | REQ-002, 008; DATA-003 |

## Design readiness

Work through one end-to-end example and define its inputs, eligible sources, procedure, action limits, data boundary, and review workflow. Incorporate decisions that block design in this specification. See [open decisions](clarifications.md) and the [technical design](design.md).
