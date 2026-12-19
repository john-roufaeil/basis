import { http, HttpResponse } from "msw";
import { API_ENDPOINTS } from "@/lib/constants/api";
import { apiUrl } from "@/mocks/url";
import { getCurrentUser, unauthorized } from "@/mocks/auth-context";
import { feedback, issues } from "@/mocks/data/admin";

export const supportHandlers = [
  http.post(apiUrl(API_ENDPOINTS.feedback), async ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const b = (await request.json()) as {
      target_type: string;
      target_id: string;
      rating?: number;
      comment?: string;
    };
    const entry = {
      id: `fb-${crypto.randomUUID().slice(0, 8)}`,
      user_id: user.id,
      target_type: b.target_type,
      target_id: b.target_id,
      rating: b.rating ?? 0,
      comment: b.comment ?? null,
      created_at: new Date().toISOString(),
    };
    feedback.unshift(entry);
    // The user-facing shape has no user_id and allows a null rating.
    const { user_id, ...raw } = entry;
    void user_id;
    return HttpResponse.json({ ...raw, rating: b.rating ?? null }, { status: 201 });
  }),

  http.get(apiUrl(API_ENDPOINTS.issues), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const q = new URL(request.url).searchParams;
    const rows = issues
      .filter((i) => i.user_id === user.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map(({ user_id, ...rest }) => (void user_id, rest));
    const offset = Number(q.get("offset") ?? 0);
    const limit = Number(q.get("limit") ?? 20);
    return HttpResponse.json({
      count: rows.length,
      results: rows.slice(offset, offset + limit),
    });
  }),

  http.post(apiUrl(API_ENDPOINTS.issues), async ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const { description } = (await request.json()) as { description: string };
    if (description.trim().length < 10)
      return HttpResponse.json(
        { description: ["Ensure this field has at least 10 characters."] },
        { status: 400 },
      );
    const issue = {
      id: `is-${crypto.randomUUID().slice(0, 8)}`,
      user_id: user.id,
      description,
      status: "open" as const,
      created_at: new Date().toISOString(),
      resolved_at: null,
    };
    issues.unshift(issue);
    const { user_id, ...raw } = issue;
    void user_id;
    return HttpResponse.json(raw, { status: 201 });
  }),
];
