import { HttpResponse } from "msw";
import { users, type MockUser } from "@/mocks/data/users";

export function makeAccessToken(userId: string): string {
  return `mock-access.${userId}.${crypto.randomUUID()}`;
}

/** Resolves the caller from the Bearer token, like the real backend does. */
export function getCurrentUser(request: Request): MockUser | null {
  const header = request.headers.get("Authorization");
  if (!header?.startsWith("Bearer ")) return null;
  const [prefix, userId] = header.slice(7).split(".");
  if (prefix !== "mock-access") return null;
  return users.find((u) => u.id === userId) ?? null;
}

export function unauthorized() {
  return HttpResponse.json(
    { detail: "Authentication credentials were not provided." },
    { status: 401 },
  );
}
