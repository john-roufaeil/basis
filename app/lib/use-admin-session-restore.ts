import { useEffect, useState } from "react";
import {
  isAdminRefreshSessionInvalid,
  refreshAdminAccessTokenOnce,
} from "@/api/admin-client";
import { useAdminAuthStore } from "@/store/use-admin-auth-store";

export type AdminSessionStatus = "restoring" | "settled";

const RESTORE_RETRY_BASE_MS = 2_000;
const RESTORE_RETRY_MAX_MS = 30_000;

export function useAdminSessionRestore(): AdminSessionStatus {
  const isAuthenticated = useAdminAuthStore((s) => s.isAuthenticated);
  const accessToken = useAdminAuthStore((s) => s.accessToken);

  const needsRestore = isAuthenticated && accessToken === null;

  const [status, setStatus] = useState<{
    needsRestore: boolean;
    value: AdminSessionStatus;
  }>(() => ({
    needsRestore,
    value: needsRestore ? "restoring" : "settled",
  }));

  const currentStatus =
    status.needsRestore === needsRestore
      ? status.value
      : needsRestore
        ? "restoring"
        : "settled";

  useEffect(() => {
    if (!needsRestore) return;

    let cancelled = false;
    let running = false;
    let retryAttempt = 0;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    function settle() {
      if (!cancelled) {
        setStatus({ needsRestore: true, value: "settled" });
      }
    }

    function scheduleRetry() {
      if (cancelled || !navigator.onLine) return;

      const delay = Math.min(
        RESTORE_RETRY_BASE_MS * 2 ** retryAttempt,
        RESTORE_RETRY_MAX_MS,
      );

      retryAttempt += 1;
      retryTimer = setTimeout(() => void restore(), delay);
    }

    async function restore() {
      if (cancelled || running || !navigator.onLine) return;

      running = true;

      try {
        await refreshAdminAccessTokenOnce();
        settle();
      } catch (error) {
        if (cancelled) return;

        if (isAdminRefreshSessionInvalid(error)) {
          useAdminAuthStore.getState().logout();
          settle();
        } else {
          scheduleRetry();
        }
      } finally {
        running = false;
      }
    }

    function retryWhenOnline() {
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = null;
      retryAttempt = 0;
      void restore();
    }

    void restore();
    window.addEventListener("online", retryWhenOnline);

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      window.removeEventListener("online", retryWhenOnline);
    };
  }, [needsRestore]);

  return currentStatus;
}
