# Individual KYC snapshot contract

The [JSON Schema](case-input.schema.json) describes the version 2 individual KYC snapshot. The [synthetic data generator task](../../specs/kyc-investigation/tasks.md#kyc-11-implement-the-synthetic-case-generator) covers repeatable scenario generation. The initial product milestone uses business onboarding and has a separate [input contract](../../specs/kyc-investigation/design.md#llm-input-json-contract).

## Fields and provenance

- A snapshot identifies its case, revision, review date, procedure, and policy. `subject.sourceId` references the material used to identify the applicant.
- Every material has a stable `id`, `type`, `origin`, and `fields`. Application, document, and registry values remain separate. Material IDs resolve within the selected case and revision.
- Identity OCR uses NeuroVision's `ocr.fields[]` with `title` and `value`. Keep vendor confidence and other optional fields when supplied by the source. Preserve a full name as received when separate verified name fields are unavailable. [OCR response example](https://neurovision.ru/raspoznavanie-dokumentov/pasporta/mrz/) · [AML request fields](https://neurovision.ru/en/docs/products/aml/api-and-integration/running-checks/)
- Store the document date separately from the review date. Keep residence, nationality, citizenship, and document issuer fields distinct. Omit unknown values and retain transaction amounts with currencies.
- `checks[]` contains outcomes supplied by a source, including the associated material ID. An empty array means the snapshot carries no check results.

## Local reader

Set `KYC_CASE_DATA_DIR` to the directory containing generated individual cases. The reader expects `cases/<caseId>/1.json` and, where applicable, subsequent `<revision>.update.json` files. Optional registry responses live in `registries/<caseId>.json`. Officer evidence links use `review/sources.json`. The loader uses the existing [versioned policy text](policies.json).

```sh
KYC_CASE_DATA_DIR=/path/to/generated-data node data/kyc/read-case.mjs K001 2
node --test data/kyc/read-case.test.mjs
```

`readCaseInput` assembles the chosen revision and loads registry material only after an explicit lookup. `toAgentContext` projects the snapshot to permitted model fields. `resolveSource` opens provenance only for material visible in the requested revision. The application controls access to original files.
