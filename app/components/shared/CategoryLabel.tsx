import { createElement } from "react";
import { useTranslation } from "react-i18next";
import { categoryIcon } from "@/lib/constants/category-icons";
import { useCategories } from "@/queries/categories";

export function CategoryLabel({
  category,
  type,
  className = "",
  iconClassName = "size-3.5 shrink-0 opacity-60",
}: {
  category: string;
  type?: "income" | "expense";
  className?: string;
  iconClassName?: string;
}) {
  const { t } = useTranslation();
  const { data: categories } = useCategories();

  const resolvedType =
    type ?? categories?.find((c) => c.name === category)?.type ?? "expense";

  const namespace = resolvedType === "income" ? "incomeCategories" : "categories";
  const icon = categoryIcon(category);

  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 ${className}`}>
      {createElement(icon, {
        "data-no-flip": true,
        className: iconClassName,
      })}
      <span className="truncate capitalize">
        {t(`common.${namespace}.${category}`, category)}
      </span>
    </span>
  );
}
