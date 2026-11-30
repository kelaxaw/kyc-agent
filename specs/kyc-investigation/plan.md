# KYC Investigation implementation plan

Draft for review, November 30, 2026.

The first milestone is an end-to-end investigation in the compliance workspace using synthetic JSON. The participant starts a check, follows report links to retained fields and text, and records a decision against the reviewed report version. See the [specification](spec.md), [technical design](design.md), and [open decisions](clarifications.md).

## Current status

The initial workflow, JSON format, scenario families, and integration boundaries are defined. The generator, input validation, check adapters, and report assembly are pending implementation.

## Delivery sequence

| Stage | Deliverable and verification | Tasks |
| --- | --- | --- |
| Scenario definition | Define the director-change facts, the chronology used to verify authority, the prior-application and sanctions responses, and expected evidence-backed findings. | KYC-01 |
| Application foundation | Run React and NestJS locally. Provide build, type-checking, and Vitest commands. | KYC-02 |
| Synthetic case generator | Generate snapshots, test source responses, and separate evaluation references from a scenario and seed. This can proceed alongside the application foundation once the first scenario is defined. | KYC-11 |
| Investigation workflow | TypeScript runs mandatory checks against test adapters, assembles evidence, and returns a structured report. Distinguish zero hits, possible matches, and source unavailability. | KYC-03, KYC-04 |
| Background processing | A manual request writes the run and its outbox record to PostgreSQL. RabbitMQ delivers the job, and the worker saves progress and the report version. Integration checks cover broker unavailability and redelivery. | KYC-05, KYC-06 |
| Compliance workspace | Select a case, start an investigation, open evidence from the report, and record a decision against the report version. | KYC-07, KYC-08 |
| Scenario coverage and evaluation | Show all four business cases, including updated evidence and the integrity alert. Evaluate OpenRouter summaries offline against expected findings and evidence references. | KYC-09, KYC-10 |

The [task list](tasks.md) records dependencies. The first investigation uses a generated director-change case. The generator also supplies the remaining scenarios and repeatable offline inputs.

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
