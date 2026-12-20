import type { User } from "@/types/profile";
import { DEMO_OMAR_EMAIL, DEMO_PASSWORD, DEMO_SARA_EMAIL } from "@/lib/constants/demo";

export interface MockUser extends User {
  password: string;
}

export const users: MockUser[] = [
  {
    // Persona A: established, owns the fullest data set.
    id: "u-sara",
    name: "Sara Hassan",
    email: DEMO_SARA_EMAIL,
    password: DEMO_PASSWORD,
    phone: "+201001234567",
    employment_status: "employed",
    monthly_income: "42000",
    income_steadiness: "steady",
    dependents_count: "1",
    has_password: true,
    email_verified: true,
  },
  {
    // Persona B: mid-way, thinner data.
    id: "u-omar",
    name: "Omar Khaled",
    email: DEMO_OMAR_EMAIL,
    password: DEMO_PASSWORD,
    phone: "+201112345678",
    employment_status: "student",
    monthly_income: "9000",
    income_steadiness: "variable",
    dependents_count: "0",
    has_password: true,
    email_verified: true,
  },
  {
    // Persona C: brand new. Profile fields unset, so login opens the
    // "complete your profile" modal, and gets no budget or data.
    id: "u-nour",
    name: "Nour Adel",
    email: "nour@basis.com",
    password: DEMO_PASSWORD,
    has_password: true,
    email_verified: false,
  },
];
