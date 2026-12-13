# End-to-end KYB for a company application

A company representative submits an onboarding application. A compliance officer opens one case and can see what the agent verified, which evidence supports each finding, what remains unresolved, and why the agent proposes the next action. The applicable procedure sets the mandatory checks. The agent chooses follow-up actions from the tools available for the run. The officer makes the final onboarding decision.

The [existing workspace](../../apps/web/README.md) demonstrates the queue, case view, evidence previews, company messages, and case history using demo data. The [investigation API](../../apps/api/src/investigations/investigations.service.ts) already generates an ownership report from the applicant company, review date, and materials for a selected case revision. This feature brings that check into a full investigation and connects its results to the officer's existing workspace.

## Application intake

The representative selects the country of registration first. That selection determines the registration fields, their validation, and the registries the investigation can consult. The proposed first scenario covers a UK company. Its application collects the legal name, registration number, address, representative and basis of authority, declared owners, website, description of business activity, and first-transaction details.

The case preserves the values the representative submitted. If a registry gives a different address or names a different director, the officer can open both records and compare their values and dates.

## Checks within one investigation

| Check | What the officer can verify |
| --- | --- |
| Registration and prior applications | Retrieve the company by jurisdiction and registration number. Compare its name, status, and address with the application. Search previous applications using the same identifiers. |
| Representative authority | Establish who submitted the application and their authority to act. Compare director records, appointment dates, and a power of attorney where relevant. |
| Ownership and control | Use the existing ownership report to trace direct and indirect interests to individuals. Cite each link. For an unresolved branch, identify the company and the document needed to establish its owners. |
| Sanctions and politically exposed persons (PEPs) | Screen the company and identified related parties against applicable sanctions lists. Check relevant individuals for PEP status. For each possible match, show supporting identifiers, conflicting identifiers, and evidence still needed. |
| Website and business model | Compare the declared activity with the goods or services the company offers. Cite the retained page and passage supporting the finding. |
| Industry classification | Compare the declared industry with registry information and evidence of actual activity. Reuse material collected during the website check. |
| First transaction and supporting documents | Compare the declared purpose, counterparty, and payment details with supporting materials. Show any available independent document integrity result alongside the document it concerns. |

## How evidence changes the agent's next action

Suppose the applicant declares one beneficial owner and the registry identifies an intermediate corporate shareholder. The agent follows that branch using an available ownership source. If the evidence identifies another individual, the agent adds that person to screening and cites the records that establish the relationship.

If the evidence ends at the corporate shareholder, the agent prepares a request for the specific document needed for that shareholder. Independent checks continue. When the document arrives, the case advances to a new revision. The officer can open the previous report and see which question the new material resolved and which findings changed.

## Tools and run history

The Tools page lets the compliance officer inspect each tool's supported jurisdictions and checks, inputs, and outputs, then enable or disable it for an investigation run. The officer can repeat the run on the same case revision with a different tool selection. The run history shows the tools actually called, their results, and the evidence used in findings.

For example, disabling the only applicable sanctions source leaves the mandatory screening check visible as unperformed, with the reason recorded. Enabling the source and receiving zero candidates produces a completed search with zero hits. A source failure has its own recorded outcome. The officer can distinguish all three when reviewing the report.

## First end-to-end demonstration

Run one synthetic UK application through intake with all tools needed for the checks above already enabled. Each check must complete against dated test-source responses and show its result in the case report. The officer can follow a finding to its evidence, inspect an unresolved question, and review the proposed action.

To evaluate the investigation, run two variants against the same dated source records. Change only the representative's name in the second application. The second report should identify the authority discrepancy, cite the submitted name and the registry record, and preserve the registration and ownership findings. Keep evaluation references separate from the agent's inputs. Store scenario definitions and generator code in Git and generate the snapshots, source responses, and evaluation references outside Git.

See the [existing investigation specification](../kyc-investigation/spec.md) for the officer decision workflow and the [project glossary](../../GLOSSARY.md) for case revision, evidence, and ownership terminology.
