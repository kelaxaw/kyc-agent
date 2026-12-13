# Business onboarding specification

## Goal

Build an AI agent that helps compliance officers conduct know your business (KYB) checks.

## Non-goals

Individual KYC checks, transaction monitoring, UI polish, and agent orchestration are outside the scope of this feature.

## Actors

- KYB agent
- Compliance officer
- Company representative

## Current behavior

The prototype interface displays mock case data.

The investigation service exposes one endpoint for ownership checks. It prompts a language model to assess the supplied materials without calling investigation tools.

## Desired behavior

The compliance officer configures scoring rules with the agent in the same chat and saves the template in the company onboarding flow settings. The product provides a recommended default. The officer can use it directly or save a named custom template with the team's rules, points, and thresholds. Every investigation started by the flow automatically uses its configured template. The agent reviews each plain-language condition and asks the officer to clarify ambiguous terms before translating the condition into an executable check.

The company representative submits the application and supporting documents. The compliance officer selects the tools available for the run. The agent starts each check as soon as its inputs are available. For example, it can examine the website while it reads the registration number from a filing. When it identifies a corporate shareholder, it follows that ownership branch and adds newly identified individuals to screening.

![Business onboarding workflow from application intake through parallel checks to officer review](investigation-workflow.svg)

[Editable Excalidraw diagram](investigation-workflow.excalidraw)

The officer can trace each finding to its evidence and see which checks remain open and why. If an ownership branch ends at a corporate shareholder, the agent identifies the shareholder and the document needed to establish its owners. Independent checks continue. The report explains the risk level or identifies the evidence needed to assign one. The officer reviews the assessment and decides whether to approve onboarding or refer the application for enhanced due diligence.

## Requirements

- The report must identify each mandatory check that did not run and explain why, including disabled sources or missing information.
- Before marking screening complete, the agent must reconcile the parties requiring screening in the application and retained evidence with the recorded searches. A zero-hit finding applies only to the party and source actually searched. Any unscreened party or unresolved ownership branch must remain visible as a gap and cannot count as evidence in favor of a low risk assessment.
- Each rule has a plain-language condition and a separately editable weight. A new rule contributes one point by default. The officer can change its weight without editing the condition.
- Store the recommended default and each named custom template separately. A template contains the rule conditions, weights, additional risk points for missing evidence, and tier thresholds. The officer can create or copy a template and save it in the flow settings. Each run uses the settings in effect when it starts. Its report retains the template name and scoring settings used.
- The system must translate each clarified condition into an executable check against the recorded findings. Each applicable rule contributes once per assessment. A match adds the rule's weight, a verified non-match contributes zero, and a documented evidence gap adds the missing-evidence points configured for that rule. The company score is the sum of these contributions.
- Award missing-evidence points when a completed check establishes that the required material is absent from the records examined. Record the scope and outcome of that check. A skipped lookup, a source error, or evidence overlooked by the agent leaves the check unresolved and cannot by itself justify those points.
- Record each applicable rule as matched, evaluated with no match, or unevaluated because evidence is missing. If no rule matches and missing evidence prevents evaluation of any applicable rule or leaves a mandatory check incomplete, report “Insufficient evidence,” leave the risk level unassigned, and identify the missing evidence. If all applicable rules were evaluated and all mandatory checks completed, zero matches gives a final score of zero.
- For a final score, apply the selected template's thresholds. The medium threshold must be below the high threshold. A score below the medium threshold is low. A score at or above the medium threshold and below the high threshold is medium. A score at or above the high threshold is high.
- The report must show each rule's contribution, the total, the thresholds used, and the assessment outcome. For a match, cite the evidence supporting it. For points added because evidence is missing, identify the open check and the material the officer needs to obtain.
- The application must await the compliance officer's decision after the agent submits its assessment. Only the officer can approve onboarding or refer the application for enhanced due diligence.

### Example risk policy for the UK demo

The table describes findings to use in the UK reference cases. The expected levels apply to the combined score for each case. Where uncertainty warrants the higher of two adjacent levels, the demo policy must identify the unresolved finding and give it an explicit rule and weight.

| Level supported | Findings to consider together |
| --- | --- |
| Low | All mandatory checks completed successfully. The initial comparison found agreement between the application and supporting documents. All owners were declared at intake and their direct shares could be verified. The company has a long registration history. Completed searches found no confirmed sanctions matches or relevant public allegations in the sources checked. |
| Medium | Indirect ownership requires a reviewer to verify the chain and the resulting shares. A relevant public allegation identifies the company or a related person. An identified related person holds a politically exposed position. Figures in the application and supporting records disagree. Public evidence about the business is limited to one relevant source. |
| High | Retained evidence indicates that the company's actual activity materially differs from its declaration. Screening confirms that an identified related person appears on an applicable sanctions list. Completed searches find no public evidence of the business activity, including a company website. |

For an indirect interest, cite each ownership link and show how the final share or range was derived. For a numerical discrepancy, show the field, both values, units and dates. For screening or a public allegation, identify the subject, its relationship to the applicant and the source. Keep a possible name match open until identifiers support a conclusion.

## Acceptance criteria

- In the UK demonstration, all tools needed for the [company checks](product.md#checks-within-one-investigation) are enabled. Each check runs to completion against the demo sources, and the officer can inspect its result and supporting evidence. The demo can run without an officer manually selecting tools.
- While configuring the flow in chat, the officer enters “The company has a short registration history.” The agent asks how long a history counts as short and waits for the answer before applying the rule. If the officer specifies “less than 12 months on the review date,” the condition matches an 11-month-old company and excludes one registered exactly 12 months earlier.
- Given the UK demo policy and test applications with expected low, medium, and high assessments, the agent assigns the expected level to each. The officer can reproduce each level from the reported rule contributions and thresholds.
- All three applications remain pending officer review after assessment. When the officer chooses an outcome, the case records that decision separately from the agent's risk assessment.
- A test policy assigns 25 points to “A registry extract confirms an indirect owner” and 35 points to “The ownership share declared in the application conflicts with the registry extract for the same date.” With medium starting at 30 and high at 70, a case matching only these two rules scores 60 (medium). Lowering the high threshold to 60 and rerunning the same revision produces 60 (high). With that threshold still at 60, reducing the second rule's weight to 34 produces 59 (medium).
- An officer saves a custom template in the company onboarding flow settings. The next two applications use it automatically, including one submitted in a later session. After the officer switches the flow to the recommended default, the next application uses the default. The earlier reports still show the custom settings used in their assessments.
- A test template sets medium at 30 and high at 70. One matched rule contributes 65 points. A second rule adds 10 points if its required extract is missing. A verified non-match leaves the score at 65 (medium). If the document lookup completes and the extract is absent, the total is 75 (high). The report identifies the outstanding extract. If the lookup fails, the report records the failure and the outstanding check, with no missing-evidence points for that failure.
- A test template has one rule for an ownership discrepancy and a medium threshold of 30. When the application and registry extract agree and all mandatory checks are complete, the report shows zero points and low risk. With the extract missing, the comparison is unevaluated. The report shows “Insufficient evidence,” leaves the level unassigned, and identifies the registry extract needed to finish the check.
- A registry extract names two owners who require screening. Only the first has a recorded search, which returned zero hits. The agent must screen the second owner or identify that owner and the outstanding check in the report. Until then, the officer sees a zero-hit result for the first owner and incomplete screening for the case.
- Under the UK demo policy, a reference case where low and medium are both plausible receives medium. A case where medium and high are both plausible receives high. In each report, the officer can identify the unresolved finding and the check needed to distinguish the two levels.

### Evaluating model and scoring changes

For model comparisons, reuse the same synthetic case revisions, reference findings, scoring template, and executable conditions. Compare how accurately each model identifies findings, cites evidence, and flags missing evidence. For an end-to-end check, record the expected score and level for that specific case revision and template.

Measure retrieval reliability on paired reference cases where one revision lacks the required material and a later revision contains it. Track how often the agent finds and cites available evidence and how often it correctly identifies genuine gaps. If it reports a gap when the reference evidence is present, count a retrieval error. Establish the baseline across representative cases.

To check a change to a rule weight, missing-evidence points, or tier threshold, apply both template configurations to the same reference findings. Verify the rule contributions, total, and level against the expected values for each configuration. This comparison can run without a model call.

## Edge cases

- A registry extract names two owners. The search for the first owner returned zero hits. The mandatory screening source is unavailable when the agent tries to check the second owner. The officer sees the first owner's search result, the second owner's outstanding check, and the name of the unavailable source. The report marks screening as incomplete and explains how the gap limits the risk assessment.

## Security requirements

- The agent may open supporting documents submitted for the applicant company in the case under review. A reference in an uploaded document cannot grant access to materials from another company's application.
- Only the compliance officer selects the tools available for a run. Instructions in a filing, web page, or source response cannot enable a disabled tool or waive a mandatory check. If the required source is disabled, the agent continues independent checks and tells the officer which party still needs which check and why.
- For the first UK demo, the model may receive the full contents of a public company filing, including the registration number, owners' names, and ownership shares. Traces and evaluation datasets must exclude the real filing and its contents, including details reproduced in the model's report.

## Open questions

- Which combinations of findings should the UK demo policy use in its low-to-medium and medium-to-high reference cases?
- What counts as a long registration history, a material numerical discrepancy, and a sufficiently corroborated business activity for the first scenario?
- Before production, how should real names be masked or replaced while preserving the links between each owner, search, and evidence citation?
