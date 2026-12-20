import { useEffect, useRef, useState } from "react";
import type { ComponentType } from "react";
import { Loader2, TriangleAlert, CircleCheck, ClockCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { BankStatement } from "@/types/bank-statement";
import {
  PROCESSED_BADGE_DURATION_MS,
  PROCESSED_BADGE_FADE_MS,
} from "@/lib/constants/time";

function StatusPill({
  tone,
  icon: Icon,
  spin,
  label,
}: {
  tone: string;
  icon: ComponentType<{ className?: string; "data-no-flip"?: boolean }>;
  spin?: boolean;
  label: string;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${tone}`}
    >
      <Icon data-no-flip className={`size-3.5 ${spin ? "animate-spin" : ""}`} />
      {label}
    </span>
  );
}

export function BankStatementStatusBadge({ doc }: { doc: BankStatement }) {
  const { t } = useTranslation();
  const approvedAt = doc.approved ? doc.approvedAt : undefined;

  const [expiredApproval, setExpiredApproval] = useState<number>();
  const badgeRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (approvedAt == null) return;

    const remaining = PROCESSED_BADGE_DURATION_MS - (Date.now() - approvedAt);

    const timer = window.setTimeout(
      () => setExpiredApproval(approvedAt),
      Math.max(remaining, 0),
    );

    let animation: Animation | undefined;

    if (remaining > 0 && badgeRef.current) {
      animation = badgeRef.current.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: PROCESSED_BADGE_FADE_MS,
        delay: Math.max(remaining - PROCESSED_BADGE_FADE_MS, 0),
        easing: "ease",
        fill: "forwards",
      });
    }

    return () => {
      window.clearTimeout(timer);
      animation?.cancel();
    };
  }, [approvedAt]);

  if (doc.status === "uploading" || doc.status === "processing") {
    return (
      <StatusPill
        tone="bg-info/10 text-info"
        icon={Loader2}
        spin
        label={t(`bankStatements.status.${doc.status}`)}
      />
    );
  }

  if (doc.status === "failed") {
    return (
      <StatusPill
        tone="bg-error/10 text-error"
        icon={TriangleAlert}
        label={t("bankStatements.status.failed")}
      />
    );
  }

  if (!doc.approved) {
    return (
      <StatusPill
        tone="bg-warning/10 text-warning"
        icon={ClockCheck}
        label={t("bankStatements.status.pendingApproval")}
      />
    );
  }

  if (approvedAt == null || expiredApproval === approvedAt) {
    return null;
  }

  return (
    <span ref={badgeRef} className="inline-flex">
      <StatusPill
        tone="bg-success/10 text-success"
        icon={CircleCheck}
        label={t("bankStatements.status.processed")}
      />
    </span>
  );
}
