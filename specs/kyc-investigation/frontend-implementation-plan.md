# Frontend delivery by page

The [investigation workspace](tasks.md) covers the handoff from the applications queue to a retained case review, its two conversations, case history and officer actions. This iteration uses local data adapters.

## Task ownership

The orchestrator in this chat coordinates handoffs. Each subagent owns one planned slice.

| Task | Subagent | Handoff |
| --- | --- | --- |
| 1. Applications | `applications` | Pass the case, revision, selected finding and material to case review. Preserve the return row and queue filters. |
| 2. Case review | `case_review` | Resolve the finding and its sources in the selected revision. Provide that context to agent chat and evidence links. |
| 3. Agent chat | `agent_chat` | Keep one internal thread per case. Keep citations and reports tied to their evidence revisions. |
| 4. Company messages | `company_messages` | Open document requests as addressed drafts. Link received attachments to the correct case material. |
| 5. Case history | `case_history` | Link each event to its original message, material or investigation run. |
| 6. Officer actions | `case_actions` | Verify inline confirmation in the reviewed case and return to the same queue position. |

## 1. Applications page

**Owns** the applications route, its page entry and its feature. Set up React Router in `app/`. The page returns only `ApplicationsScreen`. That screen composes the applications table, queue filters, search, sorting, pagination and the automation log view.

**Done when** opening the workspace selects **Needs action**. Include cases requiring an officer, regardless of assignee. A row explains why the case needs attention and how long it has been waiting. Sort by longest waiting first. **All applications** supports lookup across the full list. **Automation log** shows events newest first. The work queue counts applications, even if an application has multiple events. Use **Back to Needs action** when returning from that view. Verify the empty queue, a search with no matches and a paginated collection.

**Handoff to task 2** The Globex row for the new Acme shareholder extract produces a navigable target identifying the case, revision, finding and material. Preserve the queue view, search, sort, page and return row. Verify the target in task 1 and the actual round trip in task 2.

### Queue styling and navigation

The queue uses Tailwind utilities for the workspace layout, controls, rows and pagination. Both Vite and shadcn/ui use `apps/web/src/tailwind.css`, which defines the shared tokens and utilities. Returning from a case preserves the original search, sort and page and restores focus through a ref on the selected row.

### Automation log at high volume

The current queue renders up to 25 rows per page, including three in the initial Needs action view. Keep the ordinary table for these views. If the automation log presents a long continuous list of events, use TanStack Virtual (`@tanstack/react-virtual`) inside the event list component to render the visible range and a small buffer. Add the dependency when that high-volume view is implemented.

## 2. Case review and evidence

The route opens the case's **Agent chat** at the message that triggered **Needs action**. The same thread includes the previous report, outgoing request and receipt of the new extract. The shell provides navigation to **Company messages** and **Case history**. It preserves the internal scroll position and draft across tab changes.

The Globex report links to the Acme extract and Globex registry record. Selecting either source opens its retained revision in a preview. Closing the preview returns focus to its opener. History links target the originating message or run. Returning to the queue restores the original row and filters.

## 3. Internal agent chat

The chat adapter returns a chronological list keyed by case. A turn carries its author, timestamp and content. Its optional structured parts render a report, source references or a link to company correspondence. A report carries its own title, summary, issue and citations. A revision and run identify the evidence behind a turn. Opening an older report preserves the rest of the conversation.

Both channels use the shadcn/ui Message Scroller. Internal messages use **Send to agent** and receive scripted demo replies. A pending or failed send stays attached to the originating case. Each channel owns its draft. TanStack Virtual remains reserved for the high-volume automation log scenario above.

## 4. Company messages

**Owns** `features/company-messages` in the **Company messages** tab. Keep the company thread, attachments, draft and send operation separate from agent chat. Entering from a document request opens a draft addressed to the applicant company.

**Done when** the officer sees the earlier request and Globex's reply, opens the attached extract in revision 2 and can distinguish a draft, pending delivery and failed delivery. **Send to Globex** names the recipient. Opening the tab, switching tabs or requesting help from the agent never sends a message. Keep simulated delivery explicit until a delivery service exists.

## 5. Case history

**Owns** `features/case-history` in the **Case history** tab. Compose the timeline, event rows and links to the relevant conversation, finding or material.

**Done when** the officer can trace the Globex request, incoming extract and updated finding in order, identify each actor and reopen the relevant item. Receipt of new evidence advances the case revision. Sending a request and rerunning an investigation on the same materials keep the existing revision.

## 6. Officer actions and end-to-end verification

**Owns** `features/case-actions` and the handoff to the company draft in task 4. Build one inline confirmation control on the existing shadcn/ui Button. Its labels describe the officer's intent in the current application.

| Initial label | Label after the first activation | Meaning and demo behavior on confirmation |
| --- | --- | --- |
| Pass | Confirm approval | The officer intends to approve this onboarding application. Invoke the no-op decision callback once. |
| Stop | Confirm hold | The officer intends to place the company's onboarding on temporary hold. Invoke the no-op decision callback once. |
| Request documents | Confirm draft | Open the local company-message draft for the missing documents and keep it editable. Delivery belongs to the separate Send to Globex action in task 4. The decision callback is a no-op. |

The first activation changes the label on the same button with a short transition and exposes Cancel. Keep focus on the button, respect reduced motion and require a fresh, deliberate activation after the confirmation label appears. A quick double-click or held Enter key counts as one intent. Cancel or Escape restores the initial label. Only one action can await confirmation. Switching case, reviewed run or revision clears the pending confirmation.

**Done when** a single click reveals the confirmation label. An intentional second activation invokes the stub once for the selected action and reviewed case, run and revision. The stub returns immediately. Leave the queue, recorded case status and history intact and make zero network requests for these actions. Confirming Request documents opens the local draft. Verify cancel, rapid repeat input, switching cases mid-confirmation and returning to the same queue position.

## Data boundary for the demo iteration

Implement the six slices in the web workspace using local asynchronous data adapters. Keep the API workspace and live services outside this iteration. Each feature calls its own React Query hooks. Bind the demo adapters at app setup. A future HTTP or generated OpenAPI client implements the same operations and maps wire responses there. Pages consume the same feature hooks in either configuration.

| UI operation | Available contract and planned behavior |
| --- | --- |
| Open a review | The documented investigation POST starts fresh runs and returns an array even for one revision. A saved baseline response has runId, caseId, revision, traceId and status per item. A completed item carries a report. A failed item identifies the failure stage. Select the matching case and revision and handle its status before rendering the report. Read a retained demo result when opening a review. Reserve starting a run for an explicit mutation. Treat historical score-export metadata as optional for display. [Investigation contract and baseline history](ownership-evaluation-plan.md) |
| Show ownership and evidence | Render the report's ownership entries using owner, relationship, percent and sourceIds. Show each missingEvidence request using company and documentType. Resolve citations against material IDs in the same case revision. For Globex revision 2, show Alice's indirect 60% with the company registry and Acme extract. A revision 1 request for Acme's extract exercises the unresolved state. [Snapshot and material contract](../../data/kyb/readers.d.mts) |
| List applications, read conversations and display history | The published investigation response supplies none of these collections. Define separate demo operations for them. Keep queue reasons, assignees, conversation recipients and history timestamps in their own demo records. Confirm their wire schemas when a backend contract becomes available. |

Use deterministic demo inputs with the agreed 1,000 applications and three requiring action. Keep generated snapshots and responses outside Git. Load retained synthetic materials by revision. Keep evaluator references out of the browser. Test the Globex path with both completed and failed investigation results, including a result array containing multiple revisions.

Use one QueryClientProvider for the workspace. Use useQuery for reads and useMutation for explicit actions. Queue keys include the filters, search, sorting and page. Review and material keys include case and revision. Conversation keys distinguish the internal and company channels. Scope demo writes and cache updates to their case and channel. Drafts and scroll position stay in UI state.

## Component and dependency plan

The web workspace already has React, Tailwind, the shadcn/ui Radix Nova configuration and the Card component. Task 1 adds `react-router` for navigation in declarative mode with BrowserRouter, and `@tanstack/react-query` for asynchronous data. Both conversations use the official `@shadcn/react/message-scroller` primitive. Their message, bubble and input compositions use the project theme and existing Button. [React Router for Vite](https://reactrouter.com/start/declarative/installation)

| Task | Reuse from shadcn/ui | Project-specific composition |
| --- | --- | --- |
| Applications | Table, Input and Button | Queue filters, application rows, pagination and links to the reason for review. |
| Agent conversation | Message Scroller, Message and Bubble for turns. Input Group for the text field and Send to agent action. | Internal conversation scoped to the case. Provide a deterministic demo reply through the feature adapter. [Radix Chat](https://ui.shadcn.com/docs/ai-elements/radix/chat) · [Prompt Input](https://ui.shadcn.com/docs/ai-elements/radix/prompt-input) |
| Evidence under a reply | Sources use shadcn/ui Button links inside the originating message. | Resolve a finding's sourceIds to retained material labels. Selecting a source opens its evidence preview at the cited revision. Show an unavailable state if the material cannot be resolved. [Radix Sources](https://ui.shadcn.com/docs/ai-elements/radix/sources) |
| Company correspondence | Reuse the message and input primitives. | Give company messages their own recipient, composer, draft and send action. Reuse the evidence-opening behavior for the received extract. |
| Officer actions | Button | Inline confirmation with action-specific labels, cancel and Tailwind transition and reduced-motion utilities. |

Use the visual compositions directly with the feature hooks. The demo needs neither an AI SDK chat transport nor a Next.js template. Add project components for case review, evidence navigation and the case history timeline as their pages are implemented. The shadcn/ui catalog describes these AI Elements as compositions of registry components. [AI Elements](https://ui.shadcn.com/docs/ai-elements)

## File and state ownership

Paths below are relative to `apps/web/src`. Create folders with their first implementation.

| Location | Responsibility |
| --- | --- |
| `App.tsx`, `app/` | Mount the providers and React Router route table. Map URLs to page entries and support deep links and browser Back. |
| `pages/` | Each page file imports one screen component and exports a page that returns only that component. |
| `features/applications/ApplicationsScreen.tsx`, `features/case-review/CaseScreen.tsx` | Compose feature components and call feature hooks. Route-aware hooks read and update URL parameters. |
| `features/<feature>/components/` | Render one part of a workflow, such as an applications table, evidence pane or recipient-specific composer. |
| `features/<feature>/hooks/` | Coordinate reads, user interactions and effects for that feature. For example, the case evidence hook handles switching between revision-scoped material reads. |
| `features/<feature>/state/` | Own related state transitions when several components share them. Keep agent and company drafts keyed by case and channel. Keep simple controls local to their component. |
| `features/<feature>/data/` | Adapt service responses or explicitly synthetic demo data to the feature. Keep fetching and fixture selection outside page components. |
| `components/ui/`, `components/` | Keep shadcn/ui primitives in the existing UI folder. Promote a project component to the shared folder once multiple features use the same behavior. |

When reviewing a page entry, its entire render body must be a single screen element without props or children. Place layouts, conditions, handlers, route parameters, query hooks and state in the screen, its child components or its feature hooks.

Keep queue filters, sort, pagination, case, revision, tab and selected evidence in the URL as applicable. Keep scroll restoration in navigation state and unsent message text in the workspace. Findings, materials, sent messages and recorded decisions belong to their data source. Derive filtered rows and counts from that source or its paginated response.

## Conventions for every handoff

- Write interface copy in English. Use the existing dependencies and shadcn/ui components.
- Check that JSX event props in new or edited components receive named handler references. Follow the [React event handler rules](../../docs/code-rules/frontend/react-event-handlers.md).
- Use `useRef` for DOM access in components and feature hooks, including queue-row focus restoration. Follow the [React DOM ref rules](../../docs/code-rules/frontend/react-dom-refs.md).
- Follow the [Tailwind styling rules](../../docs/code-rules/frontend/css-and-tailwind.md) for every page and component. Compose standard utilities in TSX. Register missing tokens or utilities in the shared Tailwind entry. Check each handoff for feature stylesheets, handwritten component classes and arbitrary style values in TSX.
- Keep generated snapshots, source responses and evaluation references outside Git. Use retained case materials for the UI. Use scenario definitions and generator code for reproducible demo inputs.
- Verify each implemented slice with `pnpm --filter @kyc/web typecheck`, `pnpm --filter @kyc/web test` and `pnpm --filter @kyc/web build`. Exercise its acceptance flow in the browser, including keyboard navigation. At handoff, identify any simulated integration.
