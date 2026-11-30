# KYC Investigation product discovery

Draft for review, November 27, 2026. For current scope and delivery decisions, see the [specification](../../specs/kyc-investigation/spec.md) and [open decisions](../../specs/kyc-investigation/clarifications.md).

## Product and user

KYC Investigation helps compliance officers investigate customers before onboarding them to a digital financial asset platform. The product considers individuals and businesses. The [current MVP](../../specs/kyc-investigation/spec.md) starts with business onboarding.

Existing components or a KYC provider handle document verification, liveness, and face matching. The investigation service consumes results, gathers approved additional information, reconciles evidence, and prepares a case for human review.

The operating company, licensing, and jurisdiction remain open. Russia and Kazakhstan are potential operating contexts requiring separate assessment.

## Problem and expected benefit

After an initial verification, officers may need to collect data across sources, resolve matches and relationships, reconcile applications and documents, and record findings. A provider status may cover only part of the platform's internal procedure.

The hypothesis is that an evidence-backed investigation reduces preparation time while preserving verifiability and coverage. A baseline for manual preparation time and the frequency of disputed cases remains to be measured with officers and representative cases.

## Objective

Prepare a case file with sourced facts, possible matches and relationships, discrepancies, completed checks, and open questions. The officer makes the final decision.

## Scope

The product gathers and compares information from approved sources, investigates matches, performs additional checks under the policy, and provides reports and evidence for review.

Document recognition, liveness, face matching, automated final approval, asset operations, and ongoing transaction monitoring are outside the initial investigation scope.

## Role of the agent

The agent can select an approved next action based on earlier findings. For example, a newly identified company relationship may justify retrieving a registry record.

Code handles mandatory checks, exact identifier comparisons, and formal rules. The model interprets text, reconciles context, and drafts sourced explanations. A fixed workflow can use the model for interpretation when a case has no meaningful choice of follow-up action.

## Product assumptions

| Assumption | Basis |
| --- | --- |
| Compliance officers are the primary users. | Initial workflow definition. |
| An authorized officer makes the final decision. | Selected review boundary. |
| A provider supplies initial document and biometric results. | Selected integration boundary. |
| Investigation covers screening, reconciliation, and additional evidence. | Initial workflow definition. |
| The officer can open supporting evidence. | Required for manual comparison. |
| The report shows a summary and check results. | Required deliverable for officer review. |

## Early architecture hypotheses

![Initial onboarding and investigation concept](assets/onboarding-sketch.png)

The sketch captures initial hypotheses. The [technical design](../../specs/kyc-investigation/design.md) describes the current proposal.

| Component | Status |
| --- | --- |
| KYC provider | Open. Sumsub was considered as an example. |
| Structured input | The demo uses a synthetic snapshot. Validate fields against live provider examples during integration. |
| Policy | Versioned Markdown is proposed. Corpus size and need for retrieval remain open. |
| Evidence access | The demo opens retained extracted material. Access to live originals remains open. |
| File storage | S3 is a candidate for future source documents. |
| Primary database | PostgreSQL is selected. Schema and retained fields remain open. |
| Redis and pseudonym mappings | Purpose, need, and lifetime remain open. |
| Model | OpenRouter for initial evaluation. Model selection is open. vLLM is a later self-hosting option. |
| Langfuse and evaluation | Langfuse is selected. Hosting, allowed fields, and metrics remain open. |
| Officer actions | Proposed actions are Pass, Request documents, and Stop. Semantics and effects remain open. |

The processing boundary covers the model, KYC provider, external data sources, search, logs, and evaluation systems. See the [technology stack](../architecture/technical-stack.md).

## Validation

Compare manual and assisted case preparation on comparable cases. Measure officer time, factual corrections, mandatory check coverage, and evidence-link accuracy. Define thresholds and case selection in [C-10](../../specs/kyc-investigation/clarifications.md#c-10-quality-and-mvp-boundaries).
