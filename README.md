<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/logo-dark.webp" />
    <source media="(prefers-color-scheme: light)" srcset="public/logo.webp" />
    <img src="public/logo.webp" alt="Basis" width="240" />
  </picture>

  <h3>Personal finance, made clearer.</h3>

  <p>
    A bilingual, production-style personal finance frontend demo — bringing dashboards,
    accounts, transactions, budgets, bank statements, and an AI financial assistant into
    one cohesive experience.
  </p>

[![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![React Router](https://img.shields.io/badge/React_Router-8-ca4245?logo=reactrouter&logoColor=white)](https://reactrouter.com)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![MSW](https://img.shields.io/badge/API-Mocked_with_MSW-ff6a33)](https://mswjs.io)

[**Live Demo**](https://basis-advisor.vercel.app) ·
[**Engineering Documentation**](./DOCUMENTATION.md) ·
[**Original Project**](https://github.com/john-roufaeil/nbe-financial-advisor-frontend)
</div>

---

## Overview

**Basis** is a frontend-only demonstration of a complete personal finance web app. It is
designed to showcase modern frontend engineering: a layered React architecture, strongly
typed API contracts, thoughtful state management, accessible internationalized UI, and a
simulated backend that makes the full product experience runnable without external services.

> **Demo notice:** Basis is a frontend showcase, not a production financial product. All
> authentication, accounts, transactions, statements, budgets, and assistant responses are
> simulated in the browser with Mock Service Worker (MSW). No real banks or backend services
> are connected, and demo data may reset when you reload the page.

### Highlights

- **Full product workflows** — onboarding, sign-in, dashboard, accounts, transactions,
  budgets, bank statements, investment plans, profile/settings, and an admin view.
- **Mock API, real architecture** — the UI talks to feature API modules over Axios; MSW
  intercepts those requests and serves realistic responses from in-memory fixtures.
- **English & Arabic** — complete localization with RTL layout support and a translation
  parity/usage check in CI-friendly scripts.
- **Light & dark themes** — semantic design tokens built on Tailwind CSS v4 and DaisyUI v5.
- **AI assistant interface** — a conversational experience powered by `assistant-ui`,
  including streaming replies and structured financial-plan tool cards.
- **Responsive and accessible** — mobile-first layouts, keyboard-friendly pickers and
  dialogs, validation with Zod + React Hook Form, and reusable shared components.

---

## Live Demo

**Website:** https://basis-advisor.vercel.app

### Demo Accounts

All demo accounts share the same password: **`Demo1234!`**

| Role             | Name        | Email                | Persona                                              |
| ---------------- | ----------- | -------------------- | ---------------------------------------------------- |
| Demo profile     | Sara Hassan | `sara@basis.com`     | Established profile with the fullest data set        |
| Demo profile     | Omar Khaled | `omar@basis.com`     | Mid-way profile with a thinner data set              |
| New user profile | Nour Adel   | `nour@basis.com`     | New user — starts with profile completion onboarding |
| Administrator    | —           | `admin@basis.com`    | Super admin access to the admin dashboard            |
| Reviewer         | —           | `reviewer@basis.com` | Reviewer access to the admin dashboard               |

On mock-backed builds, the splash screen includes a **Demo accounts** panel with one-click
sign-in for both demo profiles (Sara and Omar), the shared password, a link to the admin
sign-in with both admin accounts, and a reminder that this is a demo and data may reset on
reload. The sign-in form also has a **Demo** dropdown beside the email field to pick a demo
account and fill both credentials.

### Admin Panel

The admin interface is available at:

```text
https://basis-advisor.vercel.app/en/admin
```

Sign in with `admin@basis.com` (or `reviewer@basis.com`) and the shared demo password: **`Demo1234!`**.

---

## Product Tour

### Financial Dashboard

| Preview                                           | Description                                                                                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| ![Financial Dashboard](docs/assets/dashboard.png) | **Your financial overview.** A consolidated view of financial activity that helps users understand their overall financial position. |

### Account Management

| Preview                                        | Description                                                                                         |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| ![Account Management](docs/assets/profile.png) | **Your bank accounts, organized.** A dedicated space for viewing and organizing financial accounts. |

### Transaction Management

| Preview                                                 | Description                                                                                              |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| ![Transaction Management](docs/assets/transactions.png) | **Understand where your money goes.** Explore income and expenses through a structured transaction view. |

### Budgeting

| Preview                                 | Description                                                                              |
| --------------------------------------- | ---------------------------------------------------------------------------------------- |
| ![Budgeting](docs/assets/budgeting.png) | **Stay on top of your spending.** Organize spending around budgets and monitor progress. |

### Bank Statements

| Preview                                             | Description                                                                                                  |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| ![Bank Statements](docs/assets/bank-statements.png) | **Your financial records in one place.** Review statement-related information through a dedicated interface. |

### AI Financial Assistant

A conversational interface that lets users explore their finances and interact with
different financial scenarios.

| Preview                                                     | Assistant Capability                                                                                    |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| ![Spending Breakdown](docs/assets/spending-breakdown.png)   | **Spending Breakdown** — Explore spending patterns and understand how expenses are distributed.         |
| ![Recent Transactions](docs/assets/recent-transactions.png) | **Recent Transactions** — Ask about recent financial activity and review transactions conversationally. |
| ![Investment Planning](docs/assets/plan-investment.png)     | **Investment Planning** — Explore investment-planning scenarios through a conversational experience.    |
| ![Savings Planning](docs/assets/plan-savings.png)           | **Savings Planning** — Explore savings goals and possible ways to plan towards them.                    |

---

## Tech Stack

| Area                 | Technologies                             |
| -------------------- | ---------------------------------------- |
| UI                   | React 19, TypeScript 5                   |
| Routing              | React Router v8 (SPA mode)               |
| Styling & Components | Tailwind CSS v4, DaisyUI v5              |
| Server State         | TanStack Query v5                        |
| Client State         | Zustand v5                               |
| Forms & Validation   | React Hook Form, Zod                     |
| HTTP Client          | Axios                                    |
| Backend Simulation   | Mock Service Worker (MSW)                |
| AI Interface         | assistant-ui, react-markdown, remark-gfm |
| Localization         | i18next, react-i18next                   |
| Icons & Fonts        | lucide-react, Inter, Tajawal             |
| Build & Tooling      | Vite 8, React Compiler, pnpm 10          |
| Code Quality         | ESLint, Prettier, Husky, lint-staged     |

### Architecture at a Glance

```mermaid
flowchart LR
    UI["Routes & Components"] --> Q["TanStack Query / Zustand"]
    Q --> API["Feature API Modules"]
    API --> AX["Axios Client"]
    AX --> MSW["MSW Handlers"]
    MSW --> DATA["In-Memory Mock Data"]
```

- **`app/routes/`** contains route-level pages and route guards.
- **`app/components/`** is organized by feature (`dashboard`, `transactions`, `budget`, …)
  with shared UI primitives under `components/shared`.
- **`app/queries/` and `app/api/`** separate server-state hooks from HTTP contracts.
- **`app/mocks/`** contains MSW handlers, in-memory data, and session fixtures. Mocks are
  enabled only when `VITE_ENABLE_MOCKS=true`.
- **`app/i18n/`** splits translations by domain for both `en` and `ar`.

For a deeper look at the design and internals, see the
**[Frontend Architecture and Engineering Documentation](./DOCUMENTATION.md)** and the
**[Mock Backend Architecture notes](./docs/mock-backend-architecture.md)**.

---

## Getting Started

### Requirements

- **Node.js 22** (see `.nvmrc`)
- **pnpm 10** (the repo pins `pnpm@10.34.10` via `packageManager`)

### Installation

```bash
git clone https://github.com/john-roufaeil/basis.git
cd basis
pnpm install
cp .env.example .env
pnpm dev
```

Open the local URL printed by the development server.

### Environment Variables

| Variable            | Description                                                            |
| ------------------- | ---------------------------------------------------------------------- |
| `VITE_API_BASE_URL` | Base URL the Axios clients point at (e.g. `http://localhost:8000`).    |
| `VITE_ENABLE_MOCKS` | Set to `true` to register MSW and serve the mock API from the browser. |

For a **mock-backed production demo build**, set both variables at build time:

```bash
VITE_ENABLE_MOCKS=true VITE_API_BASE_URL=http://localhost:8000 pnpm build
```

Without `VITE_ENABLE_MOCKS=true`, the mock worker is not registered and the app sends
requests to `VITE_API_BASE_URL` directly (suitable for connecting a real backend).

### Available Scripts

| Command             | Description                               |
| ------------------- | ----------------------------------------- |
| `pnpm dev`          | Start the development server              |
| `pnpm build`        | Build the production SPA                  |
| `pnpm lint`         | Run ESLint with zero warnings allowed     |
| `pnpm typecheck`    | Generate route types and run TypeScript   |
| `pnpm format`       | Format the repository with Prettier       |
| `pnpm format:check` | Verify formatting without writing changes |
| `pnpm check:i18n`   | Check translation parity and key usage    |

---

## Project Structure

```text
basis/
├── app/
│   ├── api/                 # Axios clients and feature API modules
│   ├── components/          # Feature UI + shared primitives
│   │   ├── accounts/
│   │   ├── admin/
│   │   ├── auth/
│   │   ├── bank-statements/
│   │   ├── budget/
│   │   ├── chat/
│   │   ├── dashboard/
│   │   ├── investment-plans/
│   │   ├── onboarding/
│   │   ├── profile/
│   │   ├── shared/
│   │   └── transactions/
│   ├── i18n/
│   │   └── locales/         # en/ and ar/ translation files by domain
│   ├── lib/                 # Utilities, constants, hooks
│   ├── mocks/               # MSW worker, handlers, fixtures
│   ├── queries/             # TanStack Query hooks
│   ├── routes/              # Route pages and guards
│   ├── store/               # Zustand stores
│   ├── types/               # Shared TypeScript types
│   ├── routes.ts            # Route configuration
│   ├── root.tsx
│   └── app.css
├── docs/
│   ├── assets/              # Product screenshots
│   └── mock-backend-architecture.md
├── public/                  # Static assets, bank logos, MSW worker
├── scripts/                 # i18n parity and usage checks
├── DOCUMENTATION.md         # Architecture and engineering reference
├── package.json
└── vite.config.ts
```

---

## What Is Simulated?

| Functionality      | Implementation                                  |
| ------------------ | ----------------------------------------------- |
| Authentication     | Mock auth flows and demo accounts               |
| User sessions      | Simulated tokens and session lifecycle          |
| Financial accounts | In-memory fixtures                              |
| Transactions       | Simulated records and CRUD operations           |
| Budgets & goals    | Fixtures with frontend-driven workflows         |
| Bank statements    | Demo statements, upload and parsing flows       |
| AI assistant       | Scripted/streamed mock responses and tool cards |
| API communication  | MSW request interception over Axios             |
| Data persistence   | In-memory only — resets on reload               |

The application does not connect to real banks, process real transactions, or provide
verified financial recommendations.

---

## Background

Basis is a rebranded frontend showcase derived from the ITI graduation project
**[NBE Financial Advisor](https://github.com/john-roufaeil/nbe-financial-advisor-frontend)**.
The original project provides the academic and product context; Basis gives the frontend an
independent identity, refreshed visual direction, and a self-contained demo environment with
a mock backend.

---

## Disclaimer

Basis is a portfolio and frontend-engineering demonstration derived from an ITI graduation
project. It is not a production financial application.

All backend-dependent functionality is mocked. Financial information is demonstration data,
authentication is simulated, and no real banking or financial services are connected. Do not
enter real banking credentials or sensitive financial information into the application, and
do not use it to manage actual finances or make financial decisions.

---

<div align="center">
  <sub><strong>Basis</strong> — Personal finance, made clearer.</sub>
</div>
