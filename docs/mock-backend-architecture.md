# Browser Mock Backend Architecture

> **Status:** proposed design. This document defines an implementation to be built later; it does not change the running application.

## 1. Scope and constraints

The goal is a realistic, browser-only mock backend for the Basis SPA. It should let every existing screen exercise successful, loading, validation, empty, failure, and permission states without a server, a proxy, or a new runtime dependency.

The mock must satisfy these constraints:

- **MSW is the only HTTP boundary.** It runs as a service worker in development and intercepts the app's normal axios and `EventSource` traffic. The app keeps calling its existing API modules.
- **Existing contracts are the source of truth.** URLs, trailing slashes, HTTP methods, raw snake_case payloads, pagination envelopes, multipart uploads, Blob downloads, status codes, and SSE event names/payloads stay unchanged.
- **No separate backend process.** The mock runs in the same browser tab as the app. There is no database server, proxy, or production mock endpoint.
- **No new dependencies.** Use the installed `msw`, `zod`, React, and browser APIs (Web Locks, BroadcastChannel, Web Crypto, Service Workers). Do not introduce faker, date, or state-management libraries.
- **Mock concerns stay isolated.** Only a small, disabled-in-production bootstrap import and a development-only controls host belong outside the mock module. Existing API clients, query hooks, auth stores, and route guards are not changed to accommodate the mock.
- **Persistence is deliberately local and non-secure.** `localStorage` is suitable for demo state, not credentials or real financial data. All fixtures are synthetic.

### Contract baseline

The implementation must follow these existing files rather than introducing a parallel API vocabulary:

- `app/lib/constants/api.ts` and the inline URLs in `app/api/bank-statements.ts` are the endpoint catalog.
- `app/api/client.ts` and `app/api/admin-client.ts` define trailing-slash behavior, bearer injection, refresh-on-401, and the two separate authentication realms.
- `app/lib/use-event-stream.ts` defines the SSE ticket flow, all consumed event names, payloads, and cache invalidation effects.
- The `app/api/*` modules define what is raw transport shape versus what is mapped for UI use. For example, statement handlers must return the raw `uploaded` / `extracted` / `normalized` / `approved` model with `is_processing`, `failure_reason`, and `failed_phase`; they must not return the UI's derived `BankStatement`.
- Existing request/response types and runtime Zod schemas under `app/types` are reused where possible. The strict investment schemas are not loosened.
- `package.json` already contains MSW and configures `public` as the worker directory. `public/mockServiceWorker.js` already exists. **Do not run `msw init` or regenerate/overwrite that file as part of this work.**

## 2. Architecture at a glance

```text
React routes and components
        │
        ▼
TanStack Query hooks ──► existing app/api/* functions ──► axios instances
                                                    │
                                                    ▼
                                           MSW service worker
                                                    │
                        ┌───────────────────────────┴───────────────────────────┐
                        ▼                                                       ▼
               HTTP handlers (MSW)                                    SSE handler (MSW)
             parse, auth, validate, map                            ticket validation
                        │                                                       │
                        ▼                                                       │
                  Application/domain services ◄──── persisted jobs/timers       │
                        │                                                       │
                        ▼                                                       │
              Unit-of-work transaction ──► storage adapter ──► localStorage      │
                        │                                                       │
                        └── post-commit domain events ──► event hub ───────────┘
                                                              │
                                                              └── BroadcastChannel (other tabs)
```

The important boundary is that **handlers translate HTTP; services decide what is true; the persistence layer stores it.** The mock never imports `QueryClient`, Zustand stores, route components, or existing `app/api/*` service functions. Its only coupling to the app is the wire contract and shared type/schema definitions.

### Key architectural decisions

| Decision                                                      | Why                                                                                                                                                             |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One versioned mock database with transactional writes         | Cross-feature data stays consistent; a failed mutation cannot leave a statement approved but no transactions created.                                           |
| Normalized records plus derived read models                   | Dashboard, budget progress, analytics, account balances, and valuations cannot disagree with transactions.                                                      |
| Explicit wire mappers per endpoint                            | The API has deliberate exceptions that a global snake_case/camelCase converter would break.                                                                     |
| Domain services independent of MSW and React                  | Rules can be reasoned about and reused by the job runner or future tests.                                                                                       |
| Persisted jobs and a post-commit event hub                    | Uploads, bank sync, and chat replies survive reloads without leaving entities stuck in "processing"; SSE only announces committed facts.                        |
| Two authentication realms with a mock-only refresh-cookie jar | User and admin sessions behave like the real clients, including refresh rotation, without exposing refresh credentials to app code.                             |
| No direct query-cache integration                             | The mock behaves like a backend. If an event or response does not give the UI enough information to refresh, that is a contract issue to see and fix, not hide. |
| Browser-only coverage is explicit                             | Browser MSW cannot run React Router server loaders/actions. Current routes have none; future SSR routes need a separate policy.                                 |

## 3. Proposed file layout

All implementation lives under `app/mocks` except the guarded client bootstrap and the worker file that already exists.

```text
app/mocks/
  index.ts                    # starts mocks and reports readiness/failure
  bootstrap.ts                # dev-only orchestration and app integration seam
  config.ts                   # enable flag, base URL derivation, latency/fault defaults

  browser/
    server.ts                 # worker.start, lifecycle, update/error handling
    base-url.ts               # resolves relative/absolute VITE_API_BASE_URL
    transport.ts              # URL helpers, JSON/form parsing, response builders
    cors.ts                   # preflight and response headers for cross-origin bases
    sse.ts                    # MSW SSE handler and connection cleanup
    errors.ts                 # HTTP error types and wire error formatting
    handlers.ts               # registers domain handlers, fallback, ordering

  contracts/
    common.ts                 # envelopes, query coercion, shared field errors
    auth.ts                   # request schemas and raw response shapes
    profile.ts
    finance.ts                # accounts, categories, transactions
    statements.ts
    budget.ts
    analytics.ts
    investments.ts
    chat.ts                   # raw messages/widgets, widget schema dispatch
    admin.ts
    wrappers.ts               # explicit raw -> wire mapping helpers

  handlers/
    auth.ts                   # end-user auth, admin auth, bank login
    profile.ts                # profile, preferences, consent, export
    accounts.ts
    transactions.ts
    categories.ts
    statements.ts
    dashboard.ts
    budget.ts
    analytics.ts
    investments.ts
    chat.ts
    feedback.ts
    issues.ts
    admin.ts                  # products, categories, templates, feedback, issues
    events.ts                 # ticket minting + SSE stream
    fallback.ts               # unmatched API requests

  domain/
    shared/
      context.ts              # actor, clock, ids, event collection, generation
      errors.ts               # validation, conflict, forbidden, not-found, storage
      money.ts                # minor units and currency conversion
      decimal.ts              # exact scaled quantities/prices for investments
      dates.ts                # UTC timestamps and date-only helpers
      ids.ts
      events.ts               # typed domain event catalog
      jobs.ts                 # job definitions and scheduling interfaces
    auth/                     # users, admins, sessions, tokens, tickets
    profile/
    finance/                  # accounts, ledger, categories, ownership rules
    statements/               # pipeline state machine and approval
    budgeting/
    analytics/                # detectors and read models
    investments/
    chat/                     # conversations, reply planner, widget builders
    admin/
    feedback/

  persistence/
    schema.ts                 # persisted collections and schema/seed versions
    database.ts               # load/save/validate/migrate the document
    transaction.ts            # lock, clone, commit/rollback, revision bump
    storage-adapter.ts        # local/session storage behind an interface
    migrations.ts
    recovery.ts               # corrupt/quota handling, backup key

  seed/
    index.ts                  # build a seed for a persona set and anchor date
    catalog.ts                # categories, instruments, prices, product catalog
    personas.ts               # users, admins, profiles, consent states
    finance.ts                # accounts, opening balances, transaction history
    statements.ts             # drafts, failures, approvals, OCR metadata
    budgets.ts
    investments.ts
    chat.ts
    admin.ts
    scenarios.ts              # named demo states used by reset/dev controls

  runtime/
    event-hub.ts              # in-tab fan-out + cross-tab relay/replay support
    job-runner.ts             # timers, startup reconciliation, cancellation
    clock.ts
    random.ts                 # seeded deterministic PRNG
    controls.ts               # latency, one-shot faults, reset, inspection API
    outbox.ts                 # verification/reset/bank-login messages for devtools

  devtools/
    mount.tsx                 # separate dev-only root; never part of product routes
    DemoControls.tsx
    commands.ts               # window.__basisMocks in development only
```

Directories may be grouped differently during implementation, but the dependency direction must remain: **handlers → contracts/domain → persistence interfaces**. Domain code must not import MSW, axios, React, Zustand, TanStack Query, or browser storage directly. Persistence must not know about HTTP status codes. Seed code must use the domain/schema definitions, not handler mocks.

## 4. Startup, gating, and URL handling

### Enablement and boot order

Mocks are enabled only when both conditions hold:

1. `import.meta.env.DEV` is true, and
2. an explicit flag such as `VITE_ENABLE_MOCKS=true` is set.

Absence of a real API URL is **not** sufficient to enable mocks; that would silently hide a misconfigured environment. Production builds cannot enable the feature even if the flag is present. The flag should be documented as a development setting rather than committed as a production default.

The guarded dynamic import happens at the single client bootstrap point, before React Router starts rendering or restoring sessions. Waiting until a React effect is too late: auth restoration and route queries can issue requests during startup. If the app uses React Router's default client entry, add a small custom entry that awaits mock readiness before hydrating. Production must not import the mock module at all, so Vite can eliminate it from the production graph.

Startup order:

1. Read configuration and derive the API origin/path from `VITE_API_BASE_URL` (falling back to the page origin, matching axios).
2. Load/migrate the mock database or create a seed.
3. Register all handlers and the API fallback.
4. Start the existing service worker and await readiness.
5. Resume persisted due jobs only after the runtime is ready.
6. Render/mount the app, then mount the isolated development controls host.

The bootstrap should expose an idempotent promise so repeated calls (for example after a hot update) do not register multiple workers or runners. If the worker cannot start, show a dedicated development diagnostic and **do not let the app proceed against the real backend**. A stale or incompatible generated worker is an environment error, not a reason to silently disable mocks.

Do not modify or regenerate `public/mockServiceWorker.js` as part of ordinary implementation. Verify its generated version against the installed MSW package; only update it deliberately if compatibility requires it, with the user's existing change preserved.

### Base URL and matching

`VITE_API_BASE_URL` can be a relative prefix (for example `/api`), empty, or an absolute URL with a path. Build one normalized description:

- API origin (same origin for relative values),
- optional base path,
- whether requests are cross-origin.

All handler paths are built from that description and the endpoint catalog, not hard-coded to one deployment. Trailing slashes remain part of the matched contract because the axios clients deliberately add them; the mock should not normalize away a client that forgot one. Query strings are parsed by the transport layer, not baked into routes.

For a relative or bare-origin base, never register a catch-all that can intercept app navigations, HTML, fonts, images, or static assets. For an API base with its own path (or a cross-origin API origin), the fallback can cover that namespace. For a bare-origin API, scope the fallback to the known API top-level path segments and only fetch/XHR-style requests. Unhandled API requests get a structured JSON response (for example 501) and a console message, so a missing handler is visible rather than reaching a real server or failing opaquely. Non-API requests are bypassed.

When the API is cross-origin:

- register `OPTIONS` preflight responses for the mocked methods;
- return the exact page origin in `Access-Control-Allow-Origin` (not `*`), allow credentials, allow the request headers used by the clients, and vary on origin;
- expose `Content-Disposition` for Blob downloads;
- put the same CORS headers on real responses and error responses.

The refresh-cookie simulation is not a real browser cookie, so CORS credential behavior and cookie domain behavior are handled explicitly by the mock transport described below.

### SSE

MSW v3 supports EventSource through its SSE handler. Register `GET <base>/events/stream/` with it rather than opening a real connection or changing the frontend to fetch streaming. The handler:

1. validates and atomically consumes the short-lived ticket from `POST /events/ticket`;
2. registers that connection with the event hub for the authenticated user;
3. forwards only the event names and payloads already consumed by `useEventStream`;
4. cleans up on close/abort, logout, session revocation, and reset.

Invalid/expired tickets close or error the stream without subscribing; the frontend's existing reconnect logic will mint a fresh ticket. Every stream is independent. Event payloads are serialized from committed records, never from an in-progress transaction.

The current SSE event catalog is `chat_token`, `chat_tool_status`, `chat_agent_selected`, `chat_message`, `chat_error`, `statement_status`, `transaction_synced`, and `anomaly_detected`. The mock must not invent new event names to make its internal bookkeeping easier.

## 5. Persistence and data consistency

### One authoritative database

Use one namespaced, versioned document in `localStorage`, for example `basis.mock.db.v1`, containing normalized collections: principals and sessions, profiles/preferences/consents, accounts, categories, transactions, statements and statement rows, budgets/goals, instruments/prices, scenarios/holdings, conversations/messages/jobs, products, feedback, issues, and admin data. Relationships use stable IDs and explicit ownership fields.

Store derived values only when they are genuinely state (for example an acknowledged anomaly or an immutable saved plan snapshot). Do not store a second copy of account balances, dashboard totals, budget progress, or analytics summaries. Those are read models computed from the canonical records.

Consistency rules:

- **Ownership is part of every query.** User-owned records are filtered by the authenticated user. Accessing another user's record behaves as not found. Admin endpoints use the admin principal and its separate permissions, not the user's role.
- **Money is exact.** Persist cash amounts in integer minor units per currency and convert at the wire boundary according to the current contract (decimal strings where DRF uses them, numbers where the frontend expects them). Chart and budget arithmetic never uses accumulated floating-point deltas. Investment quantities and prices use the exact scaled-decimal strategy in `domain/shared/decimal.ts`; one rounding policy is used for cost basis, allocations, and valuation.
- **One balance rule.** Accounts hold an internal opening balance plus posted transactions. `current_balance` is derived from that ledger. Creating, editing, deleting, bulk deleting, importing, or approving transactions updates the same ledger; no endpoint writes an independent balance.
- **Categories are coherent by name and identity.** Internally categories have IDs so references and permissions are stable, while contracts expose category names. Renaming a category updates dependent transactions, budgets, and drafts atomically (or is rejected with a conflict if the real contract forbids it). Deleting an in-use category is refused rather than orphaning records.
- **Statement approval is one transaction.** Checking the review state, checking duplicates, creating ledger transactions, updating the statement to `approved`, resolving the account, and enqueueing related jobs/events either all commit or none do. Approval is idempotent; retries must not create the posted rows twice.
- **Cross-domain consequences are explicit services.** Examples: approving a statement creates transactions and account changes; a scenario purchase updates allocation state and holdings; an admin product change affects future product-card widgets; feedback and issue submissions appear in the respective admin lists. These operations run through application services in one unit of work, not by one handler calling another handler.
- **Timestamps and IDs are allocated centrally.** IDs are UUIDs; timestamps are UTC ISO strings unless the endpoint contract is date-only. Seed generation uses an anchor date so demo charts stay current and can be reproduced; tests can inject a fixed clock.

### Read models

The following are computed from the same source data so different screens cannot disagree:

| Read model                                                                  | Computed from                                                                                                               |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Account balances, dashboard totals, spending/income summaries               | Accounts' opening balances + posted transactions, budgets/goals as appropriate                                              |
| Budget progress, history, savings progress                                  | Budget configuration, categories, goals, and transactions                                                                   |
| Monthly summaries, category breakdown, recurring charges, spending insights | Posted transactions and categories                                                                                          |
| Anomaly list                                                                | Persisted anomaly state plus the detector results derived from transactions; suppressed/acknowledged state remains explicit |
| Holding valuation and totals                                                | Holdings, purchases, and the shared instrument/price catalog                                                                |
| Statement review rows                                                       | Persisted statement draft rows until approval; committed ledger transactions after approval                                 |

A change must list its consequences in the service that performs it. On commit, the database revision increments and a typed set of domain events is available to the runtime. Events are dispatched only after the write succeeds. Read models do not need separate persistence, so a reset, migration, or direct fix cannot leave stale aggregates behind.

### Transactions, locks, and cross-tab behavior

`localStorage` is synchronous but read-modify-write is not atomic across tabs. Every mutation runs through a unit-of-work helper that:

1. acquires a Web Lock for the mock database (single-flight within and across tabs);
2. reads the current document, validates its version and generation;
3. clones it, applies the domain command, and validates invariants;
4. writes the new document and increments the revision;
5. releases the lock, then publishes post-commit events.

A thrown domain error or failed write discards the draft; no partial state is visible. Reads may use the current committed document without a write lock. This matches the app's existing Web Locks usage for refresh rotation. The fallback for browsers without Web Locks must be documented as best-effort in one tab only.

Other tabs need to know that the "server" changed. After commit, the event hub publishes locally and over `BroadcastChannel` (with a `storage` event fallback). Peer tabs forward relevant events into their own SSE connections and mark their connections current. Reset and schema replacement also broadcast, so tabs do not keep stale tokens or timers against a replaced generation. This is transport-level synchronization, not direct manipulation of another tab's QueryClient.

### Persisted jobs and state machines

Work that the real backend performs asynchronously is represented by persisted jobs with an ID, owner, kind, stage, due time, input, attempt count, and terminal result. The in-tab runner uses timers only as wake-ups; due-time checks and startup reconciliation make it safe after reloads. A job created in the same unit of work as its entity commits atomically.

Job handlers are idempotent and check the database generation before writing. Reset, logout-all where applicable, and database replacement cancel or invalidate obsolete work so an old timeout cannot resurrect data.

Key state machines:

- **Statement pipeline.** Raw stages are `uploaded → extracted → normalized → approved`. Failure is represented by `failure_reason` and `failed_phase` without inventing a fifth raw stage, matching the frontend mapper. Upload validates type/size and stores metadata plus a content digest, not file bytes. Extraction creates OCR metadata and draft rows; normalization makes them reviewable; approval commits rows. PATCH retry follows the real cascade semantics, and invalid transitions return the documented 422 error codes. OCR result is 404 until extraction and the download endpoint synthesizes deterministic Blob content from stored metadata.
- **Chat turn.** Sending a message persists the user message and a pending assistant job and returns the accepted message (202) without waiting for the reply. The job advances tool/agent stages and emits the existing live events, then atomically persists the final assistant message and emits `chat_message`. A failed job persists a failure outcome and emits `chat_error`. Reconnecting can replay a not-yet-acknowledged terminal event using its original ID; final state is always recoverable from the messages endpoint, so delivery is at-least-once at the mock boundary and deduplicated by existing IDs.
- **Bank sync/login.** The callback simulates the bank handoff, creates/links synthetic accounts and transactions through normal services, and finishes with the same synchronization events the app already listens for. No external bank or network call is made.

### Storage lifecycle and failure behavior

- Keep schema version, seed version, seed anchor, and generation in the document. Shape changes use explicit migrations. A new seed version does not silently overwrite a user's modified demo state; the controls panel can offer "load new seed."
- If the document is corrupt or an unsupported migration is encountered, preserve the old value under a backup key when possible, start from a clean seed, and show a visible development notice. Never start with a partially parsed database.
- Catch quota/write failures. The in-memory draft is discarded, the previous document remains intact, and the API returns a structured error that the existing error toast can display (for example a 507 with a `detail` explaining how to reset). The dev panel shows approximate usage and warns before the typical localStorage limit.
- Do not persist uploaded file bytes, image data, or generated OCR artifacts. Persist their metadata and content digest; generate downloadable content on demand. Seed and chat fixtures should remain comfortably small.
- Seed data is deterministic for a given seed version and anchor date. A reset establishes a new anchor if desired, but generated records use the same rules and relationships.

## 6. Authentication, roles, and consent

### Separate realms

End-user and admin authentication are independent, matching `apiClient` and `adminApiClient`:

- separate principals, access-token records, sessions, refresh state, logout endpoints, and token validation;
- an admin token is rejected on user endpoints and vice versa;
- SSE tickets belong to the user realm only;
- admin roles are `reviewer` and `super_admin`. Reviewers can read the administration surfaces but writes return 403; super admins can perform writes. The service enforces this even if a route guard is bypassed.

Passwords in the fixtures are demo credentials only and are stored in a clearly non-production form (hashed or simply fixture-matched; this is not a security boundary). Never use them as real secrets.

### Access and refresh behavior

Access tokens are opaque mock tokens with short lifetimes, bound to a session and realm. The frontend keeps them only in memory. The mock stores only what it needs to validate them (for example a digest and session binding) and validates expiry, realm, principal, and revocation on every protected request.

The frontend never reads the refresh cookie. Do not emulate it with `document.cookie`, and never return a refresh token in a response body. Instead:

- the transport adapter keeps a mock-only **cookie jar** in private persistence, keyed by API origin and realm;
- the auth service creates a session with a refresh credential (storing its digest) and tells the transport adapter to place the raw credential in the jar, analogous to `Set-Cookie`;
- refresh requests receive the jar value only when credentials would be included, rotate the credential in the session record and the jar, and return a new access token;
- logout clears the current realm's jar entry and revokes that session; logout-all revokes other sessions while preserving the caller's session; admin logout is separate.

This gives the correct user-visible semantics: reload loses the access token and restores via refresh; parallel refresh is serialized by the existing Web Locks and by the mock write lock; a missing, revoked, or superseded refresh credential yields 401. The app's interceptors must still be able to distinguish a real 401 from a simulated network failure, so fault controls use `HttpResponse.error()` for network faults and reserved status codes for session faults.

A simulated expired/invalid access token returns 401 and lets the existing client try refresh. An invalid refresh or revoked session returns 401 without refreshing, allowing the existing session-expired UI to appear. Admin refresh/auth failures stay within the admin store.

### Consent and profile gates

Preserve the distinction between `terms_of_service` (a frontend profile-completion redirect) and `data_processing` (an endpoint policy that can reject protected operations). Consent state is part of the user's profile/consent records. Revocation updates that state and affects subsequent protected requests according to the existing contract; it does not silently delete financial history unless the real API does. Seed personas cover complete, missing-terms, revoked-data-processing, and unverified-email cases so the existing guards can be exercised.

Email verification, password reset, and bank-login initiation do not contact external systems. They write messages to the mock outbox (visible only in the dev controls), and the corresponding confirm/callback endpoints validate the issued token or simulated bank consent. This lets the existing screens complete their flows without bypassing them.

## 7. Wire contracts, validation, errors, and loading

### Raw contracts, not UI models

Each handler owns an explicit adapter between domain models and the exact wire shape:

- snake_case request/response fields, mixed response envelopes, bare arrays, query parameter names, and nullability match the current API modules.
- The statement pipeline returns raw pipeline fields and lets the existing mapper derive UI status. Mixed pagination shapes such as `count/results` and `items/total`, and bare-array-or-envelope list endpoints where the client accepts both, are preserved.
- Special endpoints keep their actual mechanics: substatus retry is a PATCH of the statement, approval is POST to `/statements/{id}/transactions` with positional rows, duplicate commits skip with the documented fields, OCR uses 404 as "not ready", and Blob endpoints return Blob bodies with the right content type and filename header.
- Use the endpoint constants and type-only imports from `app/types` to prevent drift. Share the strict Zod schemas for investment payloads and holdings. Do not import frontend API mapping functions into mock handlers, because that would make the mock agree with a bug in the client mapper rather than test the wire contract.

### Validation and response checks

Validate route parameters, query strings, JSON bodies, and multipart form data at the transport boundary with lightweight Zod schemas derived from the existing request types. Reject invalid input before a domain write. Unknown fields should follow the behavior of the existing forms/API rather than being silently coerced into different meaning.

For important output shapes, especially the investment schemas and chat widgets, validate the outgoing payload against the same runtime schema. An invalid mock output is a development bug: log it and return a clear 500 rather than sending malformed data that causes a confusing render error. TypeScript `satisfies` checks provide compile-time coverage for the remaining raw response interfaces.

Widget generation uses a single widget registry and builders backed by canonical data: spending breakdowns and transaction lists come from the ledger, savings/allocation sliders use budget/goal/scenario state, product cards use the admin product catalog, and investment plans use the strict scenario schema. In particular, allocation payloads use `percentage` and must satisfy `InvestmentPlanPayloadSchema` before persistence or emission.

### Error taxonomy

Use a small shared error builder that outputs shapes the existing frontend can read (`detail`, `message`, DRF-style field arrays, and documented `error.code` values), with consistent status semantics:

- 400 for malformed input and field validation;
- 401 for missing/expired access tokens and invalid credentials;
- 403 for authenticated but disallowed actions, including reviewer admin writes;
- 404 for missing resources and resources outside the actor's ownership;
- 409 for uniqueness/conflict cases (email in use, duplicate uploaded artifact, in-use category where applicable);
- 422 for domain state conflicts, including the statement transition error codes;
- 429 with `Retry-After` only when a latency/throttle scenario is explicitly selected;
- 500 for unexpected mock bugs and selected injected server failures;
- 501 for an unmapped API route, so contract gaps are loud.

`HttpResponse.error()` is reserved for network-failure scenarios because the axios refresh logic deliberately does not sign out on network errors. The mock must not use a generic 401 for storage failures or timeouts.

### Loading and async realism

Loading states come from the same responses the real app expects: modest asynchronous delay, real validation, and genuinely pending server-side jobs. Do not add response fields such as `isLoading` or special headers to drive UI state. Default latency should be short enough for demos but long enough to see skeletons, and can be changed in dev controls. Statement processing and chat generation use the persisted job runner, with configurable stages and durations. One-shot fault controls can force a validation error, server error, network error, or session expiry for a chosen operation; these interventions live in runtime control state, are cleared by reset, and never become part of the persisted demo data.

## 8. Domain coverage and ownership

Handlers are organized by API domain, while cross-domain rules live in services.

| Area                       | Endpoints / records                                                                                                                            | Important responsibilities                                                                                                                                                             |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth/admin auth            | `/auth/*` (signup, login, refresh, logout, logout-all, verify, reset, bank initiate/callback), `/admin/auth/*`                                 | Two realms, token expiry, cookie jar, single-use tickets, outbox tokens, role claims.                                                                                                  |
| Profile                    | `/users/me`, consent, preferences, export                                                                                                      | Profile gates, consent state, preferences, deterministic data-export Blob.                                                                                                             |
| Finance                    | `/accounts`, `/transactions`, bulk deletes, `/categories`                                                                                      | Ownership, ledger, account balance derivation, sync-source restrictions (synced transactions/accounts are read-only where the real API rejects edits), category integrity.             |
| Statements                 | `/statements`, upload, detail/delete/bulk delete, PATCH retry, approve transactions, OCR result/download                                       | Multipart single `file`, duplicate detection via digest, pipeline and failure state, atomic approval, OCR 404 semantics, Blob artifacts.                                               |
| Budget/dashboard/analytics | `/budget`, starter templates, history/progress/savings, `/goal`, `/dashboard`, `/dashboard/goal`, `/analytics/*`, anomalies, recurring charges | Read models over the ledger; idempotent detector-created anomalies; filter/period behavior and account scoping matching the current APIs.                                              |
| Investments                | scenarios, allocations/purchase, instruments, holdings, valuation                                                                              | Strict Zod payloads, shared price catalog, exact decimals, allocation state transitions, holdings and valuation derived consistently.                                                  |
| Chat                       | conversations, messages, widget update                                                                                                         | Persist 202 turn, deterministic intent planner/tool stages, exact widget types, thinking/suggestions/references, replay-safe terminal events, validation failures become `chat_error`. |
| Feedback/issues            | user submission/list, admin review                                                                                                             | User submissions appear to admins; status changes remain coherent; reviewers are read-only.                                                                                            |
| Admin                      | categories, products, feedback, onboarding templates, issues                                                                                   | Global catalog changes affect future user-facing reads/widgets; deletion/rename respects references; role checks are enforced server-side.                                             |
| Events                     | `/events/ticket`, SSE stream                                                                                                                   | Ticket issuance/consumption, per-user subscriptions, post-commit delivery, cross-tab fan-out, cleanup.                                                                                 |

A feature is complete only when its cross-feature consequences are covered. For example, adding transaction CRUD is not complete until account balances, dashboard, budget progress, analytics, and anomaly inputs reflect it; adding admin product editing is not complete until chat product cards use the same catalog; adding statement approval is not complete until the ledger and all derived views update in the same commit.

## 9. Seed data, reset, and developer controls

Provide named personas rather than one overloaded fixture: a rich, fully onboarded user with accounts across institutions, months of transactions, budgets, goals, scenarios/holdings, chat history, and statements in multiple pipeline states; a sparse/new user for onboarding and empty states; a user with incomplete consent/verification; and separate reviewer and super-admin accounts. The catalog seed includes categories, instruments and prices, products, and onboarding templates. Seed scenarios should include successful, processing, failed, retryable, normalized, and approved statements without placing impossible combinations in one account.

All personas use synthetic names, merchants, account numbers, and identifiers. The dev controls display or copy demo credentials rather than hard-coding credentials into product screens.

Reset is an explicit operation, available from the development controls and a dev-only command handle. It must:

1. acquire the database lock and increment the generation;
2. cancel timers, invalidate in-flight job/request writes, clear tickets, sessions, cookie jars, and transient fault controls;
3. replace the database with the chosen seed and version;
4. publish a reset signal to other tabs so they clear runtime state and reload;
5. reload the initiating tab so QueryClient, Zustand stores, and in-memory access tokens start clean.

Reloading is intentional: trying to keep the current SPA state after replacing all server data invites stale caches and tokens. Resetting also provides a reliable recovery path after schema changes or quota errors.

The dev controls are a separate, lazily mounted development root, not a product route. They expose reset/seed selection, persona credentials, latency profile, one-shot fault injection, storage/revision status, pending jobs, the outbox, and a read-only snapshot summary. `window.__basisMocks` mirrors the safe inspection/reset operations in development. The production build contains none of this.

## 10. React Router server loaders and actions

**Browser MSW cannot intercept React Router server-side `loader` or `action` functions.** A service worker runs in the browser and only sees network requests made after it is registered. In SSR, server loaders/actions execute in the server runtime (or during prerendering) before client JavaScript, the worker, and the mock database exist. The response may arrive as document HTML/data containing hydration data already computed on the server. Intercepting the HTTP request with the worker would not execute the route's server code, and returning synthetic HTML would not reproduce router data, redirects, headers, form actions, or hydration. Forms that submit without client JavaScript are also outside the mock's control. `clientLoader`/`clientAction` are different, but only if they actually execute in the browser after bootstrap; do not assume they cover initial SSR data needs without verifying the route's hydration behavior.

The current repository is safely within scope: `react-router.config.ts` has `ssr: false`, and no route module exports `loader`, `action`, `clientLoader`, or `clientAction`. Data is fetched by TanStack Query through the existing browser API clients. That is why browser MSW covers all current feature traffic. Prerender/build-time fetches, if added, are also not interceptable.

Policy for future routes:

1. **Default rule: keep data fetching in the browser path covered by MSW.** Route components use the existing query/service layer. Keep server loaders/actions out of routes that depend on mock data. A loader may still exist for concerns that do not call the API, but it must not silently expect mock behavior.
2. **If a route needs SSR data, do not pretend browser MSW covers it.** Either accept that the route is excluded from mock mode and needs a real API, or move that data requirement to a browser-side data path after hydration. Do not add a second browser-looking fetch in an effect merely to work around a server loader; that duplicates request logic and produces a hydration flash.
3. **A future server-data mock is a separate project.** It would require MSW's Node/server interceptor plus server-side persistence and shared seed logic, because server code cannot read the browser's `localStorage`. Do not add that complexity now, and do not feed server code from browser storage. If SSR is enabled later, make the limitation an explicit startup/diagnostic decision rather than discovering missing data at runtime.

This boundary also means build checks and production SSR must never depend on mock fixtures. The architecture's domain layer is transport-agnostic, so a future Node adapter could reuse its rules, but the persistence adapter and cookie jar would have to be implemented for that environment.

## 11. Implementation sequence

Build vertically enough to prove each layer, and finish each phase before relying on the next one.

1. **Runtime shell and contract-safe transport.**
   Add the gate, client-entry bootstrap seam, base-URL resolution, handler registration, API fallback, error builders, CORS support, and a single probe endpoint. Confirm the worker starts before the app, non-API requests pass through, unmatched API requests fail visibly, and production excludes the mock graph. Use the existing worker without overwriting it.

2. **Database, seed skeleton, and reset.**
   Implement schema/versioning, storage adapter, lock-based unit of work, corruption/quota handling, a minimal deterministic seed, reset with generation invalidation, BroadcastChannel reset notification, and the separate dev controls shell. Prove that failed writes roll back and reload/reset recover cleanly.

3. **Authentication and profile.**
   Implement both realms, opaque access tokens, mock refresh-cookie jar, password flows, outbox, consent/preferences/profile export, seeded personas, admin roles, and 401/403 behavior. The app should sign in, restore after reload, refresh in parallel, log out, revoke sessions, complete verification/reset simulations, and reach every existing guard state.

4. **Finance core.**
   Implement categories, accounts, transactions, bulk deletes, ownership, source restrictions, and the single ledger balance rule. Wire validation and error shapes. Verify all CRUD paths and that derived balance calculations agree after edits and deletes.

5. **Statements and the job runner.**
   Implement upload metadata, duplicate detection, persisted jobs, pipeline transitions, failures/retry, OCR result/artifact, approval transaction, and events. Test reload during processing, invalid transitions, duplicate approval, and Blob downloads. This establishes the pattern for asynchronous work used by bank sync and chat.

6. **Derived financial views.**
   Implement dashboard, budget/goal/templates/history/progress, analytics summaries, recurring charges, insights, and anomaly detection/state. Build them on the existing ledger and budget records, not new parallel fixtures. Check that one transaction mutation is reflected consistently everywhere.

7. **Investments.**
   Implement the shared instrument/price catalog, scenario CRUD and Zod validation, allocation state transitions, purchases, holdings, and valuation. Use exact decimal rules and verify plan-to-holding consistency, including refresh/unavailable quote states.

8. **Chat and SSE.**
   Implement conversation/message CRUD, widget update persistence, the deterministic reply planner, tool/agent streaming, persisted chat jobs, ticket issuance/consumption, event hub fan-out, reconnect/replay behavior, and widget schema checks. Exercise all six widget types and error, stop/reload, and cross-tab cases.

9. **Admin and shared catalogs.**
   Implement admin products, category management, feedback, onboarding templates, and issues, including reviewer read-only behavior. Connect user submissions and chat product cards to the same records. Verify renames/deletes respect references and admin changes appear in user-facing reads.

10. **Hardening and completeness pass.**
    Add remaining edge cases and fault scenarios, storage/size diagnostics, contract smoke checks through the real `app/api` functions (without requiring a new test framework), latency tuning, and documentation of demo credentials/controls. Walk every route and action in the frontend audit; mark each covered or explicitly excluded, especially anything that would require server-side loaders/actions. Confirm no mock import reaches production and that no existing user/untracked file, including the MSW worker, was unintentionally changed.

## 12. Guardrails for implementation

- Keep the mock behind the explicit development gate; never ship it as a fallback for an unset API URL.
- Do not couple domain rules to MSW, React, query caches, or storage APIs.
- Do not add a handler that mutates collections directly; every write goes through a unit of work and records its cross-domain consequences.
- Do not create fixture duplicates for derived data.
- Do not change the frontend's API contracts, query keys, auth semantics, or event payloads to make mocking easier. If a contract is ambiguous, mirror the current client and note the ambiguity rather than inventing a new shape.
- Do not put refresh credentials in responses or `document.cookie`; treat the mock cookie jar as transport-private.
- Do not simulate network failures with 401, and do not depend on timers alone for durable work.
- Do not intercept application navigations or assets when the API base is the page origin.
- Do not claim coverage for future server loaders/actions; they require a different runtime and are explicitly outside this architecture.
