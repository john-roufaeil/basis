import { setupWorker } from "msw/browser";
import { authHandlers } from "@/mocks/handlers/auth";
import { usersHandlers } from "@/mocks/handlers/users";
import { budgetHandlers } from "@/mocks/handlers/budget";
import { goalsHandlers } from "@/mocks/handlers/goals";
import { accountsHandlers } from "@/mocks/handlers/accounts";
import { transactionsHandlers } from "@/mocks/handlers/transactions";
import { dashboardHandlers } from "@/mocks/handlers/dashboard";
import { analyticsHandlers } from "@/mocks/handlers/analytics";
import { chatHandlers } from "@/mocks/handlers/chat";
import { eventsHandlers } from "@/mocks/handlers/events";
import { statementsHandlers } from "@/mocks/handlers/statements";
import { adminHandlers } from "@/mocks/handlers/admin";
import { supportHandlers } from "@/mocks/handlers/support";
import { investmentsHandlers } from "@/mocks/handlers/investments";
import { budgetAnalyticsHandlers } from "./handlers/budget-analytics";

export const worker = setupWorker(
  ...authHandlers,
  ...usersHandlers,
  ...budgetHandlers,
  ...goalsHandlers,
  ...accountsHandlers,
  ...transactionsHandlers,
  ...dashboardHandlers,
  ...analyticsHandlers,
  ...chatHandlers,
  ...eventsHandlers,
  ...statementsHandlers,
  ...adminHandlers,
  ...supportHandlers,
  ...investmentsHandlers,
  ...budgetAnalyticsHandlers,
);
