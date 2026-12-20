/** Public demo credentials for the mock-backed showcase. Keep in sync with the README. */
export const DEMO_PASSWORD = "Demo1234!";
export const DEMO_SARA_EMAIL = "sara@basis.com";
export const DEMO_OMAR_EMAIL = "omar@basis.com";
export const DEMO_ADMIN_EMAIL = "admin@basis.com";
export const DEMO_REVIEWER_EMAIL = "reviewer@basis.com";

/** Mock-backed builds surface demo credentials and one-click access on the splash screen. */
export const IS_DEMO_MODE = import.meta.env.VITE_ENABLE_MOCKS === "true";

/** User profiles surfaced in the splash demo panel. */
export const DEMO_PROFILES = [
  { name: "Sara Hassan", email: DEMO_SARA_EMAIL },
  { name: "Omar Khaled", email: DEMO_OMAR_EMAIL },
] as const;

/** Admin accounts shown next to the admin panel link in the splash demo panel. */
export const DEMO_ADMIN_ACCOUNTS = [
  { role: "super_admin", email: DEMO_ADMIN_EMAIL },
  { role: "reviewer", email: DEMO_REVIEWER_EMAIL },
] as const;
