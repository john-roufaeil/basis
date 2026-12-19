import { http, HttpResponse } from "msw";
import { API_ENDPOINTS } from "@/lib/constants/api";
import { apiUrl } from "@/mocks/url";
import { getCurrentUser, unauthorized } from "@/mocks/auth-context";
import { getUserData, toPublicAccount, type MockTx } from "@/mocks/db";

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const DAY = 86_400_000;

type Range = [from: string, to: string];

function currentRange(period: string, now: Date): Range {
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (period) {
    case "last_month":
      return [ymd(new Date(y, m - 1, 1)), ymd(new Date(y, m, 0))];
    case "last_3_months":
      return [ymd(new Date(y, m - 2, 1)), ymd(now)];
    case "this_year":
      return [ymd(new Date(y, 0, 1)), ymd(now)];
    case "last_5_years":
      return [ymd(new Date(y - 5, m, 1)), ymd(now)];
    default:
      return [ymd(new Date(y, m, 1)), ymd(now)];
  }
}

/** Preceding window: prior month (to-date) for this_month, otherwise an equal-length window. */
function previousRange(period: string, [from, to]: Range, now: Date): Range {
  if (period === "this_month") {
    const y = now.getFullYear();
    const m = now.getMonth();
    const lastDay = new Date(y, m, 0).getDate();
    return [
      ymd(new Date(y, m - 1, 1)),
      ymd(new Date(y, m - 1, Math.min(now.getDate(), lastDay))),
    ];
  }
  const start = parse(from).getTime();
  const days = Math.round((parse(to).getTime() - start) / DAY) + 1;
  const prevEnd = start - DAY;
  return [ymd(new Date(prevEnd - (days - 1) * DAY)), ymd(new Date(prevEnd))];
}

const inRange = (t: MockTx, [from, to]: Range) =>
  t.transaction_date >= from && t.transaction_date <= to;
const isCredit = (t: MockTx) => t.transaction_type === "credit";
const sum = (rows: MockTx[]) => rows.reduce((s, t) => s + Number(t.amount), 0);
const change = (cur: number, prev: number) =>
  prev === 0 ? null : Math.round(((cur - prev) / prev) * 1000) / 10;

/** 0-100 consistency of monthly credit inflow; null with under 2 months of history. */
function stabilityScore(txs: MockTx[]): number | null {
  const byMonth = new Map<string, number>();
  for (const t of txs.filter(isCredit)) {
    const key = t.transaction_date.slice(0, 7);
    byMonth.set(key, (byMonth.get(key) ?? 0) + Number(t.amount));
  }
  const vals = [...byMonth.values()];
  if (vals.length < 2) return null;
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const sd = Math.sqrt(vals.reduce((a, v) => a + (v - mean) ** 2, 0) / vals.length);
  return Math.max(0, Math.min(100, Math.round(100 - (sd / mean) * 200)));
}

export const dashboardHandlers = [
  http.get(apiUrl(API_ENDPOINTS.dashboard), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const q = new URL(request.url).searchParams;
    const period = q.get("period") ?? "this_month";
    const accountId = q.get("account_id");
    const data = getUserData(user.id);
    const now = new Date();

    const txs = data.transactions.filter((t) => !accountId || t.account_id === accountId);
    const cur = currentRange(period, now);
    const prev = previousRange(period, cur, now);
    const curRows = txs.filter((t) => inRange(t, cur));
    const prevRows = txs.filter((t) => inRange(t, prev));

    const inflow = sum(curRows.filter(isCredit));
    const spend = sum(curRows.filter((t) => !isCredit(t)));
    const prevInflow = sum(prevRows.filter(isCredit));
    const prevSpend = sum(prevRows.filter((t) => !isCredit(t)));

    const netWorth = data.accounts
      .filter((a) => !accountId || a.id === accountId)
      .reduce((s, a) => s + Number(toPublicAccount(data, a).current_balance), 0);

    const budget = data.budget;
    const allocations = (budget?.allocations ?? []).map((a) => {
      const spent = sum(curRows.filter((t) => !isCredit(t) && t.category === a.category));
      return {
        category: a.category,
        allocated_percentage: a.allocated_percentage,
        // Measured against the MONTHLY amount, which is what api/dashboard.ts multiplies back by.
        percentage_used:
          a.allocated_amount > 0 ? Math.round((spent / a.allocated_amount) * 100) : 0,
      };
    });

    return HttpResponse.json({
      net_worth: { total_across_accounts: Math.round(netWorth) },
      metrics: {
        current_month_inflow: inflow,
        current_month_spend: spend,
        previous_month_inflow: prevInflow,
        previous_month_spend: prevSpend,
        inflow_change_percentage: change(inflow, prevInflow),
        spend_change_percentage: change(spend, prevSpend),
        income_stability_score: stabilityScore(data.transactions),
      },
      allocations_summary: allocations,
      has_plan: budget !== null,
      budget: null,
      goal: null,
    });
  }),
];
