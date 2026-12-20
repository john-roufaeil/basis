import { useEffect, useState } from "react";
import { Check, Loader2, Route, Wrench } from "lucide-react";
import { useTranslation } from "react-i18next";
import { dedupeThinkingStepsForDisplay } from "@/lib/chat-thinking";
import { useChatToolStatusStore } from "@/store/use-chat-tool-status-store";

function useElapsedSeconds(startedAt: number): number {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    function updateElapsed() {
      setElapsed(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    }

    const initialTimer = setTimeout(updateElapsed, 0);
    const interval = setInterval(updateElapsed, 1000);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [startedAt]);

  return elapsed;
}

export function ChatToolStatusList({
  conversationId,
}: {
  conversationId: string | null;
}) {
  const { t } = useTranslation();

  const thinking = useChatToolStatusStore((s) =>
    conversationId ? s.byConversationId[conversationId] : undefined,
  );

  const elapsedSeconds = useElapsedSeconds(thinking?.startedAt ?? 0);

  if (!thinking || thinking.steps.length === 0) return null;

  const displaySteps = dedupeThinkingStepsForDisplay(thinking.steps);

  return (
    <div className="ps-10">
      <div className="border-base-300 bg-base-200/40 flex flex-col gap-1.5 rounded-lg border px-3 py-2.5">
        <span className="text-base-content/80 text-sm font-semibold">
          {t("chat.thinking.live", { count: elapsedSeconds })}
        </span>

        <ul className="flex flex-col gap-1.5">
          {displaySteps.map((step) =>
            step.kind === "agent" ? (
              <li
                key="agent"
                className="animate-entry text-base-content/90 flex items-center gap-2 text-sm"
              >
                <Route data-no-flip className="text-primary size-3.5 shrink-0" />
                <span>
                  {t(`chat.agent.${step.agent}`, {
                    defaultValue: t("chat.agent.fallback"),
                  })}
                </span>
              </li>
            ) : (
              <li
                key={step.tool}
                className="animate-entry text-base-content/90 flex items-center gap-2 text-sm"
              >
                <Wrench data-no-flip className="text-base-content/50 size-3.5 shrink-0" />

                {step.status === "completed" ? (
                  <Check data-no-flip className="text-success size-3.5 shrink-0" />
                ) : (
                  <Loader2 data-no-flip className="size-3.5 shrink-0 animate-spin" />
                )}

                <span>
                  {t(`chat.toolStatus.${step.tool}`, {
                    defaultValue: t("chat.toolStatus.fallback"),
                  })}
                </span>
              </li>
            ),
          )}
        </ul>
      </div>
    </div>
  );
}
