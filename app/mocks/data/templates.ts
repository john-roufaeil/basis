import type { StarterTemplate } from "@/types/budget";

// Each allocation list covers all six expense buckets and sums to 100.
export const starterTemplates: StarterTemplate[] = [
  {
    template_key: "balanced",
    name: "Balanced",
    description: "An even split across saving and spending.",
    is_suggested: true,
    allocations: [
      { category: "housing", allocated_percentage: 30 },
      { category: "food", allocated_percentage: 20 },
      { category: "transport", allocated_percentage: 10 },
      { category: "savings", allocated_percentage: 20 },
      { category: "lifestyle", allocated_percentage: 15 },
      { category: "other", allocated_percentage: 5 },
    ],
  },
  {
    template_key: "aggressive_savings",
    name: "Aggressive savings",
    description: "Prioritize putting more aside each month.",
    is_suggested: false,
    allocations: [
      { category: "housing", allocated_percentage: 30 },
      { category: "food", allocated_percentage: 15 },
      { category: "transport", allocated_percentage: 8 },
      { category: "savings", allocated_percentage: 35 },
      { category: "lifestyle", allocated_percentage: 7 },
      { category: "other", allocated_percentage: 5 },
    ],
  },
  {
    template_key: "comfortable",
    name: "Essentials first",
    description: "Cover needs, then save what's left.",
    is_suggested: false,
    allocations: [
      { category: "housing", allocated_percentage: 35 },
      { category: "food", allocated_percentage: 25 },
      { category: "transport", allocated_percentage: 12 },
      { category: "savings", allocated_percentage: 10 },
      { category: "lifestyle", allocated_percentage: 13 },
      { category: "other", allocated_percentage: 5 },
    ],
  },
];
