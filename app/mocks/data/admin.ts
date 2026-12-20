import {
  DEMO_ADMIN_EMAIL,
  DEMO_PASSWORD,
  DEMO_REVIEWER_EMAIL,
} from "@/lib/constants/demo";
import type {
  AdminIssue,
  AdminProduct,
  AdminFeedbackEntry,
  AdminRole,
} from "@/types/admin";

export interface MockAdmin {
  id: string;
  email: string;
  password: string;
  role: AdminRole;
}

export const admins: MockAdmin[] = [
  {
    id: "a-reviewer",
    email: DEMO_REVIEWER_EMAIL,
    password: DEMO_PASSWORD,
    role: "reviewer",
  },
  {
    id: "a-root",
    email: DEMO_ADMIN_EMAIL,
    password: DEMO_PASSWORD,
    role: "super_admin",
  },
];

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

export const products: AdminProduct[] = [
  {
    id: "prod-1",
    title: "High-Yield Savings Certificate",
    description: "Fixed-rate certificate for long-term savers.",
    categories: ["savings"],
    tags: ["low-risk", "fixed-rate"],
    features: { rate: "18%", term_months: 36 },
    external_link: null,
    is_active: true,
    created_at: daysAgo(60),
  },
  {
    id: "prod-2",
    title: "Student Starter Account",
    description: "No-fee checking account for students.",
    categories: ["lifestyle"],
    tags: ["student"],
    features: null,
    external_link: null,
    is_active: true,
    created_at: daysAgo(45),
  },
  {
    id: "prod-3",
    title: "Home Utilities Autopay",
    description: "Automate rent and utility payments.",
    categories: ["housing"],
    tags: ["autopay"],
    features: null,
    external_link: null,
    is_active: false,
    created_at: daysAgo(30),
  },
];

export const feedback: AdminFeedbackEntry[] = [
  {
    id: "fb-1",
    user_id: "u-sara",
    target_type: "message",
    target_id: "msg-1",
    rating: 5,
    comment: "Very clear breakdown.",
    created_at: daysAgo(3),
  },
  {
    id: "fb-2",
    user_id: "u-omar",
    target_type: "message",
    target_id: "msg-2",
    rating: 2,
    comment: "Did not answer my question.",
    created_at: daysAgo(2),
  },
  {
    id: "fb-3",
    user_id: "u-sara",
    target_type: "product",
    target_id: "prod-1",
    rating: 4,
    comment: null,
    created_at: daysAgo(1),
  },
];

export const issues: AdminIssue[] = [
  {
    id: "is-1",
    user_id: "u-sara",
    description: "Statement upload got stuck on processing.",
    status: "open",
    created_at: daysAgo(4),
    resolved_at: null,
  },
  {
    id: "is-2",
    user_id: "u-omar",
    description: "Dashboard shows the wrong currency symbol.",
    status: "in_review",
    created_at: daysAgo(6),
    resolved_at: null,
  },
  {
    id: "is-3",
    user_id: "u-nour",
    description: "Could not verify my email.",
    status: "resolved",
    created_at: daysAgo(10),
    resolved_at: daysAgo(8),
  },
];
