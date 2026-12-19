import { http, HttpResponse } from "msw";
import { apiUrl } from "@/mocks/url";
import { API_ENDPOINTS } from "@/lib/constants/api";
import { categories } from "@/mocks/data/categories";
import { starterTemplates } from "@/mocks/data/templates";
import { getCurrentUser, unauthorized } from "@/mocks/auth-context";
import { buildAllocations, getUserData } from "@/mocks/db";
import type { AllocationInput, CreateBudgetBody, UpdateBudgetBody } from "@/types/budget";
const history = new Map<string, unknown[]>();
export const getHistory = (userId: string) => history.get(userId) ?? [];
import type { Budget } from "@/types/budget";

function recordHistory(userId: string, budget: Budget, via: string) {
  const list = history.get(userId) ?? [];
  list.unshift({
    id: crypto.randomUUID(),
    previous_values: {
      allocations: budget.allocations.map((a) => ({
        category: a.category,
        allocated_percentage: a.allocated_percentage,
        allocated_amount: a.allocated_amount,
      })),
    },
    changed_via: via,
    changed_at: new Date().toISOString(),
  });
  history.set(userId, list);
}

const sumsTo100 = (a: AllocationInput[]) =>
  a.reduce((s, x) => s + x.allocated_percentage, 0) === 100;

const invalidSum = () =>
  HttpResponse.json(
    { detail: "Allocation percentages must sum to 100." },
    { status: 422 },
  );

export const budgetHandlers = [
  http.get(apiUrl(API_ENDPOINTS.categories), () =>
    HttpResponse.json(
      [...categories].sort(
        (a, b) =>
          a.category_type.localeCompare(b.category_type) || a.name.localeCompare(b.name),
      ),
    ),
  ),

  http.get(apiUrl(API_ENDPOINTS.budgetStarterTemplates), () =>
    HttpResponse.json(starterTemplates),
  ),

  http.get(apiUrl(API_ENDPOINTS.budget), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const { budget } = getUserData(user.id);
    return budget
      ? HttpResponse.json(budget)
      : HttpResponse.json({ detail: "Not found." }, { status: 404 });
  }),

  http.post(apiUrl(API_ENDPOINTS.budget), async ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const body = (await request.json()) as CreateBudgetBody;
    if (!sumsTo100(body.allocations)) return invalidSum();
    const data = getUserData(user.id);
    if (data.budget) recordHistory(user.id, data.budget, "onboarding");
    data.budget = {
      id: `budget-${user.id}`,
      selected_template_key: body.selected_template_key,
      allocations: buildAllocations(user.monthly_income, body.allocations),
    };
    return HttpResponse.json(data.budget, { status: 201 });
  }),

  http.patch(apiUrl(API_ENDPOINTS.budget), async ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const data = getUserData(user.id);
    if (!data.budget) return HttpResponse.json({ detail: "Not found." }, { status: 404 });
    const body = (await request.json()) as UpdateBudgetBody;
    if (body.allocations && !sumsTo100(body.allocations)) return invalidSum();
    if (body.name !== undefined) data.budget.name = body.name;
    if (body.selected_template_key !== undefined)
      data.budget.selected_template_key = body.selected_template_key;
    recordHistory(user.id, data.budget, body.changed_via);
    if (body.allocations)
      data.budget.allocations = buildAllocations(user.monthly_income, body.allocations);
    return HttpResponse.json(data.budget);
  }),

  http.get(apiUrl(API_ENDPOINTS.budgetHistory), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const q = new URL(request.url).searchParams;
    const all = getHistory(user.id);
    const offset = Number(q.get("offset") ?? 0);
    const limit = Number(q.get("limit") ?? 12);
    return HttpResponse.json({
      count: all.length,
      results: all.slice(offset, offset + limit),
    });
  }),
];
