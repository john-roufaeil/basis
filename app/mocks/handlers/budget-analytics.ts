import { http, HttpResponse } from "msw";
import { API_ENDPOINTS } from "@/lib/constants/api";
import { apiUrl } from "@/mocks/url";
import { getCurrentUser, unauthorized } from "@/mocks/auth-context";
import { getUserData, type MockTx } from "@/mocks/db";

const isCredit = (t: MockTx) => t.transaction_type === "credit";
const sum = (rows: MockTx[]) => rows.reduce((s, t) => s + Number(t.amount), 0);
const currentMonth = () => {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}`;
};

/** All YYYY-MM keys that have transactions, filtered by optional from/to. */
function monthsWithData(txs: MockTx[], from: string | null, to: string | null) {
  const keys = [...new Set(txs.map((t) => t.transaction_date.slice(0, 7)))].sort();
  return keys.filter((k) => (!from || k >= from) && (!to || k <= to));
}

export const budgetAnalyticsHandlers = [
  http.get(apiUrl(API_ENDPOINTS.budgetProgress), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const data = getUserData(user.id);
    if (!data.budget) return HttpResponse.json({ detail: "Not found." }, { status: 404 });
    const period = new URL(request.url).searchParams.get("period") ?? currentMonth();
    const rows = data.transactions.filter(
      (t) => !isCredit(t) && t.transaction_date.startsWith(period),
    );
    const categories = data.budget.allocations.map((a) => {
      const actual = sum(rows.filter((t) => t.category === a.category));
      const pct =
        a.allocated_amount > 0 ? Math.round((actual / a.allocated_amount) * 100) : 0;
      return {
        category: a.category,
        allocated_amount: a.allocated_amount,
        actual_amount: actual,
        percentage_used: pct,
        status: pct > 100 ? "over_budget" : pct >= 80 ? "approaching_limit" : "on_track",
      };
    });
    return HttpResponse.json({ period, categories });
  }),

  http.get(apiUrl(API_ENDPOINTS.monthlySummaries), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const q = new URL(request.url).searchParams;
    const txs = getUserData(user.id).transactions;
    const result = monthsWithData(txs, q.get("from"), q.get("to")).map((month) => {
      const rows = txs.filter((t) => t.transaction_date.startsWith(month));
      const byMerchant = new Map<string, number>();
      for (const t of rows) {
        const m = t.merchant_normalized ?? "Unknown";
        byMerchant.set(m, (byMerchant.get(m) ?? 0) + Number(t.amount));
      }
      return {
        month: `${month}-01`,
        total_spend: sum(rows.filter((t) => !isCredit(t))),
        total_inflow: sum(rows.filter(isCredit)),
        top_merchants: [...byMerchant.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([merchant, total]) => ({ merchant, total })),
      };
    });
    return HttpResponse.json(result);
  }),

  http.get(apiUrl(API_ENDPOINTS.categoryBreakdown), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const q = new URL(request.url).searchParams;
    const period = q.get("period") ?? currentMonth();
    const accountId = q.get("account_id");
    const rows = getUserData(user.id).transactions.filter(
      (t) =>
        t.transaction_date.startsWith(period) &&
        (!accountId || t.account_id === accountId),
    );
    const total = sum(rows);
    const byCat = new Map<string, number>();
    for (const t of rows) {
      const c = t.category ?? "other";
      byCat.set(c, (byCat.get(c) ?? 0) + Number(t.amount));
    }
    return HttpResponse.json({
      period,
      breakdown: [...byCat.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([category, amount]) => ({
          category,
          amount,
          percentage_of_total: total ? Math.round((amount / total) * 1000) / 10 : 0,
        })),
    });
  }),

  http.get(apiUrl(API_ENDPOINTS.spendingInsights), ({ request }) =>
    getCurrentUser(request) ? HttpResponse.json([]) : unauthorized(),
  ),
];
