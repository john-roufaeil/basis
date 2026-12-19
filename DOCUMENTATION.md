# Basis — Frontend Architecture and Engineering Documentation

> An in-depth technical reference covering the architecture, internal systems, implementation decisions, and engineering principles behind the Basis frontend.

**Product:** Basis — Personal Finance Platform  
**Application:** React Single-Page Application  
**Primary language:** TypeScript  
**Styling:** Tailwind CSS v4 and DaisyUI v5  
**Routing:** React Router v8  
**Data management:** TanStack Query v5 and Zustand v5

---

# Table of Contents

1. [Introduction](#1-introduction)
2. [Product and Engineering Philosophy](#2-product-and-engineering-philosophy)
3. [Technology Stack](#3-technology-stack)
4. [Architecture Overview](#4-architecture-overview)
5. [Application Initialization and Routing](#5-application-initialization-and-routing)
6. [Component Architecture](#6-component-architecture)
7. [State Management](#7-state-management)
8. [API and HTTP Architecture](#8-api-and-http-architecture)
9. [Mock Backend with MSW](#9-mock-backend-with-msw)
10. [Authentication and Session Simulation](#10-authentication-and-session-simulation)
11. [Data Fetching and Synchronization](#11-data-fetching-and-synchronization)
12. [Forms and Validation](#12-forms-and-validation)
13. [Internationalization and RTL](#13-internationalization-and-rtl)
14. [Design System and Theming](#14-design-system-and-theming)
15. [Feature Architecture](#15-feature-architecture)
16. [AI Assistant Interface](#16-ai-assistant-interface)
17. [Performance and Rendering](#17-performance-and-rendering)
18. [Code Quality and Development Workflow](#18-code-quality-and-development-workflow)
19. [Project Structure](#19-project-structure)
20. [System Limitations](#20-system-limitations)
21. [Future Engineering Improvements](#21-future-engineering-improvements)

---

# 1. Introduction

Basis is a personal finance frontend that brings together financial dashboards, account management, transaction tracking, budgeting, bank statement interfaces, and an AI assistant experience.

It originated from the frontend of an academic financial-advisor project. The objective of Basis is to evolve that frontend into an independent product experience with its own identity, design system, and development environment.

This requires more than changing the application's visual appearance.

The frontend must be able to run independently of the original backend while preserving the separation between presentation, application logic, state management, and data access.

Basis therefore uses a simulated backend through Mock Service Worker (MSW).

The mock layer allows the frontend to continue making structured HTTP requests and receiving simulated responses without requiring a running production backend.

## 1.1 Project Objectives

The engineering objectives are:

- Make the frontend independently runnable.
- Preserve the application's major user journeys.
- Separate UI components from data-access implementation.
- Keep remote data and client-side state responsibilities distinct.
- Simulate backend interactions through API-compatible responses.
- Maintain consistent design and theming.
- Support English and Arabic, including RTL layouts.
- Keep the frontend suitable for future integration with a real backend.

## 1.2 What This Documentation Covers

This document explains the intended architecture and the behavior of its major systems.

It distinguishes between the application's architectural design and the limitations of its simulated backend.

The repository source code remains the final authority for the exact implementation of an individual feature or endpoint.

---

# 2. Product and Engineering Philosophy

Basis is designed around a few important principles.

## 2.1 Backend Independence

The original application depended on an external backend for its data and business operations.

This created a dependency when trying to demonstrate or develop the frontend independently.

Basis introduces a mock API layer to simulate backend behavior.

The UI continues to interact with API modules rather than reading mock data directly.

This allows the application to remain independent of its backend implementation.

The important distinction is:

**The frontend should depend on API contracts, not on the implementation that provides the responses.**

Whether the response comes from a real backend or an MSW handler should not require components to be rewritten.

## 2.2 Separation of Responsibilities

Different types of application data have different lifecycles.

For example:

- A transaction list is remote data.
- The currently selected sidebar item is UI state.
- The active language is application-wide state.
- A form's input values belong to its form lifecycle.

These responsibilities should not be mixed into one global store.

Basis uses dedicated systems for remote data, shared client state, component state, and form state.

## 2.3 Feature-Oriented Organization

The application contains distinct domains:

- Authentication.
- Dashboard.
- Accounts.
- Transactions.
- Budgets.
- Bank statements.
- Profile.
- Onboarding.
- Assistant.
- Administration.

Each feature should own its specific UI and behavior while relying on shared application infrastructure.

## 2.4 Consistency Without Excessive Abstraction

Reusable components and common utilities reduce duplicated behavior.

However, not every component needs to become a generic abstraction.

A transaction-specific table should remain a transaction component if its behavior and structure are tightly connected to that feature.

Shared components should represent genuinely reusable UI behavior.

## 2.5 Replaceable Infrastructure

Mocking is an implementation choice, not a UI requirement.

The API layer should provide a stable boundary so that backend integration can change without requiring changes throughout the presentation layer.

---

# 3. Technology Stack

| Concern               | Technology             | Responsibility                       |
| --------------------- | ---------------------- | ------------------------------------ |
| UI                    | React                  | Component-based interface            |
| Language              | TypeScript             | Static typing                        |
| Routing               | React Router v8        | Navigation and route rendering       |
| Build                 | Vite                   | Development and production builds    |
| Styling               | Tailwind CSS v4        | Utility-based styling                |
| Components and Themes | DaisyUI v5             | Semantic component and theme classes |
| Server State          | TanStack Query v5      | Remote data, caching, and mutations  |
| Client State          | Zustand v5             | Shared frontend state                |
| Forms                 | React Hook Form        | Form lifecycle and values            |
| Validation            | Zod                    | Runtime schema validation            |
| HTTP                  | Axios                  | HTTP client                          |
| Mocking               | MSW                    | API request interception             |
| AI Interface          | assistant-ui           | Conversational UI                    |
| Localization          | i18next, react-i18next | Translation and language handling    |
| Icons                 | lucide-react           | Interface icons                      |
| React Optimization    | React Compiler         | Compiler-assisted optimizations      |
| Package Manager       | pnpm                   | Dependency management                |

The stack is divided by responsibility rather than having every library participate in every part of the application.

---

# 4. Architecture Overview

Basis follows a layered frontend architecture.

The UI communicates with application-level logic, which uses dedicated data-access modules to interact with the backend interface.

The mock infrastructure intercepts supported HTTP requests and simulates the backend responses.

## 4.1 High-Level Architecture

```mermaid
flowchart TB
    subgraph Presentation["Presentation Layer"]
        ROUTES["React Router"]
        UI["Pages and Components"]
    end

    subgraph Application["Application Layer"]
        QUERY["TanStack Query"]
        STORE["Zustand Stores"]
        FORM["Form Logic"]
    end

    subgraph DataAccess["Data Access Layer"]
        API["Feature API Modules"]
        AXIOS["Axios Client"]
    end

    subgraph BackendSimulation["Backend Simulation"]
        MSW["MSW Service Worker"]
        HANDLERS["Request Handlers"]
        MOCKDATA["Mock Data and Session Fixtures"]
    end

    ROUTES --> UI
    UI --> QUERY
    UI --> STORE
    UI --> FORM
    QUERY --> API
    API --> AXIOS
    AXIOS --> MSW
    MSW --> HANDLERS
    HANDLERS --> MOCKDATA
```

## 4.2 Layer Responsibilities

### Presentation Layer

Responsible for:

- Rendering application pages.
- Receiving user input.
- Displaying application state.
- Handling user interactions.
- Presenting loading, empty, and error states.

It should not directly manage HTTP configuration or mock backend data.

### Application Layer

Coordinates frontend behavior.

It includes:

- Query hooks.
- Shared client-side stores.
- Form handling.
- Feature-specific application logic.

### Data Access Layer

Defines how the application communicates with its backend.

It contains:

- API modules.
- Request and response handling.
- HTTP client configuration.
- Shared request behavior.

### Backend Simulation Layer

Provides the simulated backend behavior.

It contains:

- MSW request interception.
- Request handlers.
- Mock data.
- Simulated authentication and operations.

## 4.3 End-to-End Request Lifecycle

A typical data request follows this path:

```mermaid
sequenceDiagram
    participant User
    participant UI as React Component
    participant Query as TanStack Query
    participant API as Feature API
    participant HTTP as Axios
    participant MSW
    participant Handler as MSW Handler

    User->>UI: Opens a page
    UI->>Query: Starts query
    Query->>API: Executes query function
    API->>HTTP: Sends HTTP request
    HTTP->>MSW: Network request
    MSW->>Handler: Matching request handler
    Handler-->>MSW: Simulated response
    MSW-->>HTTP: HTTP response
    HTTP-->>API: Response data
    API-->>Query: Resolved data
    Query-->>UI: Updated query state
    UI-->>User: Renders result
```

This separation makes the application easier to understand, test, and evolve.

---

# 5. Application Initialization and Routing

## 5.1 Single-Page Application

Basis uses React Router with server-side rendering disabled.

The application runs as a client-rendered SPA.

The browser loads the application, initializes its frontend systems, and React renders the current route.

## 5.2 Application Initialization

The application must prepare its infrastructure before dependent components begin requesting data.

The initialization process includes the following responsibilities:

1. Load global styles and application configuration.
2. Initialize localization.
3. Initialize the mock service worker when running in the demo environment.
4. Configure application-level providers.
5. Initialize route rendering.
6. Restore the simulated session where applicable.

The exact implementation order should follow the application's entry point and provider configuration.

A particularly important concern is MSW startup.

The mock worker should be ready before requests expected to be intercepted are issued. Otherwise, early requests may reach an unavailable backend or produce avoidable errors.

## 5.3 Routing Structure

The route configuration defines how URLs map to application pages.

The application separates route definitions from route-specific implementations.

The route structure broadly covers:

- Public pages.
- Authentication.
- Onboarding.
- Main application pages.
- Administrative pages.

## 5.4 Nested Layouts

Nested routes allow related pages to share a common layout.

For example:

```mermaid
flowchart TD
    ROOT["Application Root"]
    PUBLIC["Public Layout"]
    AUTH["Authentication Layout"]
    APP["Main Application Layout"]
    ADMIN["Administrative Layout"]

    ROOT --> PUBLIC
    ROOT --> AUTH
    ROOT --> APP
    ROOT --> ADMIN

    PUBLIC --> LANDING["Public Pages"]
    AUTH --> LOGIN["Login and Signup"]
    APP --> DASH["Dashboard"]
    APP --> ACC["Accounts"]
    APP --> TRANS["Transactions"]
    APP --> BUDGET["Budgets"]
    APP --> PROFILE["Profile"]
    ADMIN --> ADMINPAGES["Administrative Pages"]
```

Shared layouts prevent pages from duplicating navigation, headers, sidebars, and other structural interface elements.

## 5.5 Protected Routes

Authenticated routes depend on session state.

A route guard should distinguish between:

- Session initialization in progress.
- Authenticated state.
- Unauthenticated state.

This distinction is important because a page should not redirect a user simply because session restoration has not finished.

Route guards are frontend navigation controls only.

A real backend must independently authorize every protected operation.

---

# 6. Component Architecture

Components are organized into shared and feature-specific areas.

## 6.1 Shared Components

Shared components provide reusable presentation and interaction behavior.

Examples include:

- Buttons.
- Inputs.
- Dialogs.
- Dropdowns.
- Loading indicators.
- Error states.
- Navigation elements.
- Reusable data displays.

The shared layer should remain independent of individual feature implementations.

## 6.2 Feature Components

Feature-specific components implement UI behavior belonging to a particular domain.

Examples:

- Transaction tables and filters.
- Budget progress displays.
- Account cards.
- Dashboard summaries.
- Statement-related views.
- Assistant message components.

These components may use shared components, but shared components should not depend on feature-specific functionality.

## 6.3 Component Responsibility

A page component should coordinate its presentation rather than own every part of the application's logic.

For example, a transaction page may:

1. Read the selected filters.
2. Invoke a transaction query.
3. Pass the result to presentation components.
4. Handle loading and error states.
5. Coordinate user interactions.

It should not also implement Axios configuration, authentication persistence, and mock database behavior.

## 6.4 Reusability Guidelines

Before extracting a component, consider:

- Does it have a clear independent responsibility?
- Is it reused or likely to be reused?
- Does it represent a meaningful UI concept?
- Does abstraction make the implementation simpler?

Avoid abstractions that introduce more complexity than the duplicated code they replace.

---

# 7. State Management

Basis uses TanStack Query and Zustand for different categories of state.

Understanding the distinction is essential to maintaining a predictable application.

## 7.1 State Categories

There are three main categories of frontend state, with form state treated as a specialized case.

### Server State

Data that originates from an API or behaves like remote data.

Examples:

- Accounts.
- Transactions.
- Budgets.
- Dashboard information.
- Profile data.
- Assistant conversation data when retrieved remotely.

Managed through TanStack Query.

### Shared Client State

State owned by the frontend and shared between components.

Examples include:

- Shared application preferences.
- Global UI state.
- Cross-component interaction state.
- Other client-side state that must be available beyond one component.

Managed through Zustand where a shared store is appropriate.

### Local Component State

State that belongs to one component or a small component tree.

Examples:

- Dialog visibility.
- Active temporary tab.
- Dropdown visibility.
- Local interaction state.

Managed through React state.

### Form State

State associated with a form lifecycle.

Examples:

- Field values.
- Validation errors.
- Dirty and touched fields.
- Submission state.

Managed through React Hook Form.

## 7.2 State Ownership

| State                        | Owner           |
| ---------------------------- | --------------- |
| API response data            | TanStack Query  |
| API loading and error status | TanStack Query  |
| Shared application state     | Zustand         |
| Local component interaction  | React state     |
| Form values and errors       | React Hook Form |
| Validation rules             | Zod             |

## 7.3 Why Not Put Everything in Zustand?

Remote data has a more complicated lifecycle than ordinary client-side state.

It must deal with:

- Loading.
- Errors.
- Caching.
- Refetching.
- Stale responses.
- Request deduplication.
- Mutation synchronization.

TanStack Query already provides infrastructure for these concerns.

Recreating them manually in a global Zustand store would introduce unnecessary complexity.

## 7.4 Zustand Store Organization

The application contains multiple Zustand stores.

Each store should have a clear responsibility.

When introducing a new store, consider:

1. Is the state needed by multiple components?
2. Does it need to survive route changes?
3. Is it actually remote data?
4. Could local React state solve the problem?

Global state should be introduced deliberately rather than used as the default location for all data.

---

# 8. API and HTTP Architecture

The API layer is the boundary between frontend application logic and backend communication.

This boundary is particularly important because Basis must work independently of the original backend.

## 8.1 Feature API Modules

Requests should be grouped according to their domain.

Conceptually:

```text
app/
└── api/
    ├── auth.ts
    ├── accounts.ts
    ├── transactions.ts
    ├── budgets.ts
    ├── profile.ts
    └── ...
```

The actual repository structure is authoritative.

An API module should expose operations related to its feature instead of exposing generic HTTP behavior to UI components.

For example:

```ts
export const transactionApi = {
  getTransactions: async () => {
    // Send request and return response data.
  },

  getTransaction: async (id: string) => {
    // Retrieve a specific transaction.
  },

  createTransaction: async (payload: CreateTransactionInput) => {
    // Create a transaction.
  },
};
```

This is an architectural example. The actual function names and contracts should match the implementation.

## 8.2 Axios Client

Axios is used as the HTTP client.

Centralized configuration gives the application one place to manage common request behavior.

This includes:

- Base URL configuration.
- Default headers.
- Request options.
- Response handling.
- Error handling.
- Authentication-related request behavior where implemented.

API modules should use the configured client rather than creating unrelated Axios instances.

## 8.3 Request and Response Contracts

API request and response types define the boundary between the frontend and backend.

For example:

```ts
type CreateTransactionInput = {
  amount: number;
  description: string;
  type: "income" | "expense";
};
```

The frontend and its mock handlers should agree on the shape of this request.

If the real backend later changes a response contract, the impact should be contained within the data-access boundary as much as possible.

## 8.4 Error Handling

Errors should be handled consistently.

A useful distinction is between:

- Network errors.
- Authentication errors.
- Validation errors.
- Not-found responses.
- Server errors.

The API layer should preserve enough information for query hooks and UI components to present meaningful outcomes.

Avoid swallowing errors or returning fabricated successful responses when a request fails.

---

# 9. Mock Backend with MSW

## 9.1 Why MSW?

Mock Service Worker intercepts network requests and allows the frontend to receive simulated HTTP responses.

This is useful because Basis needs realistic frontend/backend communication without requiring the original backend infrastructure.

A major advantage is that the application continues to use its ordinary API modules.

Components do not need to know that a request is mocked.

## 9.2 Request Interception

The request lifecycle is:

```mermaid
sequenceDiagram
    participant C as Component
    participant A as API Module
    participant X as Axios
    participant W as MSW
    participant H as Handler
    participant D as Mock Data

    C->>A: Request operation
    A->>X: HTTP request
    X->>W: Browser network request
    W->>H: Match handler
    H->>D: Read or update data
    D-->>H: Return result
    H-->>W: Simulated HTTP response
    W-->>X: Response
    X-->>A: Parsed response
    A-->>C: Return data
```

## 9.3 Handler Responsibilities

An MSW handler should:

1. Match a request method and URL.
2. Read relevant request parameters or body.
3. Validate the request where appropriate.
4. Perform the simulated operation.
5. Return the appropriate response status and body.

Handlers should be grouped by feature to make their responsibilities easier to locate.

## 9.4 Simulated Backend Behavior

A useful mock API should represent more than a collection of static arrays.

Depending on the implemented endpoints, it can simulate:

- Authentication.
- Session restoration.
- Logout.
- Profile updates.
- Transaction operations.
- Account operations.
- Budget operations.
- Dashboard data.
- Assistant interactions.

Mock data should represent realistic scenarios and response shapes.

The existence of a screen does not imply that every operation behind it has been implemented. Coverage should be established from the actual handlers.

## 9.5 API Contract Preservation

The mock layer should preserve the expected API contract.

For example, if a request expects:

```ts
type CreateTransactionInput = {
  amount: number;
  description: string;
  type: "income" | "expense";
};
```

The handler should process that request and return a response compatible with what the frontend expects.

This prevents UI components from becoming coupled to the internal mock data structure.

## 9.6 Mock Data Mutation

If a simulated operation creates or updates data, the handler needs a predictable way of representing that change.

Possible approaches include:

- In-memory fixtures.
- Local browser persistence.
- Resettable seeded datasets.

The chosen persistence approach should be explicit.

MSW itself is a request interception layer; it does not automatically provide a database.

## 9.7 Mocking Limitations

Mock data and simulated operations do not guarantee:

- Durable persistence.
- Multi-user isolation.
- Real financial calculations.
- Server-side authorization.
- Secure session management.

These require real backend infrastructure.

---

# 10. Authentication and Session Simulation

Authentication affects application initialization, navigation, session state, and request behavior.

Basis simulates authentication through its mock API infrastructure.

## 10.1 Authentication Flow

```mermaid
flowchart TD
    START["Application Starts"]
    RESTORE["Restore Mock Session"]
    STATE{"Session Available?"}

    LOGIN["Login Page"]
    SUBMIT["Submit Credentials"]
    API["Authentication API"]
    MSW["MSW Authentication Handler"]
    UPDATE["Update Client Authentication State"]

    APP["Authenticated Application"]

    START --> RESTORE
    RESTORE --> STATE
    STATE -->|Yes| APP
    STATE -->|No| LOGIN
    LOGIN --> SUBMIT
    SUBMIT --> API
    API --> MSW
    MSW --> UPDATE
    UPDATE --> APP
```

## 10.2 Mock Authentication Identity

The authentication mock uses a predefined demo user fixture (`MOCK_USER`) and a mock session key (`mock_session`).

When successful login responses return that same predefined user, successful sign-ins represent the same demo identity.

This is intentional for a simple frontend demonstration, but it is not a multi-user identity system.

Supporting distinct demo users would require selecting between multiple seeded user fixtures and associating the simulated session with the selected identity.

## 10.3 Session Lifecycle

The frontend should consistently represent:

- Session initialization.
- Authenticated state.
- Unauthenticated state.

Session restoration should finish before protected-route decisions are made.

The precise persistence mechanism should be documented according to the mock session implementation.

## 10.4 Protected Routes

Protected routes should consume the application's authentication state instead of implementing separate session checks.

A shared authentication source makes navigation and session behavior predictable.

## 10.5 Security Considerations

Mock authentication is not production authentication.

In particular:

- Frontend role checks are not authorization.
- A mock session is not a secure server session.
- Browser storage is not a secure database.
- Route protection can be bypassed.
- Sensitive banking credentials must not be entered into the application.

A production implementation would require real server-side authentication, authorization, secure session handling, and protection of sensitive information.

---

# 11. Data Fetching and Synchronization

TanStack Query handles remote data and asynchronous operations.

## 11.1 Query Hooks

Query hooks provide a consistent interface between components and the API layer.

Conceptually:

```tsx
function useTransactions() {
  return useQuery({
    queryKey: ["transactions"],
    queryFn: transactionApi.getTransactions,
  });
}
```

The component can then consume the query state:

```tsx
const { data, isPending, isError } = useTransactions();
```

The component does not need to manually manage request lifecycle state.

## 11.2 Query Keys

Query keys identify cached datasets.

They should include the parameters that affect the result.

For example:

```ts
["transactions"][("transactions", filters)][("transaction", transactionId)];
```

Different filters and resource identifiers should not accidentally share the same cache entry.

## 11.3 Mutations

Mutations represent changes to remote data.

Examples include:

- Creating a transaction.
- Updating a budget.
- Editing profile information.
- Deleting a record.

After a successful mutation, the application must ensure that affected queries are updated or invalidated.

## 11.4 Cross-Feature Dependencies

Financial information is interconnected.

For example, creating a transaction may affect:

- The transaction list.
- Dashboard totals.
- Income and expense summaries.
- Budget progress.

The application should account for those dependencies when invalidating or updating cached data.

```mermaid
flowchart TD
    CREATE["Create Transaction"]
    TX["Transaction Query"]
    DASH["Dashboard Query"]
    BUDGET["Budget Query"]
    SUMMARY["Financial Summary"]

    CREATE --> TX
    CREATE --> DASH
    CREATE --> BUDGET
    TX --> SUMMARY
    DASH --> SUMMARY
    BUDGET --> SUMMARY
```

This diagram illustrates the conceptual data dependencies. Actual invalidation behavior should be verified against the query implementation.

## 11.5 Cache Invalidation

Query invalidation tells TanStack Query that cached data may no longer represent the latest state.

The goal is to keep related views consistent without unnecessarily refetching the entire application.

---

# 12. Forms and Validation

Basis uses React Hook Form and Zod.

They serve separate but complementary responsibilities.

## 12.1 React Hook Form

React Hook Form manages form lifecycle and interaction state.

This includes:

- Field values.
- Submission.
- Validation integration.
- Dirty and touched states.
- Field-level errors.

## 12.2 Zod

Zod defines validation schemas.

For example:

```ts
const transactionSchema = z.object({
  description: z.string().min(1),
  amount: z.number().positive(),
  type: z.enum(["income", "expense"]),
});
```

Schemas describe the expected shape and constraints of user input.

They can also provide TypeScript types through schema inference.

## 12.3 Why Separate Validation from Components?

Validation rules scattered throughout UI components are difficult to maintain.

Centralized schemas provide consistent rules and reduce duplication.

They also help ensure that forms produce data matching the expected API contracts.

Client-side validation improves user experience, but it does not replace server-side validation in a production application.

---

# 13. Internationalization and RTL

Basis supports English and Arabic.

Internationalization affects much more than translating text.

It also affects text direction, layout, formatting, and interface behavior.

## 13.1 i18next Architecture

The application uses i18next and react-i18next.

Translation resources are organized into namespaces.

This allows translations to be grouped by application area instead of maintaining a single large translation file.

The project maintains separate English and Arabic resources.

## 13.2 Translation Usage

User-facing text should be retrieved through the localization system.

For example:

```tsx
const { t } = useTranslation("dashboard");

return <h1>{t("title")}</h1>;
```

Components should avoid hardcoding text that needs to support multiple languages.

## 13.3 Right-to-Left Support

Arabic requires right-to-left presentation.

Changing the document direction alone is not sufficient.

The application must also account for:

- Navigation placement.
- Text alignment.
- Icons and directional indicators.
- Margins and padding.
- Component ordering.
- Tables and data displays.

Logical CSS properties should be preferred where appropriate.

For example:

```css
/* Direction-independent spacing */
margin-inline-start: 1rem;
padding-inline-end: 1rem;
```

This allows the layout to adapt to the active writing direction.

## 13.4 Translation Consistency

The project includes an i18n validation command.

Translation resources should maintain consistent keys across supported languages.

Missing or unused translations should be identified through automated checks rather than discovered only during manual testing.

---

# 14. Design System and Theming

Basis uses Tailwind CSS v4 and DaisyUI v5.

The visual identity is built around semantic tokens and reusable component conventions.

## 14.1 Brand Identity

The Basis visual identity follows a Graphite and Lime palette.

| Color            | Hex       | Role                  |
| ---------------- | --------- | --------------------- |
| Graphite         | `#252B29` | Primary dark neutral  |
| Deep Muted Green | `#46534B` | Secondary green       |
| Sage             | `#A8B69C` | Soft supporting green |
| Warm Off-White   | `#F2F1EB` | Light surface         |
| Lime             | `#C4D96C` | Accent                |

These values establish the brand identity.

Components should use the semantic tokens defined by the theme rather than repeatedly hardcoding the brand colors.

## 14.2 Semantic Design Tokens

Semantic tokens describe what a value represents rather than its literal color.

Examples include:

```css
--color-primary
--color-secondary
--color-base-100
--color-base-content
--color-success
--color-warning
--color-error
```

A component using `--color-primary` does not need to know whether the current theme renders it as green, lime, or another value.

This makes branding and theme changes easier to maintain.

## 14.3 Light and Dark Themes

Both themes should preserve the same visual identity while adapting surface colors, contrast, and component appearance.

A good theme is not simply an inversion of the other theme.

It must maintain:

- Readable text.
- Distinguishable surfaces.
- Clear interactive states.
- Accessible contrast.
- Consistent semantic meaning.

## 14.4 DaisyUI and Tailwind

Tailwind provides utility-based styling.

DaisyUI provides semantic component and theme classes.

Together, they help maintain a consistent visual language without repeating extensive custom styling in every component.

## 14.5 Styling Conventions

Prefer:

- Semantic theme tokens.
- Existing reusable components.
- Consistent spacing and typography.
- Responsive layouts.
- Logical CSS properties.
- Accessible contrast.

Avoid:

- Repeated hardcoded color values.
- Arbitrary one-off styling.
- Duplicated component implementations.
- Unnecessary direction-specific CSS.

---

# 15. Feature Architecture

The application is organized around financial product domains.

Each feature should own its specific UI and behavior while using the shared application infrastructure.

## 15.1 Dashboard

The dashboard provides a summarized view of the user's financial information.

Its responsibilities include presenting relevant financial information and providing access to the main application areas.

Dashboard summaries should be based on the appropriate API data rather than duplicated in unrelated local state.

## 15.2 Accounts

The accounts feature manages the presentation and organization of financial accounts.

It uses dedicated data-access and query logic for account-related operations.

Account components should not need to know how the underlying HTTP request is implemented.

## 15.3 Transactions

The transaction feature manages income and expense records.

Typical responsibilities include:

- Listing transactions.
- Filtering and searching.
- Viewing transaction details.
- Creating and editing records.
- Deleting records.

Transaction changes may affect the dashboard and budget features.

This relationship should be reflected in query invalidation and data synchronization.

## 15.4 Budgeting

The budgeting feature helps organize spending and monitor progress.

Budget progress may depend on transaction data.

In the demo, calculations use simulated data and should not be interpreted as verified financial reporting.

## 15.5 Bank Statements

The bank statement feature provides interfaces for reviewing statement-related information.

It demonstrates statement-related frontend workflows without claiming to connect to a real financial institution.

## 15.6 Profile and Onboarding

The profile feature manages user-facing personal and financial preferences.

Onboarding introduces the application and collects the information required for the demo experience.

Both should use shared form, validation, API, and state-management infrastructure.

## 15.7 Administration

Administrative screens demonstrate role-oriented application workflows.

Because Basis is frontend-only, administrative visibility in the demo must not be interpreted as secure authorization.

Real administrative operations require backend permission checks.

---

# 16. AI Assistant Interface

Basis includes a conversational assistant interface built with assistant-ui.

It provides another way for users to interact with financial information.

## 16.1 Interface Responsibilities

The assistant interface may manage:

- Conversation presentation.
- User messages.
- Assistant responses.
- Message status.
- Conversation history.
- Loading and error states.

The UI should remain separate from the AI service implementation.

## 16.2 Frontend and AI Service Separation

The original application architecture separated the frontend from the AI service.

The frontend communicated through the application backend instead of directly connecting to the AI service.

Basis should preserve that conceptual boundary.

The browser should not contain AI service secrets or direct privileged service credentials.

## 16.3 Demo Behavior

Where the independent Basis demo does not have a live AI backend, assistant responses are simulated.

The assistant interface should not present simulated output as a verified financial recommendation or claim that it has analyzed live financial accounts.

## 16.4 Future Integration

A real assistant integration would require:

- A backend-controlled service interface.
- Secure handling of credentials.
- Conversation and session management.
- Appropriate input and output validation.
- Error and retry handling.
- Clear separation between generated content and verified financial data.

---

# 17. Performance and Rendering

Basis uses React, React Router, and Vite.

Performance should be considered during both initial loading and ongoing user interaction.

## 17.1 Client-Side Rendering

The application uses an SPA rendering model.

The browser loads the application and React renders the interface on the client.

This is suitable for an interactive application in which much of the content depends on user-specific state and API data.

## 17.2 React Compiler

The project includes React Compiler through Vite tooling.

The compiler can identify optimization opportunities in component rendering.

It does not eliminate the need for clear component responsibilities or efficient state design.

## 17.3 Data Caching

TanStack Query provides caching and asynchronous data management.

Correct query keys, cache updates, and invalidation are important for performance and data consistency.

## 17.4 Optimization Priorities

Optimization should focus on measurable problems:

- Avoid unnecessary network requests.
- Avoid duplicate ownership of remote data.
- Keep large components manageable.
- Use route or component code splitting where useful.
- Avoid expensive repeated computations.
- Keep loading and error states responsive.
- Avoid rendering unnecessarily large datasets without suitable pagination or virtualization.

---

# 18. Code Quality and Development Workflow

The project includes automated checks to maintain code consistency.

## 18.1 TypeScript

TypeScript provides static type checking across application code.

Important areas include:

- API request and response types.
- Form input types.
- Component props.
- Domain models.
- Query data.
- Authentication state.

Avoid using `any` as a shortcut when a meaningful type can be defined.

## 18.2 Linting and Formatting

Linting identifies problematic patterns and enforces code conventions.

Formatting ensures consistent source-code presentation.

Both should be run before submitting significant changes.

## 18.3 Internationalization Checks

The project provides an i18n check:

```bash
pnpm check:i18n
```

This helps identify missing translation keys and translation consistency problems.

## 18.4 Other Quality Gates

The repository includes checks for concerns such as:

- Hardcoded color values.
- Unsafe HTML patterns.
- Translation consistency.
- Type correctness.
- Code formatting.
- Dependency vulnerabilities.
- Exposed secrets.

## 18.5 Continuous Integration

The CI workflow includes checks such as:

1. Dependency installation.
2. Production dependency auditing.
3. Linting.
4. Formatting verification.
5. TypeScript checking.
6. Production build.
7. Secret scanning.

A separate quality-gate workflow checks additional repository conventions.

## 18.6 Development Commands

The project uses pnpm.

| Command             | Purpose                        |
| ------------------- | ------------------------------ |
| `pnpm install`      | Install dependencies           |
| `pnpm dev`          | Start the development server   |
| `pnpm build`        | Build the application          |
| `pnpm lint`         | Run lint checks                |
| `pnpm typecheck`    | Run TypeScript checks          |
| `pnpm format:check` | Verify formatting              |
| `pnpm check:i18n`   | Check localization consistency |

Check `package.json` for the current authoritative list of available scripts.

## 18.7 Local Setup

Requirements:

- Node.js 22 or a compatible project-supported version.
- pnpm 11.10.0.

Installation:

```bash
git clone <repository-url>
cd basis
pnpm install
pnpm dev
```

The development server prints the local URL.

---

# 19. Project Structure

The following tree describes the main application areas.

```text
basis/
├── app/
│   ├── routes.ts
│   ├── routes/
│   │
│   ├── components/
│   │   ├── shared/
│   │   ├── auth/
│   │   ├── chat/
│   │   ├── dashboard/
│   │   ├── budget/
│   │   ├── transactions/
│   │   ├── accounts/
│   │   ├── bank-statements/
│   │   ├── onboarding/
│   │   ├── admin/
│   │   └── profile/
│   │
│   ├── api/
│   ├── queries/
│   ├── store/
│   ├── types/
│   ├── lib/
│   │   └── constants/
│   │
│   ├── i18n/
│   │   └── locales/
│   │       ├── en/
│   │       └── ar/
│   │
│   ├── root.tsx
│   └── app.css
│
├── public/
│   └── banks/
│
├── scripts/
├── documentation.md
└── package.json
```

## 19.1 `app/routes.ts`

Defines the application's route configuration.

## 19.2 `app/routes/`

Contains route-level pages and route-specific implementation.

## 19.3 `app/components/`

Contains shared and feature-specific UI components.

## 19.4 `app/api/`

Contains API modules responsible for backend communication.

## 19.5 `app/queries/`

Contains TanStack Query hooks and related server-state logic.

## 19.6 `app/store/`

Contains Zustand stores for shared client-side state.

## 19.7 `app/types/`

Contains shared TypeScript definitions.

## 19.8 `app/lib/`

Contains shared utilities, constants, and application infrastructure.

## 19.9 `app/i18n/`

Contains localization configuration and translation resources.

## 19.10 `public/`

Contains static assets served directly by the application.

---

# 20. System Limitations

Basis is a frontend portfolio demonstration.

Its mocked infrastructure should not be confused with production backend functionality.

| Area            | Basis demonstration                 | Production requirement                        |
| --------------- | ----------------------------------- | --------------------------------------------- |
| Authentication  | Simulated login and session         | Secure backend authentication                 |
| Users           | Demo user fixture                   | Real identity management                      |
| Authorization   | Frontend role-oriented behavior     | Server-side permission checks                 |
| Accounts        | Mock account data                   | Verified financial data provider              |
| Transactions    | Simulated records and operations    | Persistent backend and transaction processing |
| Budgets         | Demo calculations                   | Verified data and trusted financial rules     |
| Bank statements | Statement-related interface         | Real statement integration                    |
| AI assistant    | Simulated behavior where applicable | Actual AI service integration                 |
| Persistence     | Mock persistence where implemented  | Reliable backend database                     |

The application demonstrates how frontend systems can communicate and coordinate.

It does not establish the security, reliability, or correctness of real financial infrastructure.

---

# 21. Future Engineering Improvements

The following areas provide opportunities to improve the application over time.

## 21.1 Mock Backend

- Expand endpoint coverage.
- Make mock data generation deterministic.
- Standardize success and error responses.
- Improve persistence behavior.
- Add role-specific test scenarios.
- Add automated tests for important workflows.

## 21.2 API Architecture

- Verify request and response types against every mock handler.
- Standardize error handling.
- Review query invalidation dependencies.
- Ensure consistent use of the shared API client.
- Document endpoint coverage and unsupported operations.

## 21.3 Testing

Introduce testing at multiple levels:

- Unit tests for utilities and business calculations.
- Component tests for important UI behavior.
- Integration tests for API and query flows.
- End-to-end tests for authentication and core user journeys.

## 21.4 Accessibility

- Review keyboard navigation.
- Improve screen-reader support.
- Verify contrast across themes.
- Review dialog and dropdown accessibility.
- Test both LTR and RTL interfaces.

## 21.5 Production Backend Integration

If Basis is connected to a real backend in the future, the existing separation between the UI, query layer, and API modules should be preserved.

The mock implementation can be replaced with real HTTP responses while maintaining the same application-facing contracts wherever possible.

This is the main architectural advantage of treating the mock backend as an infrastructure boundary rather than making it part of the UI.

---

# Conclusion

Basis is intended to demonstrate more than visual frontend development.

Its architecture combines routing, component organization, server and client state management, API communication, simulated backend behavior, localization, and a reusable design system.

The central engineering principle is separation of responsibilities:

- UI components should not depend on mock data structures.
- Remote data should not be duplicated in unrelated global stores.
- API communication should remain separate from presentation.
- Features should own their domain-specific behavior.
- Design decisions should be consistent across the application.

These boundaries allow the frontend to evolve independently and provide a practical foundation for future backend integration.

---

_Basis — Personal finance, made clearer._
