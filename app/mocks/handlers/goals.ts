import { http, HttpResponse } from "msw";
import { API_ENDPOINTS } from "@/lib/constants/api";
import { apiUrl } from "@/mocks/url";
import { getCurrentUser, unauthorized } from "@/mocks/auth-context";
import { getUserData } from "@/mocks/db";

const notFound = () => HttpResponse.json({ detail: "Not found." }, { status: 404 });

export const goalsHandlers = [
  // Upsert: body is wrapped in a top-level `goal` key.
  http.patch(apiUrl(API_ENDPOINTS.dashboardGoal), async ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const { goal } = (await request.json()) as {
      goal: { name: string; target_amount: number; target_months: number };
    };
    const data = getUserData(user.id);
    data.goal = { ...goal, saved_so_far: data.goal?.saved_so_far ?? 0 };
    return HttpResponse.json(data.goal);
  }),

  http.get(apiUrl(API_ENDPOINTS.savingsProgress), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const { goal } = getUserData(user.id);
    if (!goal) return notFound();
    const pct = Math.min(100, Math.round((goal.saved_so_far / goal.target_amount) * 100));
    const projected = new Date();
    projected.setMonth(projected.getMonth() + goal.target_months);
    return HttpResponse.json({
      goal: {
        name: goal.name,
        target_amount: goal.target_amount,
        months_remaining: goal.target_months,
      },
      saved_so_far: goal.saved_so_far,
      percentage_complete: pct,
      projected_completion_date: projected.toISOString().slice(0, 10),
      on_track: pct >= 25,
    });
  }),

  http.delete(apiUrl(API_ENDPOINTS.goal), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    getUserData(user.id).goal = null;
    return new HttpResponse(null, { status: 204 });
  }),
];
