import { products } from "@/mocks/data/admin";
import { getUserData, toPublicAccount, type MockTx } from "@/mocks/db";
import {
  GOLD,
  FUND,
  USD,
  buildAllocation,
  instrumentOf,
} from "@/mocks/handlers/investments";

export interface MockReply {
  content: string;
  widget: { type: string | null; payload: unknown };
  suggestions: string[];
}

const isCredit = (t: MockTx) => t.transaction_type === "credit";
const sum = (rows: MockTx[]) => rows.reduce((s, t) => s + Number(t.amount), 0);
const has = (text: string, words: string[]) => words.some((w) => text.includes(w));

export function buildReply(userId: string, text: string): MockReply {
  const q = text.toLowerCase();
  const data = getUserData(userId);
  const none = { type: null, payload: null };

  if (has(q, ["allocation", "split", "plan", "ميزانية"])) {
    if (!data.budget)
      return {
        content:
          "You don't have a budget plan yet. Create one from the dashboard and I can help you tune it.",
        widget: none,
        suggestions: ["Help me plan my savings"],
      };
    return {
      content:
        "Here's your current split. Adjust the sliders and confirm to update your plan.",
      widget: {
        type: "allocation_slider",
        payload: {
          allocations: data.budget.allocations.map((a) => ({
            category: a.category,
            percentage: a.allocated_percentage,
          })),
        },
      },
      suggestions: ["Why this split?", "Show my spending breakdown"],
    };
  }

  if (has(q, ["invest", "gold", "fund", "استثمار"])) {
    const typed = Number(q.match(/\d[\d,]*/)?.[0]?.replace(/,/g, ""));
    const confirmed = typed > 0 ? typed : 50000;
    const allocations = [
      [GOLD, 50],
      [FUND, 30],
      [USD, 20],
    ].map(([id, pct], i) =>
      buildAllocation(instrumentOf(id as string)!, pct as number, confirmed, i + 1),
    );
    return {
      content:
        "Here's an illustrative investment split. Adjust the sliders, then save it to your plans.",
      widget: {
        type: "investment_plan",
        payload: {
          confirmed_amount: confirmed,
          currency: "EGP",
          allocations,
          total_allocated:
            Math.round(
              allocations.reduce((n, a) => n + a.actual_allocated_amount, 0) * 100,
            ) / 100,
          total_remainder:
            Math.round(
              allocations.reduce((n, a) => n + a.unallocated_remainder, 0) * 100,
            ) / 100,
          disclaimer: "Illustrative mock plan, not financial advice.",
        },
      },
      suggestions: ["Show my spending breakdown", "Help me plan my savings"],
    };
  }

  if (has(q, ["save", "saving", "ادخار", "توفير"])) {
    const balance = data.accounts.reduce(
      (s, a) => s + Number(toPublicAccount(data, a).current_balance),
      0,
    );
    const monthly =
      data.budget?.allocations.find((a) => a.category === "savings")?.allocated_amount ||
      3000;
    return {
      content:
        "Here's how your savings could grow over the next year. Drag the slider to try different amounts.",
      widget: {
        type: "savings_slider",
        payload: {
          currency: "EGP",
          current_balance: Math.round(balance),
          default_monthly_savings: monthly,
        },
      },
      suggestions: ["What if I save 20% more each month?", "Show my spending breakdown"],
    };
  }

  if (has(q, ["product", "recommend", "منتج"])) {
    const picks = products.filter((p) => p.is_active).slice(0, 3);
    return {
      content: "These products look like a good fit for your goals.",
      widget: {
        type: "product_card",
        payload: {
          products: picks.map((p, i) => ({
            product_id: p.id,
            product_name: p.title,
            similarity: [0.92, 0.87, 0.81][i] ?? 0.8,
          })),
        },
      },
      suggestions: ["Help me plan my savings"],
    };
  }

  if (has(q, ["recent", "transaction", "history", "purchase", "معاملات"])) {
    const rows = [...data.transactions]
      .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date))
      .slice(0, 5);
    if (rows.length > 0)
      return {
        content: "Here are your most recent transactions.",
        widget: {
          type: "transactions_list",
          payload: {
            currency: "EGP",
            transactions: rows.map((t) => ({
              id: t.id,
              title: t.merchant_normalized ?? t.merchant_raw ?? "",
              category: t.category ?? "other",
              type: isCredit(t) ? "income" : "expense",
              amount: Number(t.amount),
              date: t.transaction_date,
            })),
          },
        },
        suggestions: ["Show my spending breakdown", "Show only my expenses"],
      };
  }

  if (has(q, ["spend", "breakdown", "expense", "category", "مصروف", "إنفاق"])) {
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const rows = data.transactions.filter(
      (t) => !isCredit(t) && t.transaction_date.startsWith(month),
    );
    const total = sum(rows);
    if (total > 0) {
      const byCat = new Map<string, number>();
      for (const t of rows)
        byCat.set(
          t.category ?? "other",
          (byCat.get(t.category ?? "other") ?? 0) + Number(t.amount),
        );
      const categories = [...byCat.entries()]
        .map(([name, amount]) => ({
          name,
          amount,
          pct: Math.round((amount / total) * 1000) / 10,
        }))
        .sort((a, b) =>
          a.name === "other" ? 1 : b.name === "other" ? -1 : b.amount - a.amount,
        );
      return {
        content: "Here's where your money went this month.",
        widget: {
          type: "spending_breakdown",
          payload: {
            currency: "EGP",
            month: now.toLocaleString("en", { month: "long", year: "numeric" }),
            total,
            categories,
          },
        },
        suggestions: ["What are my recent transactions?", "Help me plan my savings"],
      };
    }
  }

  return {
    content: data.transactions.length
      ? "I can show your spending breakdown, recent transactions, your budget split, or a savings projection. What would you like to see?"
      : "I don't see any activity on your account yet. Add a transaction or upload a statement and I can analyze it.",
    widget: none,
    suggestions: [
      "Show my spending breakdown",
      "What are my recent transactions?",
      "Help me plan my savings",
    ],
  };
}
