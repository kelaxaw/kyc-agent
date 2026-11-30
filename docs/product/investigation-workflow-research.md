# Investigation workflow research

## Comparable deployed workflows

| Area | Workflow |
| --- | --- |
| Financial compliance | Moody's Due Diligence Agent assembles data from internal and external sources into a versioned report. An analyst can trace findings to sources and is responsible for the conclusion. [Moody's product description](https://www.moodys.com/web/en/us/insights/compliance-tprm/moodys-recognized-by-datos-for-financial-crime-investigation-innovation.html) |
| Screening alerts | Fenergo describes a bank deployment that compares multiple identifiers, resolves common false positives, and escalates ambiguous cases with an explanation. [Fenergo case study](https://resources.fenergo.com/case-studies/screening-agent-case-study) |
| Customer support | Intercom Fin requests missing information, consults knowledge bases, calls configured services, and transfers stalled cases. Teams can replay conversations after a procedure change. [Intercom documentation](https://www.intercom.com/help/en/articles/12495167-fin-procedures-explained) |
| Internal analytics | OpenAI's internal data agent discovers tables and metrics and answers product questions. A query can succeed technically and still produce an incorrect result if it uses the wrong table or join. [OpenAI engineering writeup](https://openai.com/index/inside-our-in-house-data-agent/) |

## Implications for KYC Investigation

The proposed workflow uses deterministic mandatory checks, keeps name-only hits unresolved pending corroboration, and ties officer decisions to reviewed report versions and evidence. The worker design must preserve progress across restarts and prevent duplicate reports during redelivery. [Specification](../../specs/kyc-investigation/spec.md) · [Technical design](../../specs/kyc-investigation/design.md)

The time spent gathering and documenting evidence after provider checks remains a product hypothesis. For a baseline, have an officer run the ordinary procedure on one anonymized case and review an assisted report on a comparable case. Record which facts they recheck, what they correct, and active review time. [Product discovery](discovery.md)

## Proposed validation scenarios

1. Reproduce a same-name sanctions hit and a source timeout. Show retrieved facts, conflicting details, missing identifiers, and evidence references. Verify the officer can review evidence and record a decision.
2. Compare a template report and a model summary on identical synthetic inputs. Where a case has a meaningful branch, evaluate whether a model can choose a permitted follow-up. Record the model, input versions, and number of runs. Reserve a separate final evaluation set.
3. Measure false match confirmations, missed mandatory checks, the fraction of claims supported by evidence, and cost per case. Measure officer review time independently. A small synthetic set tests behavior on the selected cases. Estimating operational impact requires observations with officers.
4. Interrupt the worker after report persistence and before message acknowledgment. Redeliver the message and verify a single report for the run. Capture the state and reproducible verification command. [Failure scenarios](../../specs/kyc-investigation/design.md#failures-and-retries)
