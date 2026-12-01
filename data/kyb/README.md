# Synthetic business onboarding case

Generate the Globex LLC walkthrough from the repository root with Node.js 26 and pnpm. Each run creates a new dataset in `data/kyb/generated/seed-<seed>-<suffix>/`. Git ignores this directory.

```sh
pnpm generate:kyb --scenario corporate-owner --seed 42
```

The CLI prints the case ID and the full dataset path. To choose the directory yourself, pass `--out data/kyb/generated/my-run` or a path outside the checkout. The chosen directory must be new or empty.

The November 20 snapshot contains the application and Globex's registered shareholders. The November 25 snapshot retains that evidence and adds Acme's shareholder extract. Each snapshot includes the prepared prior-application and sanctions checks for its review date. The seed controls incidental identities and identifiers.

| Dataset path | Consumer |
| --- | --- |
| `cases/<caseId>/<revision>.json` | The worker opens a cumulative snapshot conforming to the [business schema](case-input.schema.json). |
| `sources/{registry,applications,sanctions,publications}.json` | The local readers filter the shared source records by case, release revision, source date and lookup. |
| `eval/<caseId>/<revision>.json` | The evaluator compares findings and evidence citations with the independently authored expectations. |

## Reading evidence

Import the following functions from [readers.mjs](readers.mjs). Pass a context object with the dataset directory as `root`, the printed `caseId` and an integer `revision`.

```js
const { subject } = await readCase(context);
const { records } = await lookupCompany(context, subject.jurisdiction, subject.registrationNumber);
const application = await readEvidence(context, subject.sourceId);
```

The other operations are `findPriorApplications(context, jurisdiction, registrationNumber)`, `screenParty(context, { name, aliases })` and `searchPublications(context, query)`. Aliases are optional. Each lookup returns a source name, an outcome of `success` or `unavailable`, and a records array. A successful empty array means the search found no candidates. A sanctions candidate includes the list's evidence ID and identifying fields for review. Use the scoped readers to supply evidence to the investigator. The dataset directory also holds later revisions and evaluator-only information.

## Scenario variants

Copy the [scenario definition](scenarios/corporate-owner.json) to a JSON file and pass its path to `--scenario`. Use private entity and material keys to link ownership, declarations and source facts. A material enters the case on the first revision whose `add` list names it. Each revision's `expected` field contains the evaluator's conclusions. Evidence citations use material keys in the definition and resolve to public evidence IDs in the output.

For early disclosure, move the extract to the first release, remove the second revision and update the intake expectations. To simulate a watchlist namesake, define a separate person with the same name and a distinct birth date, then add a dated entry for that person to `sources.sanctions`. To simulate an outage, add the source name to that revision's `unavailableSources`.

Run `pnpm test` for the acceptance suite or `node data/kyb/test/verify-leak.mjs` to run G3 before and after inserting the later extract into a disposable copy of the intake snapshot.
