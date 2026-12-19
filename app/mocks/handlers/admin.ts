import { http, HttpResponse } from "msw";
import { API_ENDPOINTS } from "@/lib/constants/api";
import type {
  AdminCategoryCreateBody,
  AdminLoginBody,
  AdminProductCreateBody,
  AdminTemplateCreateBody,
  AdminTemplateUpdateBody,
  IssueStatus,
} from "@/types/admin";
import { apiUrl } from "@/mocks/url";
import { admins, products, feedback, issues } from "@/mocks/data/admin";
import { categories, type MockCategory } from "@/mocks/data/categories";
import { starterTemplates } from "@/mocks/data/templates";
import { users } from "@/mocks/data/users";
import { getUserData } from "@/mocks/db";
import {
  ADMIN_SESSION_KEY,
  adminUnauthorized,
  getCurrentAdmin,
  makeAdminToken,
} from "@/mocks/admin-context";

const notFound = () => HttpResponse.json({ detail: "Not found." }, { status: 404 });
const session = (id: string) => {
  const a = admins.find((x) => x.id === id)!;
  return { access_token: makeAdminToken(a.id), admin_id: a.id, role: a.role };
};

function paginate<T>(rows: T[], q: URLSearchParams) {
  const offset = Number(q.get("offset") ?? 0);
  const limit = Number(q.get("limit") ?? 20);
  return {
    count: rows.length,
    next: null,
    previous: null,
    results: rows.slice(offset, offset + limit),
  };
}

function categoryInUse(name: string): boolean {
  return users.some((u) => {
    const d = getUserData(u.id);
    return (
      d.transactions.some((t) => t.category === name) ||
      (d.budget?.allocations ?? []).some((a) => a.category === name)
    );
  });
}

export const adminHandlers = [
  http.post(apiUrl(API_ENDPOINTS.adminAuthLogin), async ({ request }) => {
    const body = (await request.json()) as AdminLoginBody;
    const admin = admins.find(
      (a) => a.email.toLowerCase() === body.email.trim().toLowerCase(),
    );
    if (!admin || admin.password !== body.password)
      return HttpResponse.json({ detail: "Invalid admin credentials." }, { status: 401 });
    localStorage.setItem(ADMIN_SESSION_KEY, admin.id);
    return HttpResponse.json(session(admin.id));
  }),

  http.post(apiUrl(API_ENDPOINTS.adminAuthRefresh), () => {
    const id = localStorage.getItem(ADMIN_SESSION_KEY);
    if (!id || !admins.some((a) => a.id === id))
      return HttpResponse.json({ detail: "Invalid refresh token." }, { status: 401 });
    return HttpResponse.json(session(id));
  }),

  http.post(apiUrl(API_ENDPOINTS.adminAuthLogout), () => {
    localStorage.removeItem(ADMIN_SESSION_KEY);
    return new HttpResponse(null, { status: 204 });
  }),

  // ── Categories (shared with the user app's /categories) ──
  http.get(apiUrl(API_ENDPOINTS.adminCategories), ({ request }) => {
    if (!getCurrentAdmin(request)) return adminUnauthorized();
    const q = new URL(request.url).searchParams;
    const type = q.get("category_type");
    const rows = categories
      .filter((c) => !type || c.category_type === type)
      .sort(
        (a, b) =>
          a.category_type.localeCompare(b.category_type) || a.name.localeCompare(b.name),
      );
    return HttpResponse.json(paginate(rows, q));
  }),

  http.post(apiUrl(API_ENDPOINTS.adminCategories), async ({ request }) => {
    if (!getCurrentAdmin(request)) return adminUnauthorized();
    const b = (await request.json()) as AdminCategoryCreateBody;
    if (categories.some((c) => c.name === b.name))
      return HttpResponse.json(
        { name: ["A category with this name already exists."] },
        { status: 400 },
      );
    const now = new Date().toISOString();
    const cat: MockCategory = {
      id: `cat-${b.name}`,
      name: b.name,
      label: b.label,
      category_type: b.category_type,
      is_fallback: b.is_fallback ?? false,
      created_at: now,
      updated_at: now,
    };
    categories.push(cat);
    return HttpResponse.json(cat, { status: 201 });
  }),

  http.patch(apiUrl(API_ENDPOINTS.adminCategory(":id")), async ({ request, params }) => {
    if (!getCurrentAdmin(request)) return adminUnauthorized();
    const cat = categories.find((c) => c.id === params.id);
    if (!cat) return notFound();
    Object.assign(cat, await request.json(), { updated_at: new Date().toISOString() });
    return HttpResponse.json(cat);
  }),

  http.delete(apiUrl(API_ENDPOINTS.adminCategory(":id")), ({ request, params }) => {
    if (!getCurrentAdmin(request)) return adminUnauthorized();
    const i = categories.findIndex((c) => c.id === params.id);
    if (i < 0) return notFound();
    if (categoryInUse(categories[i].name))
      return HttpResponse.json(
        { detail: "Category is still used by transactions or budget allocations." },
        { status: 409 },
      );
    categories.splice(i, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  // ── Products ──
  http.get(apiUrl(API_ENDPOINTS.adminProducts), ({ request }) => {
    if (!getCurrentAdmin(request)) return adminUnauthorized();
    const q = new URL(request.url).searchParams;
    const active = q.get("is_active");
    const category = q.get("category");
    const rows = products.filter(
      (p) =>
        (active === null || p.is_active === (active === "true")) &&
        (!category || p.categories.includes(category)),
    );
    return HttpResponse.json(paginate(rows, q));
  }),

  http.post(apiUrl(API_ENDPOINTS.adminProducts), async ({ request }) => {
    if (!getCurrentAdmin(request)) return adminUnauthorized();
    const b = (await request.json()) as AdminProductCreateBody;
    const product = {
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      title: b.title,
      description: b.description ?? null,
      categories: b.categories ?? [],
      tags: b.tags ?? [],
      features: b.features ?? null,
      external_link: b.external_link ?? null,
      is_active: b.is_active ?? true,
      created_at: new Date().toISOString(),
    };
    products.unshift(product);
    return HttpResponse.json(product, { status: 201 });
  }),

  http.patch(apiUrl(API_ENDPOINTS.adminProduct(":id")), async ({ request, params }) => {
    if (!getCurrentAdmin(request)) return adminUnauthorized();
    const p = products.find((x) => x.id === params.id);
    if (!p) return notFound();
    Object.assign(p, await request.json());
    return HttpResponse.json(p);
  }),

  http.delete(apiUrl(API_ENDPOINTS.adminProduct(":id")), ({ request, params }) => {
    if (!getCurrentAdmin(request)) return adminUnauthorized();
    const i = products.findIndex((x) => x.id === params.id);
    if (i < 0) return notFound();
    products.splice(i, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  // ── Onboarding templates (shared with the user app's starter templates) ──
  http.get(apiUrl(API_ENDPOINTS.adminOnboardingTemplates), ({ request }) => {
    if (!getCurrentAdmin(request)) return adminUnauthorized();
    return HttpResponse.json(
      starterTemplates.map(({ is_suggested, ...t }) => (void is_suggested, t)),
    );
  }),

  http.post(apiUrl(API_ENDPOINTS.adminOnboardingTemplates), async ({ request }) => {
    if (!getCurrentAdmin(request)) return adminUnauthorized();
    const b = (await request.json()) as AdminTemplateCreateBody;
    if (starterTemplates.some((t) => t.template_key === b.template_key))
      return HttpResponse.json(
        { template_key: ["This key already exists."] },
        { status: 400 },
      );
    const tpl = { ...b, description: b.description ?? "", is_suggested: false };
    starterTemplates.push(tpl);
    return HttpResponse.json(tpl, { status: 201 });
  }),

  http.patch(
    apiUrl(API_ENDPOINTS.adminOnboardingTemplate(":key")),
    async ({ request, params }) => {
      if (!getCurrentAdmin(request)) return adminUnauthorized();
      const tpl = starterTemplates.find((t) => t.template_key === params.key);
      if (!tpl) return notFound();
      Object.assign(tpl, (await request.json()) as AdminTemplateUpdateBody);
      return HttpResponse.json(tpl);
    },
  ),

  http.delete(
    apiUrl(API_ENDPOINTS.adminOnboardingTemplate(":key")),
    ({ request, params }) => {
      if (!getCurrentAdmin(request)) return adminUnauthorized();
      const i = starterTemplates.findIndex((t) => t.template_key === params.key);
      if (i < 0) return notFound();
      starterTemplates.splice(i, 1);
      return new HttpResponse(null, { status: 204 });
    },
  ),

  // ── Feedback (read-only) and issues ──
  http.get(apiUrl(API_ENDPOINTS.adminFeedback), ({ request }) => {
    if (!getCurrentAdmin(request)) return adminUnauthorized();
    const q = new URL(request.url).searchParams;
    const type = q.get("target_type");
    const rating = q.get("rating");
    const from = q.get("from");
    const to = q.get("to");
    const rows = feedback
      .filter(
        (f) =>
          (!type || f.target_type === type) &&
          (!rating || f.rating === Number(rating)) &&
          (!from || f.created_at.slice(0, 10) >= from) &&
          (!to || f.created_at.slice(0, 10) <= to),
      )
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return HttpResponse.json(paginate(rows, q));
  }),

  http.get(apiUrl(API_ENDPOINTS.adminIssues), ({ request }) => {
    if (!getCurrentAdmin(request)) return adminUnauthorized();
    const q = new URL(request.url).searchParams;
    const status = q.get("status");
    const rows = issues
      .filter((i) => !status || i.status === status)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return HttpResponse.json(paginate(rows, q));
  }),

  http.patch(apiUrl(API_ENDPOINTS.adminIssue(":id")), async ({ request, params }) => {
    if (!getCurrentAdmin(request)) return adminUnauthorized();
    const issue = issues.find((i) => i.id === params.id);
    if (!issue) return notFound();
    const { status } = (await request.json()) as { status: IssueStatus };
    issue.status = status;
    issue.resolved_at = status === "resolved" ? new Date().toISOString() : null;
    return HttpResponse.json(issue);
  }),
];
