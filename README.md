# Basis

### Personal finance, made clearer.

Basis is a personal finance platform frontend designed to bring everyday financial management into one clear, cohesive experience.

It brings together financial dashboards, account management, transaction tracking, budgeting, bank statement interfaces, and an AI assistant experience.

**Basis is a rebranded frontend showcase derived from the ITI graduation project, NBE Financial Advisor.** This repository and its deployed website are intended exclusively to showcase my frontend engineering work and the application experience.

> **Important:** Basis is a frontend-only demonstration. All backend functionality is mocked, including authentication, financial data, and API interactions. There are no real banking integrations, backend services, or production financial operations.

---

## Project Background

Basis originated from **NBE Financial Advisor**, developed as part of an ITI graduation project.

The original project explored a personal financial advisor experience. Basis builds on its frontend by giving it an independent product identity, updated visual direction, and a standalone demonstration environment.

The relationship between the projects is:

- **Original project:** NBE Financial Advisor — the ITI graduation project.
- **This project:** Basis — a rebranded and independently presented version of the original frontend.
- **Purpose:** Showcase frontend development, UI implementation, application architecture, and the overall user experience.

The original project and this repository serve different purposes. The original project provides the graduation-project context, while this repository focuses on presenting the frontend independently.

**Original NBE project codebase:** https://github.com/john-roufaeil/nbe-financial-advisor-frontend

**Basis repository:** This repository.

**Basis website:** https://basis-advisor.vercel.app

---

## What Is This Repository For?

This repository and the deployed Basis website are portfolio demonstrations, not a production financial product.

They are intended to showcase:

- Building a multi-page React application.
- Implementing complex, interactive user interfaces.
- Organizing a frontend application into maintainable features.
- Managing client-side and server-like state.
- Integrating frontend screens with API contracts.
- Simulating backend functionality through mocked HTTP requests.
- Supporting English and Arabic, including RTL layouts.
- Building a consistent responsive design system.
- Implementing realistic application workflows without a live backend.

### What is mocked?

All backend-dependent functionality is simulated within the frontend demonstration.

| Functionality      | Implementation                               |
| ------------------ | -------------------------------------------- |
| Authentication     | Mock authentication flows and demo user      |
| User sessions      | Simulated session behavior                   |
| Financial accounts | Mock account data                            |
| Transactions       | Simulated transaction records and operations |
| Budgets            | Mock data and frontend workflows             |
| Bank statements    | Demonstration data and interfaces            |
| AI assistant       | Simulated behavior where applicable          |
| API communication  | Mock Service Worker (MSW)                    |
| Data persistence   | Demo persistence only, where implemented     |

The application does not connect to real banks, process actual transactions, or provide verified financial recommendations.

---

## The Experience

Basis brings several aspects of personal finance together instead of making users navigate between disconnected tools.

```mermaid
flowchart TD
    A["Get Started"] --> B["Financial Dashboard"]

    B --> C["Accounts"]
    B --> D["Transactions"]
    B --> E["Budgets"]
    B --> F["Financial Assistant"]
    B --> G["Bank Statements"]

    C --> H["Understand Financial Position"]
    D --> H
    E --> H
    F --> H
    G --> H
```

## Demo Access

You can explore the application using the following public demo accounts.

| Account       | Email                |
| ------------- | -------------------- |
| Demo User     | `sara@basis.com`     |
| Demo User     | `omar@basis.com`     |
| Demo User     | `nour@basis.com`     |
| Administrator | `admin@basis.com`    |
| Reviewer      | `reviewer@basis.com` |

**Password for all accounts:** `Demo1234!`

### Admin Panel

The administrative interface is available at:

`<base-url>/en/admin`

Sign in using `admin@basis.com` and the shared demo password.

> **Note:** These are public mock credentials for demonstration purposes only. All accounts, authentication, and data are simulated. Do not use these credentials on any other service.

## The Experience

### Financial Dashboard

| Preview                                           | Description                                                                                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| ![Financial Dashboard](docs/assets/dashboard.png) | **Your financial overview.** A consolidated view of financial activity that helps users understand their overall financial position. |

### Account Management

| Preview                                        | Description                                                                                    |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| ![Account Management](docs/assets/profile.png) | **Your accounts, organized.** A dedicated space for viewing and organizing financial accounts. |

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

A conversational interface that lets users explore their finances and interact with different financial scenarios.

| Preview                                                     | Assistant Capability                                                                                    |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| ![Spending Breakdown](docs/assets/spending-breakdown.png)   | **Spending Breakdown** — Explore spending patterns and understand how expenses are distributed.         |
| ![Recent Transactions](docs/assets/recent-transactions.png) | **Recent Transactions** — Ask about recent financial activity and review transactions conversationally. |
| ![Investment Planning](docs/assets/plan-investments.png)    | **Investment Planning** — Explore investment-planning scenarios through a conversational experience.    |
| ![Savings Planning](docs/assets/plan-savings.png)           | **Savings Planning** — Explore savings goals and possible ways to plan towards them.                    |

---

## What Makes Basis Stand Out?

**One connected experience**

Accounts, transactions, budgets, and financial summaries are presented as parts of the same financial picture rather than isolated features.

**Designed for clarity**

The interface uses a consistent visual language, structured information, and reusable design patterns to make financial information easier to navigate.

**Interactive workflows**

The application demonstrates more than static screens. It includes interactive flows for exploring and managing financial information.

**Conversational interaction**

The AI assistant interface introduces another way to explore financial information through natural-language interaction.

**Designed for different users and preferences**

English and Arabic support, RTL layouts, and light and dark themes make the experience more adaptable.

**Independent frontend demonstration**

The application runs without the original backend. Its mock API layer allows frontend workflows to be demonstrated independently.

---

## Built With

| Area                   | Technologies                |
| ---------------------- | --------------------------- |
| Frontend               | React, TypeScript           |
| Application Navigation | React Router v8             |
| Styling                | Tailwind CSS v4, DaisyUI v5 |
| Server State           | TanStack Query v5           |
| Client State           | Zustand v5                  |
| Forms and Validation   | React Hook Form, Zod        |
| API Communication      | Axios                       |
| Backend Simulation     | Mock Service Worker (MSW)   |
| AI Interface           | assistant-ui                |
| Localization           | i18next, react-i18next      |
| Build and Tooling      | Vite, React Compiler        |
| Icons                  | lucide-react                |

The frontend uses a dedicated API layer and a simulated backend, allowing it to demonstrate realistic application interactions without requiring the original backend infrastructure.

---

## Running Locally

The repository can be run locally as a frontend demonstration.

### Requirements

- Node.js 22+
- pnpm 11.10.0+

### Installation

```bash
git clone <basis-repository-url>
cd basis
pnpm install
pnpm dev
```

Open the local URL printed by the development server.

### Available Scripts

| Command             | Description                             |
| ------------------- | --------------------------------------- |
| `pnpm dev`          | Start the development server            |
| `pnpm build`        | Build the application                   |
| `pnpm lint`         | Run lint checks                         |
| `pnpm typecheck`    | Run TypeScript checks                   |
| `pnpm format:check` | Check code formatting                   |
| `pnpm check:i18n`   | Check translation consistency and usage |

---

## Engineering Documentation

For developers interested in how the frontend works internally, see:

**[Frontend Architecture and Engineering Documentation](./documentation.md)**

The documentation covers:

- Application architecture and routing.
- Component organization.
- State management with TanStack Query and Zustand.
- API modules and Axios configuration.
- MSW mock backend and request interception.
- Authentication and session simulation.
- Data fetching, caching, and synchronization.
- Forms and validation.
- Internationalization and RTL.
- Design system and theming.
- Feature architecture.
- AI assistant interface.
- Performance and development tooling.

---

## Disclaimer

Basis is a portfolio demonstration derived from an ITI graduation project. It is not a production financial application.

All backend-dependent functionality is mocked. Financial information is demonstration data, authentication is simulated, and no real banking or financial services are connected.

Do not enter real banking credentials or sensitive financial information into the application. It should not be used to manage actual finances or make financial decisions.

---

_Basis — Personal finance, made clearer._
