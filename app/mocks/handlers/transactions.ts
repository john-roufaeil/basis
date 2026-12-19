import { http, HttpResponse } from "msw";
import { API_ENDPOINTS } from "@/lib/constants/api";
import { apiUrl } from "@/mocks/url";
import { getCurrentUser, unauthorized } from "@/mocks/auth-context";
import { getUserData, recomputeBalances, type MockTx } from "@/mocks/db";

const notFound = () => HttpResponse.json({ detail: "Not found." }, { status: 404 });
const isCredit = (t: MockTx) => t.transaction_type === "credit";

export const transactionsHandlers = [
  http.get(apiUrl(API_ENDPOINTS.transactions), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const q = new URL(request.url).searchParams;
    let rows = [...getUserData(user.id).transactions];

    const type = q.get("type");
    if (type) rows = rows.filter((t) => (type === "income") === isCredit(t));
    const category = q.get("category");
    if (category) rows = rows.filter((t) => t.category === category);
    const accountId = q.get("account_id");
    if (accountId) rows = rows.filter((t) => t.account_id === accountId);
    const from = q.get("from");
    if (from) rows = rows.filter((t) => t.transaction_date >= from);
    const to = q.get("to");
    if (to) rows = rows.filter((t) => t.transaction_date <= to);
    const min = q.get("min_amount");
    if (min) rows = rows.filter((t) => Number(t.amount) >= Number(min));
    const max = q.get("max_amount");
    if (max) rows = rows.filter((t) => Number(t.amount) <= Number(max));
    const search = q.get("search")?.toLowerCase();
    if (search)
      rows = rows.filter((t) =>
        (t.merchant_normalized ?? "").toLowerCase().includes(search),
      );
    const source = q.get("source");
    if (source) rows = rows.filter((t) => t.source === source);
    const recurring = q.get("is_recurring");
    if (recurring) rows = rows.filter((t) => t.is_recurring === (recurring === "true"));

    const dir = q.get("sort") === "transaction_date" ? 1 : -1;
    rows.sort(
      (a, b) =>
        dir * a.transaction_date.localeCompare(b.transaction_date) ||
        dir * a.created_at.localeCompare(b.created_at),
    );

    const offset = Number(q.get("offset") ?? 0);
    const limit = Number(q.get("limit") ?? 20);
    return HttpResponse.json({
      count: rows.length,
      next: null,
      previous: null,
      results: rows.slice(offset, offset + limit),
    });
  }),

  http.post(apiUrl(API_ENDPOINTS.transactions), async ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const b = (await request.json()) as {
      account_id: string;
      transaction_date: string;
      merchant_raw: string;
      category: string;
      amount: number;
      transaction_type: string;
      is_recurring: boolean;
    };
    const data = getUserData(user.id);
    const acct = data.accounts.find((a) => a.id === b.account_id);
    if (!acct)
      return HttpResponse.json({ account_id: ["Invalid account."] }, { status: 400 });
    if (acct.link_type === "synced")
      return HttpResponse.json(
        { detail: "Synced accounts are read-only." },
        { status: 403 },
      );
    const tx: MockTx = {
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      account_id: b.account_id,
      statement_id: null,
      transaction_date: b.transaction_date,
      merchant_raw: b.merchant_raw,
      merchant_normalized: b.merchant_raw,
      category: b.category,
      amount: Number(b.amount).toFixed(2),
      currency: acct.currency,
      is_recurring: b.is_recurring,
      confidence_score: null,
      source: "manual",
      balance: null,
      transaction_type: b.transaction_type,
      created_at: new Date().toISOString(),
    };
    data.transactions.push(tx);
    recomputeBalances(data, tx.account_id);
    return HttpResponse.json(tx, { status: 201 });
  }),

  http.patch(apiUrl(API_ENDPOINTS.transaction(":id")), async ({ request, params }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const data = getUserData(user.id);
    const tx = data.transactions.find((t) => t.id === params.id);
    if (!tx) return notFound();
    const b = (await request.json()) as Record<string, unknown>;
    if (tx.source === "synced") {
      // Synced rows only allow category and is_recurring edits.
      const blocked = Object.keys(b).some(
        (k) => k !== "category" && k !== "is_recurring",
      );
      if (blocked)
        return HttpResponse.json(
          { detail: "Synced transactions are read-only." },
          { status: 403 },
        );
    }
    if (b.transaction_date !== undefined)
      tx.transaction_date = String(b.transaction_date);
    if (b.merchant_raw !== undefined) {
      tx.merchant_raw = String(b.merchant_raw);
      tx.merchant_normalized = String(b.merchant_raw);
    }
    if (b.category !== undefined) tx.category = String(b.category);
    if (b.amount !== undefined) tx.amount = Number(b.amount).toFixed(2);
    if (b.transaction_type !== undefined)
      tx.transaction_type = String(b.transaction_type);
    if (b.is_recurring !== undefined) tx.is_recurring = Boolean(b.is_recurring);
    recomputeBalances(data, tx.account_id);
    return HttpResponse.json(tx);
  }),

  http.delete(apiUrl(API_ENDPOINTS.transaction(":id")), ({ request, params }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const data = getUserData(user.id);
    const tx = data.transactions.find((t) => t.id === params.id);
    if (!tx) return notFound();
    if (tx.source === "synced")
      return HttpResponse.json(
        { detail: "Synced transactions cannot be deleted." },
        { status: 403 },
      );
    data.transactions = data.transactions.filter((t) => t.id !== tx.id);
    recomputeBalances(data, tx.account_id);
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(apiUrl(API_ENDPOINTS.transactionsBulkDelete), async ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const { ids } = (await request.json()) as { ids: string[] };
    const data = getUserData(user.id);
    const deleted: string[] = [];
    const skipped: { id: string; reason: string }[] = [];
    for (const id of ids) {
      const tx = data.transactions.find((t) => t.id === id);
      if (!tx) skipped.push({ id, reason: "not_found" });
      else if (tx.source === "synced") skipped.push({ id, reason: "synced" });
      else deleted.push(id);
    }
    const touched = new Set(
      data.transactions.filter((t) => deleted.includes(t.id)).map((t) => t.account_id),
    );
    data.transactions = data.transactions.filter((t) => !deleted.includes(t.id));
    touched.forEach((accountId) => recomputeBalances(data, accountId));
    return HttpResponse.json({ deleted, skipped });
  }),
];
