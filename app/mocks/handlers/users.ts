import { http, HttpResponse } from "msw";
import { API_ENDPOINTS } from "@/lib/constants/api";
import type { UpdateProfileBody, User } from "@/types/profile";
import { apiUrl } from "@/mocks/url";
import { users, type MockUser } from "@/mocks/data/users";
import { getCurrentUser, unauthorized } from "@/mocks/auth-context";

interface RawConsent {
  id: string;
  consent_type: string;
  policy_version: string;
  granted_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

interface RawPreferences {
  language: string;
  currency_display_format: string;
  date_format: string;
  budget_cycle_start_day: number;
  default_view: string;
  retain_raw_documents: boolean;
  updated_at: string;
}

const preferences = new Map<string, RawPreferences>();

function getPrefs(userId: string): RawPreferences {
  let prefs = preferences.get(userId);
  if (!prefs) {
    prefs = {
      language: "en",
      currency_display_format: "symbol",
      date_format: "DD/MM/YYYY",
      budget_cycle_start_day: 1,
      default_view: "dashboard",
      retain_raw_documents: true,
      updated_at: new Date().toISOString(),
    };
    preferences.set(userId, prefs);
  }
  return prefs;
}

const SEED_TS = "2026-01-01T09:00:00Z";

function grant(userId: string, type: string): RawConsent {
  return {
    id: `consent-${userId}-${type}`,
    consent_type: type,
    policy_version: "v2.0",
    granted_at: SEED_TS,
    revoked_at: null,
    created_at: SEED_TS,
  };
}

// Append-only history per user, oldest first (we reverse on read).
const consents = new Map<string, RawConsent[]>([
  ["u-sara", [grant("u-sara", "terms_of_service"), grant("u-sara", "data_processing")]],
  ["u-omar", [grant("u-omar", "terms_of_service"), grant("u-omar", "data_processing")]],
  ["u-nour", [grant("u-nour", "terms_of_service")]],
]);

function toPublicUser(user: MockUser): User {
  const { password, ...publicUser } = user;
  void password;
  return publicUser;
}

export const usersHandlers = [
  http.get(apiUrl(API_ENDPOINTS.usersMe), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    return HttpResponse.json(toPublicUser(user));
  }),

  http.patch(apiUrl(API_ENDPOINTS.usersMe), async ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    Object.assign(user, (await request.json()) as UpdateProfileBody);
    return HttpResponse.json(toPublicUser(user));
  }),

  http.delete(apiUrl(API_ENDPOINTS.usersMe), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    users.splice(users.indexOf(user), 1);
    consents.delete(user.id);
    localStorage.removeItem("mock_session");
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(apiUrl(API_ENDPOINTS.usersMeDataExport), ({ request }) => {
    if (!getCurrentUser(request)) return unauthorized();
    return new HttpResponse(null, { status: 202 });
  }),

  http.get(apiUrl(API_ENDPOINTS.usersMeConsent), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    return HttpResponse.json([...(consents.get(user.id) ?? [])].reverse());
  }),

  http.post(apiUrl(API_ENDPOINTS.usersMeConsent), async ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const body = (await request.json()) as {
      consent_type: string;
      policy_version: string;
    };
    const now = new Date().toISOString();
    const record: RawConsent = {
      id: crypto.randomUUID(),
      consent_type: body.consent_type,
      policy_version: body.policy_version,
      granted_at: now,
      revoked_at: null,
      created_at: now,
    };
    consents.set(user.id, [...(consents.get(user.id) ?? []), record]);
    return HttpResponse.json(record, { status: 201 });
  }),

  http.delete(
    apiUrl(API_ENDPOINTS.usersMeConsentRevoke(":id")),
    ({ request, params }) => {
      const user = getCurrentUser(request);
      if (!user) return unauthorized();
      const target = consents.get(user.id)?.find((c) => c.id === params.id);
      if (!target) return HttpResponse.json({ detail: "Not found." }, { status: 404 });
      const now = new Date().toISOString();
      // Append-only: add a revoke event, never mutate the grant row.
      consents.get(user.id)!.push({
        id: crypto.randomUUID(),
        consent_type: target.consent_type,
        policy_version: target.policy_version,
        granted_at: null,
        revoked_at: now,
        created_at: now,
      });
      return new HttpResponse(null, { status: 204 });
    },
  ),

  http.get(apiUrl(API_ENDPOINTS.usersMePreferences), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    return HttpResponse.json(getPrefs(user.id));
  }),

  http.patch(apiUrl(API_ENDPOINTS.usersMePreferences), async ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const prefs = getPrefs(user.id);
    Object.assign(prefs, (await request.json()) as Partial<RawPreferences>, {
      updated_at: new Date().toISOString(),
    });
    return HttpResponse.json(prefs);
  }),
];
