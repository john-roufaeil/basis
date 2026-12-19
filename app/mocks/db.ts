import type { BankAccount } from "@/types/account";
import type { Allocation, AllocationInput, Budget } from "@/types/budget";
import { starterTemplates } from "./data/templates";
import { users } from "./data/users";

export interface MockGoal {
  name: string;
  target_amount: number;
  target_months: number;
  saved_so_far: number;
}

/** Account as stored: opening balance is internal, never sent to the client. */
export interface MockAccount extends Omit<BankAccount, "current_balance"> {
  opening_balance: number;
}

/** Transaction exactly as GET /transactions returns it (raw wire shape). */
export interface MockTx {
  id: string;
  account_id: string;
  statement_id: string | null;
  transaction_date: string;
  merchant_raw: string | null;
  merchant_normalized: string | null;
  category: string | null;
  amount: string;
  currency: string;
  is_recurring: boolean;
  confidence_score: string | null;
  source: string;
  balance: string | null;
  transaction_type: string | null;
  created_at: string;
}

export interface UserData {
  budget: Budget | null;
  goal: MockGoal | null;
  accounts: MockAccount[];
  transactions: MockTx[];
}

/** The backend derives amounts from the user's declared monthly income. */
export function buildAllocations(
  monthlyIncome: string | undefined,
  inputs: AllocationInput[],
): Allocation[] {
  const income = Number(monthlyIncome) || 0;
  return inputs.map((a) => ({
    ...a,
    allocated_amount: Math.round((income * a.allocated_percentage) / 100),
    currency: "EGP",
  }));
}

function seedBudget(userId: string, templateKey: string): Budget {
  const user = users.find((u) => u.id === userId)!;
  const tpl = starterTemplates.find((t) => t.template_key === templateKey)!;
  return {
    id: `budget-${userId}`,
    selected_template_key: templateKey,
    allocations: buildAllocations(user.monthly_income, tpl.allocations),
  };
}

// ── Balances ────────────────────────────────────────────────────────────────

/** Re-derives every running balance for one account, oldest first. Call after any tx change. */
export function recomputeBalances(data: UserData, accountId: string) {
  const acct = data.accounts.find((a) => a.id === accountId);
  if (!acct) return;
  let bal = acct.opening_balance;
  const txs = data.transactions
    .filter((t) => t.account_id === accountId)
    .sort(
      (a, b) =>
        a.transaction_date.localeCompare(b.transaction_date) ||
        a.created_at.localeCompare(b.created_at),
    );
  for (const t of txs) {
    bal += (t.transaction_type === "credit" ? 1 : -1) * Number(t.amount);
    t.balance = bal.toFixed(2);
  }
}

/** Public account shape: current_balance = latest tx balance, else opening balance. */
export function toPublicAccount(data: UserData, acct: MockAccount): BankAccount {
  const { opening_balance, ...rest } = acct;
  const latest = data.transactions
    .filter((t) => t.account_id === acct.id)
    .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date))[0];
  return { ...rest, current_balance: latest?.balance ?? opening_balance.toFixed(2) };
}

// ── Seeding ─────────────────────────────────────────────────────────────────

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

interface Spec {
  title: string;
  category: string;
  type: "credit" | "debit";
  amount: number;
  days: number[];
  account: number; // index into the user's accounts
  recurring?: boolean;
  jitter?: boolean;
  /** Only in these months-ago offsets (default: all 6). */
  months?: number[];
}

interface AccountDef {
  bank: string;
  type: string;
  number: string;
  opening: number;
  link: "manual" | "synced";
}

function seedUser(userId: string, defs: AccountDef[], specs: Spec[]): UserData {
  const rand = mulberry32(userId.split("").reduce((s, c) => s + c.charCodeAt(0), 7));
  const now = new Date();
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  const accounts: MockAccount[] = defs.map((d, i) => ({
    id: `acc-${userId}-${i + 1}`,
    bank_name: d.bank,
    account_type: d.type,
    account_number: d.number,
    currency: "EGP",
    is_active: true,
    link_type: d.link,
    external_account_id: d.link === "synced" ? `ext-${userId}-${i + 1}` : null,
    created_at: "2026-01-01T09:00:00Z",
    opening_balance: d.opening,
  }));

  const transactions: MockTx[] = [];
  let n = 0;
  for (let m = 0; m < 6; m++) {
    for (const s of specs) {
      if (s.months && !s.months.includes(m)) continue;
      for (const day of s.days) {
        const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
        const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
        const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(Math.min(day, last))}`;
        if (date > today) continue;
        const amount = s.jitter ? Math.round(s.amount * (0.85 + rand() * 0.3)) : s.amount;
        const acct = accounts[s.account];
        transactions.push({
          id: `tx-${userId}-${++n}`,
          account_id: acct.id,
          statement_id: null,
          transaction_date: date,
          merchant_raw: s.title,
          merchant_normalized: s.title,
          category: s.category,
          amount: amount.toFixed(2),
          currency: "EGP",
          is_recurring: s.recurring ?? false,
          confidence_score: null,
          source: acct.link_type === "synced" ? "synced" : "manual",
          balance: null,
          transaction_type: s.type,
          created_at: `${date}T09:00:00Z`,
        });
      }
    }
  }

  const data: UserData = { budget: null, goal: null, accounts, transactions };
  accounts.forEach((a) => recomputeBalances(data, a.id));
  return data;
}

const sara = seedUser(
  "u-sara",
  [
    {
      bank: "NBE",
      type: "salary",
      number: "1001234567890",
      opening: 18000,
      link: "synced",
    },
    {
      bank: "CIB",
      type: "savings",
      number: "2009876543210",
      opening: 60000,
      link: "manual",
    },
  ],
  [
    {
      title: "Salary",
      category: "salary",
      type: "credit",
      amount: 42000,
      days: [1],
      account: 0,
    },
    {
      title: "Freelance project",
      category: "freelance",
      type: "credit",
      amount: 5000,
      days: [18],
      account: 0,
      months: [1, 3, 5],
    },
    {
      title: "Rent",
      category: "housing",
      type: "debit",
      amount: 11000,
      days: [3],
      account: 0,
      recurring: true,
    },
    {
      title: "Electricity bill",
      category: "housing",
      type: "debit",
      amount: 650,
      days: [10],
      account: 0,
      recurring: true,
      jitter: true,
    },
    {
      title: "Carrefour Market",
      category: "food",
      type: "debit",
      amount: 700,
      days: [6, 14, 22],
      account: 0,
      jitter: true,
    },
    {
      title: "Cairo Kitchen",
      category: "food",
      type: "debit",
      amount: 380,
      days: [9, 20],
      account: 0,
      jitter: true,
    },
    {
      title: "Uber",
      category: "transport",
      type: "debit",
      amount: 120,
      days: [4, 8, 15, 24],
      account: 0,
      jitter: true,
    },
    {
      title: "Netflix",
      category: "lifestyle",
      type: "debit",
      amount: 150,
      days: [5],
      account: 0,
      recurring: true,
    },
    {
      title: "Gym membership",
      category: "lifestyle",
      type: "debit",
      amount: 600,
      days: [7],
      account: 0,
      recurring: true,
    },
    {
      title: "Monthly savings transfer",
      category: "savings",
      type: "debit",
      amount: 8000,
      days: [2],
      account: 0,
      recurring: true,
    },
  ],
);
sara.budget = seedBudget("u-sara", "balanced");
sara.goal = {
  name: "Emergency fund",
  target_amount: 120000,
  target_months: 18,
  saved_so_far: 48000,
};

const omar = seedUser(
  "u-omar",
  [
    {
      bank: "BM",
      type: "checking",
      number: "3005550001234",
      opening: 2500,
      link: "manual",
    },
  ],
  [
    {
      title: "Part-time job",
      category: "freelance",
      type: "credit",
      amount: 9000,
      days: [2],
      account: 0,
      jitter: true,
    },
    {
      title: "Dorm rent",
      category: "housing",
      type: "debit",
      amount: 2800,
      days: [4],
      account: 0,
      recurring: true,
    },
    {
      title: "Campus cafeteria",
      category: "food",
      type: "debit",
      amount: 90,
      days: [5, 8, 12, 16, 21, 26],
      account: 0,
      jitter: true,
    },
    {
      title: "Metro",
      category: "transport",
      type: "debit",
      amount: 40,
      days: [6, 13, 20],
      account: 0,
      jitter: true,
    },
    {
      title: "Spotify",
      category: "lifestyle",
      type: "debit",
      amount: 60,
      days: [9],
      account: 0,
      recurring: true,
    },
  ],
);
omar.budget = seedBudget("u-omar", "comfortable");

const store = new Map<string, UserData>([
  ["u-sara", sara],
  ["u-omar", omar],
  ["u-nour", { budget: null, goal: null, accounts: [], transactions: [] }],
]);

export function getUserData(userId: string): UserData {
  let data = store.get(userId);
  if (!data) {
    data = { budget: null, goal: null, accounts: [], transactions: [] };
    store.set(userId, data);
  }
  return data;
}
