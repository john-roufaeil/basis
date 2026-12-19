import { http, HttpResponse } from "msw";
import { API_ENDPOINTS } from "@/lib/constants/api";
import { apiUrl } from "@/mocks/url";
import { getCurrentUser, unauthorized } from "@/mocks/auth-context";
import { emit } from "@/mocks/stream";
import {
  getUserData,
  recomputeBalances,
  type MockAccount,
  type MockTx,
} from "@/mocks/db";

interface MockStatementTx {
  transaction_date: string;
  merchant_raw: string | null;
  merchant_normalized: string | null;
  category: string | null;
  amount: string;
  transaction_type: string;
  balance: string | null;
}

interface MockStatement {
  id: string;
  account_id: string | null;
  status: "uploaded" | "extracted" | "normalized" | "approved";
  is_processing: boolean;
  failure_reason: string | null;
  failed_phase: string | null;
  file_size: number | null;
  file_type: string | null;
  bank_name: string | null;
  account_number: string | null;
  start_transaction_date: string | null;
  last_transaction_date: string | null;
  upload_date: string;
  transactions: MockStatementTx[] | null;
}

const statements = new Map<string, MockStatement[]>();
const signatures = new Map<string, Set<string>>();

const list = (userId: string) => {
  let l = statements.get(userId);
  if (!l) statements.set(userId, (l = []));
  return l;
};
const notFound = () => HttpResponse.json({ detail: "Not found." }, { status: 404 });
const pad = (n: number) => String(n).padStart(2, "0");

/** A plausible proposed batch dated in the previous month. */
function proposeTransactions(): MockStatementTx[] {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() - 1;
  const rows: [number, string, string, "credit" | "debit", number][] = [
    [1, "Salary", "salary", "credit", 18000],
    [3, "Rent", "housing", "debit", 5500],
    [5, "Carrefour Market", "food", "debit", 640],
    [8, "Uber", "transport", "debit", 130],
    [11, "Netflix", "lifestyle", "debit", 150],
    [15, "Cairo Kitchen", "food", "debit", 360],
    [19, "Electricity bill", "housing", "debit", 420],
    [24, "Unknown POS purchase", "other", "debit", 275],
  ];
  return rows.map(([day, title, category, type, amount]) => {
    const d = new Date(y, m, day);
    return {
      transaction_date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
      merchant_raw: title,
      merchant_normalized: title,
      category,
      amount: amount.toFixed(2),
      transaction_type: type,
      balance: null,
    };
  });
}

/** Advances uploaded -> extracted -> normalized, emitting statement_status each time. */
function runPipeline(userId: string, st: MockStatement) {
  setTimeout(() => {
    st.status = "extracted";
    emit(userId, "statement_status", { statement_id: st.id });
    setTimeout(() => finishNormalizing(userId, st), 1500);
  }, 1500);
}

function finishNormalizing(userId: string, st: MockStatement) {
  const data = getUserData(userId);
  st.bank_name = "NBE";
  st.account_number = "9990001111";
  // Like the backend: get_or_create the account on bank name + account number.
  let acct = data.accounts.find(
    (a) => a.bank_name === st.bank_name && a.account_number === st.account_number,
  );
  if (!acct) {
    acct = {
      id: `acc-${crypto.randomUUID().slice(0, 8)}`,
      bank_name: st.bank_name,
      account_type: "checking",
      account_number: st.account_number,
      currency: "EGP",
      is_active: true,
      link_type: "manual",
      external_account_id: null,
      created_at: new Date().toISOString(),
      opening_balance: 0,
    } satisfies MockAccount;
    data.accounts.push(acct);
  }
  st.account_id = acct.id;
  st.transactions = proposeTransactions();
  const dates = st.transactions.map((t) => t.transaction_date).sort();
  st.start_transaction_date = dates[0];
  st.last_transaction_date = dates.at(-1)!;
  st.status = "normalized";
  st.is_processing = false;
  emit(userId, "statement_status", { statement_id: st.id });
}

/** Removes ledger rows a statement committed. */
function dropCommittedRows(userId: string, statementId: string) {
  const data = getUserData(userId);
  const touched = new Set(
    data.transactions
      .filter((t) => t.statement_id === statementId)
      .map((t) => t.account_id),
  );
  data.transactions = data.transactions.filter((t) => t.statement_id !== statementId);
  touched.forEach((id) => recomputeBalances(data, id));
}

export const statementsHandlers = [
  http.get(apiUrl(API_ENDPOINTS.statements), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const q = new URL(request.url).searchParams;
    let rows = [...list(user.id)].sort((a, b) =>
      b.upload_date.localeCompare(a.upload_date),
    );
    const accountId = q.get("account_id");
    if (accountId) rows = rows.filter((s) => s.account_id === accountId);
    const status = q.get("status");
    if (status) rows = rows.filter((s) => s.status === status);
    const offset = Number(q.get("offset") ?? 0);
    const limit = Number(q.get("limit") ?? 20);
    return HttpResponse.json({
      count: rows.length,
      next: null,
      previous: null,
      results: rows.slice(offset, offset + limit),
    });
  }),

  http.post(apiUrl(API_ENDPOINTS.statements), async ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const file = (await request.formData()).get("file");
    if (!(file instanceof File))
      return HttpResponse.json({ file: ["No file was submitted."] }, { status: 400 });
    const sig = `${file.name}:${file.size}`;
    const seen = signatures.get(user.id) ?? new Set<string>();
    if (seen.has(sig))
      return HttpResponse.json(
        { detail: "This statement was already uploaded." },
        { status: 409 },
      );
    seen.add(sig);
    signatures.set(user.id, seen);

    const st: MockStatement = {
      id: `st-${crypto.randomUUID().slice(0, 8)}`,
      account_id: null,
      status: "uploaded",
      is_processing: true,
      failure_reason: null,
      failed_phase: null,
      file_size: file.size,
      file_type: file.type || null,
      bank_name: null,
      account_number: null,
      start_transaction_date: null,
      last_transaction_date: null,
      upload_date: new Date().toISOString(),
      transactions: null,
    };
    list(user.id).push(st);
    runPipeline(user.id, st);
    return HttpResponse.json(st, { status: 201 });
  }),

  http.get(apiUrl(API_ENDPOINTS.statement(":id")), ({ request, params }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const st = list(user.id).find((s) => s.id === params.id);
    return st ? HttpResponse.json(st) : notFound();
  }),

  http.delete(apiUrl(API_ENDPOINTS.statement(":id")), ({ request, params }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const st = list(user.id).find((s) => s.id === params.id);
    if (!st) return notFound();
    dropCommittedRows(user.id, st.id);
    statements.set(
      user.id,
      list(user.id).filter((s) => s.id !== st.id),
    );
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(apiUrl(API_ENDPOINTS.statementsBulkDelete), async ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const { ids } = (await request.json()) as { ids: string[] };
    const deleted: string[] = [];
    const skipped: { id: string; reason: string }[] = [];
    for (const id of ids) {
      if (list(user.id).some((s) => s.id === id)) {
        dropCommittedRows(user.id, id);
        deleted.push(id);
      } else skipped.push({ id, reason: "not_found" });
    }
    statements.set(
      user.id,
      list(user.id).filter((s) => !deleted.includes(s.id)),
    );
    return HttpResponse.json({ deleted, skipped });
  }),

  // Retry: re-run the pipeline unless already approved or still processing.
  http.patch(apiUrl(API_ENDPOINTS.statement(":id")), ({ request, params }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const st = list(user.id).find((s) => s.id === params.id);
    if (!st) return notFound();
    const fail = (code: string) =>
      HttpResponse.json({ error: { code, message: code } }, { status: 422 });
    if (st.status === "approved") return fail("already_approved");
    if (st.is_processing) return fail("already_processing");
    st.failure_reason = null;
    st.failed_phase = null;
    st.is_processing = true;
    runPipeline(user.id, st);
    return HttpResponse.json(st);
  }),

  // Approve: commit the reviewed rows to the ledger.
  http.post(apiUrl("/statements/:id/transactions"), async ({ request, params }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const st = list(user.id).find((s) => s.id === params.id);
    if (!st) return notFound();
    if (st.status === "approved")
      return HttpResponse.json(
        { error: { code: "already_approved", message: "already_approved" } },
        { status: 422 },
      );
    const body = (await request.json()) as {
      account_id?: string;
      transactions: (MockStatementTx & { amount: number | string })[];
    };
    const data = getUserData(user.id);
    const accountId = body.account_id ?? st.account_id;
    const acct = data.accounts.find((a) => a.id === accountId);
    if (!acct)
      return HttpResponse.json({ account_id: ["Invalid account."] }, { status: 400 });

    const resolved = body.transactions.map((t) => {
      const tx: MockTx = {
        id: `tx-${crypto.randomUUID().slice(0, 8)}`,
        account_id: acct.id,
        statement_id: st.id,
        transaction_date: t.transaction_date,
        merchant_raw: t.merchant_raw,
        merchant_normalized: t.merchant_normalized ?? t.merchant_raw,
        category: t.category,
        amount: Number(t.amount).toFixed(2),
        currency: acct.currency,
        is_recurring: false,
        confidence_score: null,
        source: "statement",
        balance: null,
        transaction_type: t.transaction_type,
        created_at: new Date().toISOString(),
      };
      data.transactions.push(tx);
      return { transaction_id: tx.id };
    });
    recomputeBalances(data, acct.id);
    st.account_id = acct.id;
    st.status = "approved";
    return HttpResponse.json({ statement_status: "approved", resolved });
  }),

  http.get(apiUrl(API_ENDPOINTS.statementOcrResult(":id")), ({ request, params }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const st = list(user.id).find((s) => s.id === params.id);
    if (!st || st.status === "uploaded") return notFound();
    return HttpResponse.json({
      statement_id: st.id,
      ocr_engine: "mock-ocr-1",
      confidence_score: 0.94,
      processed_at: st.upload_date,
      artifact_url: `/statements/${st.id}/ocr-result/download/`,
    });
  }),

  http.get(
    apiUrl(API_ENDPOINTS.statementOcrArtifactDownload(":id")),
    ({ request, params }) => {
      const user = getCurrentUser(request);
      if (!user) return unauthorized();
      if (!list(user.id).some((s) => s.id === params.id)) return notFound();
      return new HttpResponse("# Statement\n\nExtracted text (mock).\n", {
        headers: { "Content-Type": "text/markdown" },
      });
    },
  ),
];
