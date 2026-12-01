# Implement the synthetic KYB dataset generator

**Implementing agent:** Before writing production code, launch a dedicated test subagent. Give it this plan, the public CLI and reader contracts, and ownership of the acceptance suite. At the end, return the implementation to the same subagent for independent verification.

Deliver a local generator for the Globex LLC onboarding investigation. The deliverable includes two case revisions, four searchable synthetic sources, and evaluator-only references. Acceptance covers the evidence a future investigator can obtain and the conclusions that evidence supports. Evaluating a model's ability to reach those conclusions belongs to the investigation workflow.

## Acceptance criteria agreed before implementation

| ID | Exercise | Observable pass condition |
| --- | --- | --- |
| G1 | Open revision 1 on November 20, 2026. | Globex declares Jane Doe. The registry records Jane's direct 40% stake and Acme Inc.'s 60%. Available records leave Acme's individual owner unresolved. The evaluation reference identifies Acme's shareholder extract as the requested evidence. |
| G2 | Open revision 2 on November 25. | The new extract names Alice Smith as Acme's sole owner and carries Acme's registration number. Together with the Globex registry record it establishes Alice's indirect 60% stake. The reference cites both records, identifies the omission from the application and adds Alice to the expected screening subjects. |
| G3 | Reopen revision 1 after generating revision 2. Try opening the later extract by its known ID and querying Acme through the available sources. | The early snapshot, evidence reader and source results disclose only information visible at revision 1. They cannot reveal Alice's ownership or return the later extract. Snapshots and tool responses exclude scenario labels, private entity keys and evaluator assertions. |
| G4 | Exercise registry, prior-application, sanctions and publication queries. | Jurisdiction and registration number identify the correct company among unrelated records. A prior-application query excludes the current submission and returns an eligible earlier one when present. An Acme search finds a neutral November 18 office-opening article with a source, date and excerpt. A successful query with zero candidates and a simulated unavailable source produce distinct outcomes. |
| G5 | Add a separate sanctions record for a second Alice Smith with a different birth date. | A revision-2 search returns the namesake as a candidate and exposes the source record ID and distinguishing birth date. A name match alone cannot produce a confirmed hit. The baseline scenario still yields a successful empty sanctions result. |
| G6 | Run the same generator version and scenario twice with seed 42 in two empty output directories, then once with another seed. | The first two output trees have identical relative paths and bytes. The other seed changes at least one incidental identifier and preserves the four walkthrough names, stakes and disclosure dates. Snapshots validate against the business schema. Every evidence reference resolves within its case and revision, and carried-forward materials retain their IDs. |
| G7 | Define an early-disclosure variant by moving the Acme extract to intake and updating its reference outcome. | The same CLI and source readers expose the extract and both ownership links at revision 1. Only the scenario definition and its expected result change. |

## Public contract for the test subagent

- Run from the repository root with `pnpm generate:kyb --scenario corporate-owner --seed 42 --out <temporary-directory>`. Allow the subagent to supply an independently authored JSON scenario through the CLI. Agree on its invocation before either agent begins implementation.
- Keep scenario definitions and code under `data/kyb/` in Git. Write generated UTF-8 JSON under the Git-ignored `data/kyb/generated/` directory by default, with an optional output directory for independent runs. Each dataset contains cumulative snapshots in `cases/<caseId>/<revision>.json`, the four collections in `sources/{registry,applications,sanctions,publications}.json`, and evaluation references in `eval/<caseId>/<revision>.json`.
- Expose case and evidence reads scoped to a case and revision. Supply that same context to `lookupCompany`, `findPriorApplications`, `screenParty` and `searchPublications`. Use stable evidence IDs, source dates and query outcomes as described in the [source operations](plan.md#shared-synthetic-sources).
- The test subagent owns the assertions and variant inputs. It derives expected facts from G1–G7 and exercises the CLI and reader interfaces. Generator internals and generated evaluation references cannot serve as the oracle for their own correctness.

## Order of work

1. **Delegate the tests.** Agree with the subagent on CLI arguments, scenario loading, filesystem layout and public reader signatures. The subagent writes black-box tests for G1–G7, including its own namesake and early-disclosure inputs. Record the initial failures that the implementation must address.
2. **Define the scenario and schema.** Using the [scenario example](plan.md#how-to-specify-a-situation) and [business contract](design.md#data-contracts), describe linked entities, ownership stakes, declarations, source facts and release dates. Author the per-revision evaluation references independently of evidence rendering. Keep fixture text and display names in English.
3. **Generate the two revisions.** Generate incidental identities once per seed and reuse them across records. Render the application, Globex's registry evidence and the later Acme extract. Preserve the earlier snapshot. Add the four JSON collections and the separate evaluation outputs.
4. **Implement the shared local readers.** Enforce case access and revision visibility before returning evidence or matching records. Reuse these readers for all scenario variants. Run the acceptance tests and correct implementation failures. Return any disputed expectation to the test subagent and resolve it against the agreed criterion.
5. **Return the work for independent verification.** The test subagent runs the CLI into fresh directories, compares the two seed-42 outputs with `diff -r`, and executes the suite. On a disposable copy, it makes the revision-2 extract visible in revision 1 and reruns G3 against that copy. G3 must fail on the leaked evidence and pass on the original dataset.

## Completion report

The implementing agent reports the changed files and the command to reproduce the Globex case. The test subagent reports a pass or fail for each of G1–G7 with a reproducible command, plus the observed failure for the deliberate leak. Include the acceptance suite in `pnpm test`. Completion requires a clean run against fresh output and successful detection of the leak.
