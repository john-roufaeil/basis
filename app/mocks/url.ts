/**
 * Builds the absolute URL an MSW handler must match.
 * - Uses the same base URL the Axios client uses, so the two cannot drift.
 * - Appends the trailing slash that apiClient's request interceptor adds.
 */
const BASE_URL = import.meta.env.VITE_API_BASE_URL.replace(/\/$/, "");

export function apiUrl(endpoint: string): string {
  return `${BASE_URL}${endpoint}/`;
}
