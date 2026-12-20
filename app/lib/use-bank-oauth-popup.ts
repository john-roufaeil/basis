import { useEffect, useRef } from "react";
import {
  openOAuthPopup,
  isBankOAuthResult,
  watchForUnhandledClose,
  type BankOAuthResult,
} from "@/lib/oauth-popup";
import { toastError } from "@/lib/toast";

export function useBankOAuthPopup<K extends BankOAuthResult["kind"]>(
  kind: K,
  onSuccess: (result: Extract<BankOAuthResult, { kind: K; ok: true }>) => void,
) {
  const handledRef = useRef(false);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (!isBankOAuthResult(event) || event.data.kind !== kind) return;

      handledRef.current = true;

      if (event.data.ok) {
        onSuccess(event.data as Extract<BankOAuthResult, { kind: K; ok: true }>);
      } else {
        toastError();
      }
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [kind, onSuccess]);

  function openPopup(authorizeUrl: string) {
    const popup = openOAuthPopup(authorizeUrl, kind);

    if (!popup) {
      window.location.href = authorizeUrl;
      return;
    }

    handledRef.current = false;

    watchForUnhandledClose(
      popup,
      () => handledRef.current,
      () => toastError(),
    );
  }

  return { openPopup };
}
