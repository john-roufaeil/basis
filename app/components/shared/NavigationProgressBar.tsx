import { useEffect, useRef, useState } from "react";
import { useNavigation } from "react-router";
import { useTranslation } from "react-i18next";
import { Z_TOOLTIP } from "@/lib/z-index";
import { LoadingAnnouncement } from "@/components/shared/skeletons/LoadingAnnouncement";

const SPINNER_DELAY_MS = 150;

export function NavigationProgressBar() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const isNavigating = navigation.state !== "idle";

  const [visible, setVisible] = useState(false);
  const [width, setWidth] = useState(0);
  const [showSpinner, setShowSpinner] = useState(false);

  const fadeTimer = useRef<number | undefined>(undefined);
  const resetTimer = useRef<number | undefined>(undefined);
  const spinnerTimer = useRef<number | undefined>(undefined);
  const wasNavigating = useRef(false);

  useEffect(() => {
    if (isNavigating) {
      wasNavigating.current = true;

      window.clearTimeout(fadeTimer.current);
      window.clearTimeout(resetTimer.current);

      const raf = requestAnimationFrame(() => {
        setVisible(true);
        setWidth(85);
      });

      spinnerTimer.current = window.setTimeout(
        () => setShowSpinner(true),
        SPINNER_DELAY_MS,
      );

      return () => {
        cancelAnimationFrame(raf);
        window.clearTimeout(spinnerTimer.current);
      };
    }

    if (!wasNavigating.current) return;

    wasNavigating.current = false;
    window.clearTimeout(spinnerTimer.current);

    const raf = requestAnimationFrame(() => {
      setShowSpinner(false);
      setWidth(100);
    });

    fadeTimer.current = window.setTimeout(() => setVisible(false), 250);
    resetTimer.current = window.setTimeout(() => setWidth(0), 550);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(fadeTimer.current);
      window.clearTimeout(resetTimer.current);
    };
  }, [isNavigating]);

  if (!visible && width === 0) return null;

  return (
    <>
      <div
        aria-hidden="true"
        className={`bg-primary shadow-primary/60 fixed inset-x-0 top-0 h-1 ${Z_TOOLTIP} pointer-events-none shadow-[0_0_10px_2px] transition-opacity duration-250 ${visible ? "opacity-100" : "opacity-0"}`}
      >
        <div
          className="bg-primary h-full transition-[width] ease-out"
          style={{
            width: `${width}%`,
            transitionDuration: isNavigating ? "2200ms" : "250ms",
          }}
        />
      </div>

      {showSpinner && (
        <div
          aria-hidden="true"
          className={`bg-base-100 border-base-300 fixed inset-x-0 top-4 mx-auto flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 shadow-lg ${Z_TOOLTIP} pointer-events-none`}
        >
          <span className="loading loading-spinner loading-xs text-primary" />
          <span className="text-base-content/70 text-xs font-medium">
            {t("common.loading")}
          </span>
        </div>
      )}

      {isNavigating && <LoadingAnnouncement />}
    </>
  );
}
