import { useEffect, useRef } from "react";
import { useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { useRouteAnnouncerStore } from "@/store/use-route-announcer-store";

export function usePageTitle(title: string) {
  const { t } = useTranslation();
  const bank = t("app.bank");
  const fullTitle = `${title} ${bank}`;
  const { pathname } = useLocation();
  const announce = useRouteAnnouncerStore((s) => s.announce);

  const titleRef = useRef(fullTitle);

  useEffect(() => {
    titleRef.current = fullTitle;
    document.title = fullTitle;
  }, [fullTitle]);

  useEffect(() => {
    announce(titleRef.current);
    document.getElementById("main-content")?.focus({ preventScroll: true });
  }, [pathname, announce]);
}
