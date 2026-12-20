import { useEffect, useState } from "react";
import { isRefreshSessionInvalid, refreshAccessTokenOnce } from "@/api/client";
import { useAuthStore } from "@/store/use-auth-store";

export type SessionStatus = "restoring" | "settled";

const RESTORE_RETRY_BASE_MS = 2_000;
const RESTORE_RETRY_MAX_MS = 30_000;

export function useSessionRestore(): SessionStatus {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const accessToken = useAuthStore((s) => s.accessToken);

  const needsRestore = isAuthenticated && accessToken === null;

  const [status, setStatus] = useState<{
    needsRestore: boolean;
    value: SessionStatus;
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
        await refreshAccessTokenOnce();
        settle();
      } catch (error) {
        if (cancelled) return;

        if (isRefreshSessionInvalid(error)) {
          useAuthStore.getState().expireSession();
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
