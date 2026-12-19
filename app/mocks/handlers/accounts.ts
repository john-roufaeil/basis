import { http, HttpResponse } from "msw";
import { API_ENDPOINTS } from "@/lib/constants/api";
import type { CreateBankAccountBody } from "@/types/account";
import { apiUrl } from "@/mocks/url";
import { getCurrentUser, unauthorized } from "@/mocks/auth-context";
import { getUserData, toPublicAccount, type MockAccount } from "@/mocks/db";

export const accountsHandlers = [
  http.get(apiUrl(API_ENDPOINTS.accounts), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const data = getUserData(user.id);
    return HttpResponse.json(data.accounts.map((a) => toPublicAccount(data, a)));
  }),

  http.post(apiUrl(API_ENDPOINTS.accounts), async ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const body = (await request.json()) as CreateBankAccountBody;
    const data = getUserData(user.id);
    const acct: MockAccount = {
      id: `acc-${crypto.randomUUID().slice(0, 8)}`,
      bank_name: body.bank_name,
      account_type: body.account_type,
      account_number: body.account_number,
      currency: body.currency,
      is_active: true,
      link_type: "manual",
      external_account_id: null,
      created_at: new Date().toISOString(),
      opening_balance: 0,
    };
    data.accounts.push(acct);
    return HttpResponse.json(toPublicAccount(data, acct), { status: 201 });
  }),

  http.delete(apiUrl(API_ENDPOINTS.account(":id")), ({ request, params }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const data = getUserData(user.id);
    const acct = data.accounts.find((a) => a.id === params.id);
    if (!acct) return HttpResponse.json({ detail: "Not found." }, { status: 404 });
    if (acct.link_type === "synced")
      return HttpResponse.json(
        { detail: "Synced accounts cannot be deleted." },
        { status: 403 },
      );
    data.accounts = data.accounts.filter((a) => a.id !== acct.id);
    data.transactions = data.transactions.filter((t) => t.account_id !== acct.id);
    return new HttpResponse(null, { status: 204 });
  }),
];
