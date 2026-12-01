# KYC Investigation

## Application scaffold (KYC-02)

The [technology stack](docs/architecture/technical-stack.md) and the [workflow design](specs/kyc-investigation/design.md) define the workspace and API boundaries. The scaffold provides a React workspace shell and a NestJS API with a readiness endpoint. Case intake, investigation execution, and officer decisions are delivered in subsequent tasks.

The scaffold is ready when the workspace renders locally, the API returns HTTP 200 with `{"status":"ready"}`, and the root build, type checks, lint, and tests pass. The readiness endpoint checks that the HTTP application can serve requests.

### Local development

Use Node.js 26 LTS and pnpm 10.5.2.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the workspace at <http://localhost:5173>. In a separate terminal, check API readiness:

```sh
curl --fail-with-body --include http://127.0.0.1:3000/ready
```

### Verification

```sh
pnpm build
pnpm typecheck
pnpm lint
pnpm test
```

`pnpm test` runs the individual case-data checks, the business generator acceptance suite and the application tests.

## Synthetic business case

Generate the two Globex onboarding revisions with `pnpm generate:kyb --scenario corporate-owner --seed 42`. The CLI prints the dataset path under `data/kyb/generated/`. See the [generator guide](data/kyb/README.md) for scenario inputs, revision-scoped evidence reads and evaluator references.
