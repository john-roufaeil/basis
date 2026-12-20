import { forwardRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { OptionCard } from "@/components/onboarding/OptionCard";
import { CategoryLabel } from "@/components/shared/CategoryLabel";
import { ListSkeleton } from "@/components/shared/skeletons/ListSkeleton";
import { ErrorState } from "@/components/shared/QueryState";
import { BaseModal } from "@/components/shared/modals/BaseModal";
import { Button } from "@/components/shared/Button";
import { useStarterTemplates, useUpdateBudget } from "@/queries/budget";
import { closeDialog } from "@/lib/close-dialog";
import type { StarterTemplate } from "@/types/budget";

export const ChangeTemplateModal = forwardRef<
  HTMLDialogElement,
  { currentTemplateKey: string | null }
>(function ChangeTemplateModal({ currentTemplateKey }, ref) {
  const { t } = useTranslation();
  const { data: templates, isPending, isError, refetch } = useStarterTemplates();
  const updateBudget = useUpdateBudget();

  const [selection, setSelection] = useState<{
    templateKey: string | null;
    selectedKey: string | null;
  }>({
    templateKey: currentTemplateKey,
    selectedKey: currentTemplateKey,
  });

  const selectedKey =
    selection.templateKey === currentTemplateKey
      ? selection.selectedKey
      : currentTemplateKey;

  function closeModal() {
    closeDialog(ref);
  }

  function apply() {
    const template = templates?.find((tpl) => tpl.template_key === selectedKey);
    if (!template) return;

    updateBudget.mutate(
      {
        selected_template_key: template.template_key,
        allocations: template.allocations,
        changed_via: "dashboard",
      },
      { onSuccess: closeModal },
    );
  }

  const unchanged = selectedKey === currentTemplateKey;

  return (
    <BaseModal
      ref={ref}
      title={t("dashboard.budget.changeTemplateTitle")}
      actions={
        <>
          <Button
            type="button"
            className="btn btn-primary btn-sm"
            loading={updateBudget.isPending}
            disabled={!selectedKey || unchanged}
            onClick={apply}
          >
            {t("dashboard.budget.applyTemplate")}
          </Button>
          <button type="button" onClick={closeModal} className="btn btn-ghost btn-sm">
            {t("actions.cancel")}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-base-content/60 text-sm">
          {t("dashboard.budget.changeTemplateWarning")}
        </p>

        {isPending ? (
          <ListSkeleton rows={3} />
        ) : isError || !templates ? (
          <ErrorState
            message={t("onboarding.template.error")}
            onRetry={() => refetch()}
          />
        ) : (
          <div className="flex flex-col gap-2">
            {templates.map((tpl) => (
              <TemplateOption
                key={tpl.template_key}
                template={tpl}
                selected={selectedKey === tpl.template_key}
                onClick={() =>
                  setSelection({
                    templateKey: currentTemplateKey,
                    selectedKey: tpl.template_key,
                  })
                }
              />
            ))}
          </div>
        )}
      </div>
    </BaseModal>
  );
});

function TemplateOption({
  template,
  selected,
  onClick,
}: {
  template: StarterTemplate;
  selected: boolean;
  onClick: () => void;
}) {
  const sortedAllocations = template.allocations
    .slice()
    .sort((a, b) => b.allocated_percentage - a.allocated_percentage);

  return (
    <OptionCard
      selected={selected}
      onClick={onClick}
      title={template.name}
      description={template.description}
    >
      <div className="mt-1.5 flex flex-wrap gap-1">
        {sortedAllocations.map((a) => (
          <span key={a.category} className="badge badge-ghost badge-sm gap-1">
            <CategoryLabel category={a.category} type="expense" />
            <span className="font-semibold">{a.allocated_percentage}%</span>
          </span>
        ))}
      </div>
    </OptionCard>
  );
}
