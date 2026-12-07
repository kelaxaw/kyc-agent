# Investigation workspace

Start the frontend with `pnpm --filter @kyc/web dev` and open `/applications`. The **Needs action** queue shows the three applications that need review in a deterministic 1,000-application demo. **All applications** includes the full set, and **Automation log** lists automated events. Search, sort and pagination are reflected in the URL.

Open **Globex LLC** from the queue to jump to the message that needs an officer's decision. **Agent chat** keeps one chronological thread for the case. Each report and citation identifies its evidence revision. Open a source from the message and close its preview to continue reading. **Company messages** has a separate recipient and draft. **Case history** links back to the original report or correspondence.

**Pass** and **Stop** require a second activation and call a local no-op. Confirming **Request documents** opens an editable company draft. The separate send action simulates delivery in memory. Reloading the app starts a fresh demo.

React Query reads from feature data interfaces bound in [DemoDataProviders.tsx](src/app/DemoDataProviders.tsx). A future service client can implement the same interfaces. The [frontend plan](../../specs/kyc-investigation/frontend-implementation-plan.md) records the investigation contract and identifies the collections that still need server contracts.

See [local development](../../README.md#local-development) for startup and verification commands. To generate another shadcn/ui component, run the CLI from this workspace:

```sh
pnpm exec shadcn add <component>
```
