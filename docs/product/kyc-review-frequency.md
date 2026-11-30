# Manual review in individual onboarding

Research note, November 29, 2026. The figures concern different workflows and populations. Retail onboarding, periodic due diligence, business onboarding, and transaction monitoring each have separate volumes.

## Reported outcomes

| Observation | Population and limits |
| --- | --- |
| Red Canoe Credit Union manually reviews about 20% of applications after automation. | Membership applications at one US credit union. Staff previously reviewed every application. [Lumin Digital and Alloy](https://lumindigital.com/wp-content/uploads/2026/04/Red-Canoe-Alloy-Case-Study-040726.pdf) |
| IncredibleBank automated processing for 90% of account-opening applications. | One bank. The case study gives no breakdown of the remaining cases by reason or use of a model. [Alloy](https://www.alloy.com/case-studies/incrediblebank) |
| Name or date-of-birth discrepancies with mobile operator data routed 31% of new European customers and 36% of new North American customers to review in a Monnai example. | One payments service across three markets, August–November 2026. The comparison used operator records. Application-to-passport discrepancies require a separate measure. [Monnai](https://www.monnai.com/customers/global-payments-leader) |
| Sumsub reported a 93.39% verification success rate and a 2.2% fraud attempt rate in crypto in 2024. | The success rate excludes fraud attempts. The fraud rate covers all verifications. Successful verification can include staff intervention. [Sumsub report and methodology](https://sumsub.com/lp/crypto-report/) |
| In a UK survey, 55% of providers named missing corroboration among common failure reasons, 36% named inaccurate data, and 29% named suspected fraud. | Responding digital identity providers could name several reasons. The figures describe providers, so application-level rates need separate data. [UK government monitoring report](https://www.gov.uk/government/publications/inclusion-monitoring-report-2026/inclusion-monitoring-report-2026) |
| Raymond James reported that 52% of existing alerts stopped requiring manual handling after introducing Evelyn. | This customer portfolio screening example measures existing alerts. The share of new applications producing sanctions alerts is unavailable. [WorkFusion](https://www.workfusion.com/wp-content/uploads/2025/05/WorkFusion-Customer-Success-Raymond-James.pdf) |

Sardine describes a card program where cross-language name variants increased the review backlog. An agent reconciled multiple sources. The reported daily backlog fell from 14 hours to 41 minutes across the queue. Section 7.1 leaves customer name, throughput, and application-level discrepancy rates unspecified. Section 7.2 covers sanctions and PEP alerts separately. [Sardine oversight framework](https://go.sardine.ai/hubfs/Whitepapers/The%20Agentic%20Oversight%20Framework%20-%20Procedures%2C%20Accountability%2C%20and%20Best%20Practices%20for%20Agentic%20AI%20Use%20in%20Regulated%20Financial%20Services.pdf)

Deutsche Bank describes source-of-wealth checks for prospective private banking customers in Singapore and Hong Kong. The system checks documents against approved sources, identifies missing information, and prepares an assessment for a specialist. [Deutsche Bank announcement](https://www.db.com/news/detail/20260922-deutsche-bank-private-bank-launches-agentic-ai-solution-for-source-of-wealth-kyc-processes?language_id=1)

## Candidate individual review scenarios

A future individual onboarding evaluation can generate three profiles. Code runs prior-application and sanctions checks for each. The officer records the final decision.

| Profile | Evidence | Expected result |
| --- | --- | --- |
| Consistent evidence | Application and evidence agree, initial verification passes, and mandatory checks find no issues. | Display outcomes and evidence without calling the model. |
| Explained discrepancy | Normalized values differ and an available document explains the difference. | Show both values, the explanation, and a link to the document. |
| Unresolved discrepancy | The same starting values and checks are available. The corroborating document is missing. | Keep the item open and propose a precise document request with its purpose. |

Use the explained and unresolved scenarios as a paired test. Fix the starting facts and vary access to corroborating evidence.

## Additional scenarios

| Scenario | Example | Proposed behavior |
| --- | --- | --- |
| Field discrepancies | Name variants, conflicting dates, prior surnames, addresses, or outdated material | Compare normalized values and preserve provenance and open questions. |
| Missing evidence | Missing page, address evidence, or document linking prior and current details | Propose a targeted request. |
| Prior application or account | Repeat KYC, incomplete signup, new passport, or a second active account | Search internal records, reconcile identifiers and statuses, and surface conflicting evidence. |
| Capture or document limitations | Blur, glare, cropping, incomplete liveness input, or unsupported documents | Show the provider result and the permitted retry or manual route. |
| Authenticity or identity alerts | Provider reports a failed authenticity, liveness, or face match check | Present the result and evidence for officer review. |
| Sanctions and internal lists | Same-name records, spelling variants, missing identifiers, or a corroborated match | Consult an approved source where permitted and preserve evidence and uncertainty. |
| PEP and adverse media | A possible public-role match or ambiguous role in a publication | Cite the source and show identifiers and context for review. |
| Policy eligibility | Age, jurisdiction, expiry, or accepted document types | Enforce deterministic policy rules and surface conflicting source values. |
| Enhanced due diligence | Policy requires support for account purpose, expected activity, or source of funds or wealth | Reconcile explanations with supporting documents. |
| Interrupted workflow | Applicant interruption, unavailable source, timeout, or repeated result | Retain state and identify the missing outcome. |

A disputed sanctions match is a candidate follow-up to the paired scenarios. At pilot time, measure rates per unique new application, with manual review volume, referral reasons, and officer minutes tracked independently. One application may have multiple referral reasons.
