# KYC Investigation implementation plan

Draft for review, November 30, 2026.

The first milestone is an end-to-end investigation in the compliance workspace using synthetic JSON. The participant starts a check, follows report links to retained fields and text, and records a decision against the reviewed report version. See the [specification](spec.md), [technical design](design.md), and [open decisions](clarifications.md).

## Current status

The local generator produces the two Globex onboarding revisions, searchable synthetic sources and evaluator references. The investigation worker, source integration and report assembly are pending implementation. See the [generator guide](../../data/kyb/README.md) to reproduce the case.

## Delivery sequence

| Stage | Deliverable and verification | Tasks |
| --- | --- | --- |
| Scenario definition | Define the two ownership revisions, the evidence available at each date, the prior-application and sanctions responses, and the expected findings. | KYC-01 |
| Application foundation | Run React and NestJS locally. Provide build, type-checking, and Vitest commands. | KYC-02 |
| Synthetic case generator | Generate snapshots, test source responses, and separate evaluation references from a scenario and seed. This can proceed alongside the application foundation once the first scenario is defined. | KYC-11 |
| Investigation workflow | TypeScript runs mandatory checks against test adapters, assembles evidence, and returns a structured report. Distinguish zero hits, possible matches, and source unavailability. | KYC-03, KYC-04 |
| Background processing | A manual request writes the run and its outbox record to PostgreSQL. RabbitMQ delivers the job, and the worker saves progress and the report version. Integration checks cover broker unavailability and redelivery. | KYC-05, KYC-06 |
| Compliance workspace | Select a case, start an investigation, open evidence from the report, and record a decision against the report version. | KYC-07, KYC-08 |
| Scenario coverage and evaluation | Show all four business cases, including updated evidence and the integrity alert. Evaluate OpenRouter summaries offline against expected findings and evidence references. | KYC-09, KYC-10 |

The [task list](tasks.md) records dependencies. The first investigation follows a corporate shareholder to its individual owner. The generator also supplies the remaining scenarios and repeatable offline inputs.

## Synthetic generator implementation plan

The first release generates one business case locally. Keep the generator and hand-authored scenario definitions in Git under `data/kyb/`. Write generated UTF-8 JSON under the Git-ignored `data/kyb/generated/` directory by default. PostgreSQL persistence belongs to the later investigation workflow.

### How to specify a situation

Use one JSON file per named scenario. Use fictional English names for companies and people. In this case Globex LLC is the applicant and Acme Inc. is its corporate shareholder. Give each entity a stable local key. Declare ownership stakes, which owners the application lists, and which material discloses each fact in each revision. The following is the ownership portion of the proposed scenario file.

```json
{
  "id": "corporate-owner",
  "applicant": "globex",
  "declaredOwners": ["jane-doe"],
  "ownership": [
    { "company": "globex", "owner": "jane-doe", "percent": 40, "source": "globex-register" },
    { "company": "globex", "owner": "acme", "percent": 60, "source": "globex-register" },
    { "company": "acme", "owner": "alice-smith", "percent": 100, "source": "acme-extract" }
  ],
  "revisions": [
    { "reviewDate": "2026-11-20", "add": ["application", "globex-register"] },
    { "reviewDate": "2026-11-25", "add": ["acme-extract"] }
  ]
}
```

The full definition also describes entity types and display names, evidence types and origins, prepared check outcomes and hand-authored expectations for each revision. Pin the four walkthrough names. Use the seed to fill other roles with fictional English company and person names, registration numbers, aliases and dates from local fixtures. Generate each identity once and reuse it in every source. Ownership, disclosure dates and expected findings are scenario inputs. To model complete disclosure at intake, copy the definition under a new ID, move `acme-extract` into revision 1, remove the redundant revision and update the first revision's expectation. The same generators render both situations.

### Shared synthetic sources

Generate a dataset containing companies, people, ownership links, applications and searchable source records. A scenario selects the participants, what the applicant declares, and when each source discloses a fact. It can add a prior application, a watchlist namesake or a dated publication by reference to a participant. Multiple applications in the dataset can reference the same company. Keep the generator's entity keys private. Each source exposes the identifiers, names and text that its real counterpart could supply. A namesake has a distinct internal key even when the display name is identical.

| Source available to the worker | Proposed operation | Matching and evidence |
| --- | --- | --- |
| Company registry | `lookupCompany(jurisdiction, registrationNumber)` | Return the registry's dated record and disclosed shareholders. A known company can have undisclosed owners. |
| Prior applications | `findPriorApplications(jurisdiction, registrationNumber)` | Search applications visible to the reviewer before the current submission. Exclude the current application. Return permitted references. |
| Sanctions records | `screenParty(party)` | Search names and aliases for a person or company. Return candidate records with the identifiers the list supplies. Keep identity assessment separate from candidate retrieval. |
| Publications | `searchPublications(query)` | Search visible headlines, text and public names or aliases. Return publisher, publication date, headline, excerpt and record ID. A mention can be neutral. |

Use one JSON-backed implementation of these operations for all synthetic scenarios. Each call runs in a case and revision context supplied by the worker. Common result fields identify the source, lookup outcome and evidence records; each operation has its own query and record fields. An available source with zero matching rows returns a successful empty result. A simulated outage returns an unavailable outcome. Real providers can map their native records to the relevant operation when introduced.

For the walkthrough, give Acme a registry card with its registration number. A fictional trade bulletin can mention Acme opening an office on November 18. Searching for Acme at revision 1 can return both the registry card and, through a separate publication search, that article. Neither reveals its shareholder. On November 25, a shareholder extract arrives as a case document. Only then can the officer establish Alice Smith's stake and screen her. Keep publication search available for an open question; a successful zero-hit sanctions check can finish on its own.

### Implementation order

1. **Define the reference case.** Review the scenario above by hand. Revision 1 establishes Jane Doe's direct 40% and Acme's 60% stake. Record the request for Acme's shareholder extract and leave its individual owner unresolved. Revision 2 adds an extract identifying Alice Smith as Acme's sole owner. The expected result now includes Alice Smith's indirect 60%, her omission from the application and her inclusion in screening. Author these assertions independently of the code that renders evidence.
2. **Define the business snapshot.** Use a business JSON Schema with a company subject, case and revision IDs, review date, procedure, policy reference, materials and available checks. Follow the [business contract](design.md#data-contracts). Each material has a stable ID, type, origin and fields. Render the later extract as retained text containing Acme's registration number, the owner's name and her stake. Give the model the source text to interpret. Keep the generator's complete ownership table private.
3. **Render files through a local CLI.** Run `pnpm generate:kyb --scenario corporate-owner --seed 42`. Derive a stable case ID from the scenario and seed without exposing the scenario label in the investigation. Group each reproducible dataset under its own output directory. Within it, write cumulative snapshots to `cases/<caseId>/<revision>.json`, source records to `sources/{registry,applications,sanctions,publications}.json` and evaluator-only assertions to `eval/<caseId>/<revision>.json`. The source reader answers queries over these records. Apply source availability dates and case access before matching. Keep case-submitted extracts in their case revision. Preserve evidence IDs across revisions. Include explicit successful zero-hit responses for prior applications and sanctions in this scenario.
4. **Enforce revision visibility.** A case or source lookup takes both case ID and revision. The first revision exposes the applicant's shareholders and the gap in Acme's ownership. Every runtime input available in revision 1, including source responses and screening subjects, must exclude the later owner's identity. In revision 2 the extract becomes available and the source adapter can answer a screening request for the newly identified person. Only the evaluator reads expected outcomes.
5. **Verify using the two revisions.** Run the proposed CLI twice into separate temporary directories and compare them with `diff -r`. Validate both snapshots against the business schema and resolve every evidence reference within its revision. Test the revision-1 lookup for Acme, the revision-2 extract, the expected screening subjects and the complete-disclosure variant. Verify a query for the neutral Acme article, a successful empty search and an unavailable source. Add an unrelated company and a same-name person to check that lookup results preserve distinct identities. Verify that generated names and identifiers agree across sources except where a scenario declares a discrepancy. A run with a different seed must preserve ownership and disclosure timing. Add these generator checks to `pnpm test`.

## Orchestration

The first implementation orchestrates checks in TypeScript. It makes the owner of each step, the persistence boundary, and the next-step decision explicit. Check adapters and report assembly can be called independently of orchestration.

Once the workflow is working, the same synthetic cases can support comparison with LangChain and LangGraph. An interrupted investigation could be used to compare checkpointing and resumption if C-06 and C-09 introduce that workflow.

## Change review

- Before implementing a task, review its requirements, affected code, and prior verification results. Write a short implementation plan for that change.
- Record sequencing changes here and in the task dependencies. Record changes to officer-facing behavior or component boundaries in the specification or design.
- Provide the diff, verification commands, and results for review. Review the same diff independently after the initial review and reconcile findings before the next change.

## Decisions that affect the sequence

- The first scenario needs mandatory check responses and an expected report. Decide on optional checks and pausing only after walking through that example.
- Select PostgreSQL and RabbitMQ clients and agree on the job format and evidence API before implementing those components.
- Select the model, matching rules, and evaluation set before OpenRouter integration. The first procedure checks can use fixture responses.
