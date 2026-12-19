import { http, HttpResponse } from "msw";
import { API_ENDPOINTS } from "@/lib/constants/api";
import type { AuthTokens, LoginBody, SignupBody } from "@/types/auth";
import { apiUrl } from "@/mocks/url";
import { users } from "@/mocks/data/users";
import { makeAccessToken } from "@/mocks/auth-context";
import type { BankLoginCallbackBody, BankLoginInitiateBody } from "@/types/auth";

const BANK_LOGIN_USER_ID = "u-omar";
const pendingStates = new Set<string>();
const SESSION_KEY = "mock_session";

const ok = () => new HttpResponse(null, { status: 204 });

function findByEmail(email: string) {
  return users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
}

function tokensFor(userId: string): AuthTokens {
  return { access_token: makeAccessToken(userId), user_id: userId };
}

export const authHandlers = [
  http.post(apiUrl(API_ENDPOINTS.authLogin), async ({ request }) => {
    const body = (await request.json()) as LoginBody;
    const user = findByEmail(body.email);
    if (!user || user.password !== body.password) {
      return HttpResponse.json(
        { detail: "No active account found with the given credentials." },
        { status: 401 },
      );
    }
    localStorage.setItem(SESSION_KEY, user.id);
    return HttpResponse.json(tokensFor(user.id));
  }),

  http.post(apiUrl(API_ENDPOINTS.authSignup), async ({ request }) => {
    const body = (await request.json()) as SignupBody;
    if (findByEmail(body.email)) {
      return HttpResponse.json({ detail: "Email already registered." }, { status: 409 });
    }
    const id = `u-${crypto.randomUUID().slice(0, 8)}`;
    users.push({
      id,
      name: body.name,
      email: body.email,
      password: body.password,
      phone: body.phone,
      has_password: true,
      email_verified: false,
    });
    localStorage.setItem(SESSION_KEY, id);
    return HttpResponse.json(tokensFor(id), { status: 201 });
  }),

  http.post(apiUrl(API_ENDPOINTS.authRefresh), () => {
    const userId = localStorage.getItem(SESSION_KEY);
    if (!userId || !users.some((u) => u.id === userId)) {
      return HttpResponse.json({ detail: "Invalid refresh token." }, { status: 401 });
    }
    return HttpResponse.json({ access_token: makeAccessToken(userId) });
  }),

  http.post(apiUrl(API_ENDPOINTS.authLogout), () => {
    localStorage.removeItem(SESSION_KEY);
    return ok();
  }),
  http.post(apiUrl(API_ENDPOINTS.authLogoutAll), ok),
  http.post(apiUrl(API_ENDPOINTS.authVerifyEmailRequest), ok),
  http.post(apiUrl(API_ENDPOINTS.authVerifyEmailConfirm), ok),
  http.post(apiUrl(API_ENDPOINTS.authPasswordResetRequest), ok),
  http.post(apiUrl(API_ENDPOINTS.authPasswordResetConfirm), ok),
  http.post(apiUrl(API_ENDPOINTS.authBankLoginInitiate), async ({ request }) => {
    const body = (await request.json()) as BankLoginInitiateBody;
    if (body.provider_slug !== "mock_bank")
      return HttpResponse.json({ detail: "Unknown provider." }, { status: 400 });
    const state = crypto.randomUUID();
    pendingStates.add(state);
    const code = crypto.randomUUID();
    const authorize_url = `${window.location.origin}/bank-connect/callback?code=${code}&state=${state}`;
    return HttpResponse.json({ state, authorize_url });
  }),

  http.post(apiUrl(API_ENDPOINTS.authBankLoginCallback), async ({ request }) => {
    const body = (await request.json()) as BankLoginCallbackBody;
    if (!pendingStates.delete(body.state))
      return HttpResponse.json({ detail: "Invalid state." }, { status: 400 });
    localStorage.setItem(SESSION_KEY, BANK_LOGIN_USER_ID);
    return HttpResponse.json(tokensFor(BANK_LOGIN_USER_ID));
  }),
];
