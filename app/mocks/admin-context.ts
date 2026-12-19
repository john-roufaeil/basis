import { HttpResponse } from "msw";
import { admins, type MockAdmin } from "@/mocks/data/admin";

export const ADMIN_SESSION_KEY = "mock_admin_session";

export function makeAdminToken(adminId: string): string {
  return `mock-admin.${adminId}.${crypto.randomUUID()}`;
}

export function getCurrentAdmin(request: Request): MockAdmin | null {
  const header = request.headers.get("Authorization");
  if (!header?.startsWith("Bearer ")) return null;
  const [prefix, adminId] = header.slice(7).split(".");
  if (prefix !== "mock-admin") return null;
  return admins.find((a) => a.id === adminId) ?? null;
}

export const adminUnauthorized = () =>
  HttpResponse.json(
    { detail: "Authentication credentials were not provided." },
    { status: 401 },
  );
