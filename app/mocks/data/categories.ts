export interface MockCategory {
  id: string;
  name: string;
  label: string;
  category_type: "income" | "expense";
  is_fallback: boolean;
  created_at: string;
  updated_at: string;
}

const TS = "2026-01-01T00:00:00Z";

function cat(
  name: string,
  label: string,
  category_type: "income" | "expense",
  is_fallback = false,
): MockCategory {
  return {
    id: `cat-${name}`,
    name,
    label,
    category_type,
    is_fallback,
    created_at: TS,
    updated_at: TS,
  };
}

// Pre-sorted by (category_type, name), the order the real backend returns.
export const categories: MockCategory[] = [
  cat("food", "Food & Groceries", "expense"),
  cat("housing", "Housing & Utilities", "expense"),
  cat("lifestyle", "Lifestyle", "expense"),
  cat("other", "Other", "expense", true),
  cat("savings", "Savings", "expense"),
  cat("transport", "Transport", "expense"),
  cat("freelance", "Freelance", "income"),
  cat("gift", "Gift", "income"),
  cat("investment", "Investment", "income"),
  cat("other_income", "Income", "income", true),
  cat("salary", "Salary", "income"),
  cat("transfers_in", "Transfers In", "income"),
];
