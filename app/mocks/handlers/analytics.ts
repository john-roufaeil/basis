import { http, HttpResponse } from "msw";
import { API_ENDPOINTS } from "@/lib/constants/api";
import type { AnomalyFlag } from "@/types/anomaly";
import { apiUrl } from "@/mocks/url";
import { getCurrentUser, unauthorized } from "@/mocks/auth-context";
import { getUserData } from "@/mocks/db";

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Anomalies are per-user and mutable (resolve toggles), so they get their own store,
// seeded lazily from the user's real accounts so account_id stays valid.
const anomalies = new Map<string, AnomalyFlag[]>();

function getAnomalies(userId: string): AnomalyFlag[] {
  let list = anomalies.get(userId);
  if (list) return list;
  const accountId = getUserData(userId).accounts[0]?.id ?? null;
  const month = ymd(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const now = new Date().toISOString();
  list =
    userId === "u-sara" && accountId
      ? [
          {
            id: "an-sara-1",
            transaction_id: null,
            account_id: accountId,
            category: "lifestyle",
            month,
            amount: 2400,
            reason: "Lifestyle spending is well above your 6-month average.",
            severity: "high",
            resolved: false,
            detected_at: now,
          },
          {
            id: "an-sara-2",
            transaction_id: null,
            account_id: accountId,
            category: "food",
            month,
            amount: 3100,
            reason: "Food spending is trending above its budget.",
            severity: "medium",
            resolved: false,
            detected_at: now,
          },
        ]
      : userId === "u-omar" && accountId
        ? [
            {
              id: "an-omar-1",
              transaction_id: null,
              account_id: accountId,
              category: "food",
              month,
              amount: 900,
              reason: "Food spending is higher than usual this month.",
              severity: "low",
              resolved: false,
              detected_at: now,
            },
          ]
        : [];
  anomalies.set(userId, list);
  return list;
}

export const analyticsHandlers = [
  // Derived from the ledger: every is_recurring expense, grouped by merchant.
  http.get(apiUrl(API_ENDPOINTS.recurringCharges), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const accountId = new URL(request.url).searchParams.get("account_id");
    const rows = getUserData(user.id).transactions.filter(
      (t) =>
        t.is_recurring &&
        t.transaction_type !== "credit" &&
        (!accountId || t.account_id === accountId),
    );
    const byMerchant = new Map<string, typeof rows>();
    for (const t of rows) {
      const key = t.merchant_normalized ?? "Unknown";
      byMerchant.set(key, [...(byMerchant.get(key) ?? []), t]);
    }
    const charges = [...byMerchant.entries()].map(([merchant, txs]) => {
      const last = txs
        .map((t) => t.transaction_date)
        .sort()
        .at(-1)!;
      const next = new Date(last);
      next.setMonth(next.getMonth() + 1);
      const avg = txs.reduce((s, t) => s + Number(t.amount), 0) / txs.length;
      return {
        id: `rc-${merchant.toLowerCase().replace(/\W+/g, "-")}`,
        merchant_normalized: merchant,
        frequency: "monthly",
        avg_amount: avg.toFixed(2),
        last_occurrence_date: last,
        next_expected_date: ymd(next),
      };
    });
    return HttpResponse.json(charges);
  }),

  http.get(apiUrl(API_ENDPOINTS.anomalies), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const q = new URL(request.url).searchParams;
    let list = getAnomalies(user.id);
    const accountId = q.get("account_id");
    if (accountId) list = list.filter((a) => a.account_id === accountId);
    const severity = q.get("severity");
    if (severity) list = list.filter((a) => a.severity === severity);
    const resolved = q.get("resolved");
    if (resolved) list = list.filter((a) => a.resolved === (resolved === "true"));
    return HttpResponse.json(list);
  }),

  http.patch(apiUrl(API_ENDPOINTS.anomaly(":id")), async ({ request, params }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const flag = getAnomalies(user.id).find((a) => a.id === params.id);
    if (!flag) return HttpResponse.json({ detail: "Not found." }, { status: 404 });
    flag.resolved = ((await request.json()) as { resolved: boolean }).resolved;
    return HttpResponse.json(flag);
  }),
];
