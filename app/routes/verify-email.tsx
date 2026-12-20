import { useEffect, useRef, useState } from "react";
import { useSearchParams, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { CheckCircle2, XCircle } from "lucide-react";
import { AuthLayout } from "@/components/shared/layout/AuthLayout";
import { GoHomeOrSignInLink } from "@/components/auth/GoHomeOrSignInLink";
import { usePageTitle } from "@/lib/use-page-title";
import { useSyncHtmlDir } from "@/lib/use-sync-html-dir";
import { useCanGoBack } from "@/lib/use-can-go-back";
import { useConfirmEmailVerification } from "@/queries/auth";
import { useAuthStore } from "@/store/use-auth-store";
import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES, type SupportedLanguage } from "@/i18n";
import { ROUTE_SEGMENTS, localizedPath } from "@/lib/constants/routes";

const REDIRECT_SECONDS = 4;

/**
 * Landing page for the verification email link
 * (`{FRONTEND_URL}/verify-email?t=<opaque ticket>`), unprefixed because the
 * backend has no locale context when composing it. `t` is a single-use
 * opaque ticket, not the raw user id/token — the backend resolves it
 * server-side (services/link_tickets.py).
 */
export default function VerifyEmail() {
  const { t, i18n } = useTranslation();
  usePageTitle(t("verifyEmail.title"));
  useSyncHtmlDir();

  const navigate = useNavigate();
  const canGoBack = useCanGoBack();
  const [searchParams] = useSearchParams();
  const { mutateAsync } = useConfirmEmailVerification();

  const [verificationStatus, setVerificationStatus] = useState<
    "pending" | "success" | "invalid"
  >("pending");

  const submitted = useRef(false);
  const hasSession = useAuthStore((s) => s.isAuthenticated && s.accessToken !== null);

  const ticket = searchParams.get("t");
  const status = ticket ? verificationStatus : "invalid";

  const countdownKey = `${status}:${i18n.language}`;
  const [countdown, setCountdown] = useState({
    key: countdownKey,
    secondsLeft: REDIRECT_SECONDS,
  });

  if (countdown.key !== countdownKey) {
    setCountdown({
      key: countdownKey,
      secondsLeft: REDIRECT_SECONDS,
    });
  }

  const secondsLeft =
    countdown.key === countdownKey ? countdown.secondsLeft : REDIRECT_SECONDS;

  useEffect(() => {
    if (submitted.current || !ticket) return;

    submitted.current = true;

    mutateAsync({ t: ticket })
      .then(() => setVerificationStatus("success"))
      .catch(() => setVerificationStatus("invalid"));
  }, [ticket, mutateAsync]);

  // Auto-redirect a few seconds after a successful verification, with a
  // visible countdown, rather than leaving the user stranded on a success
  // page with nothing to do but click a button.
  useEffect(() => {
    if (status !== "success") return;

    const lang = SUPPORTED_LANGUAGES.includes(i18n.language as SupportedLanguage)
      ? (i18n.language as SupportedLanguage)
      : DEFAULT_LANGUAGE;

    const interval = setInterval(() => {
      setCountdown((current) =>
        current.key === countdownKey
          ? { ...current, secondsLeft: current.secondsLeft - 1 }
          : current,
      );
    }, 1000);

    const timeout = setTimeout(() => {
      navigate(
        localizedPath(
          lang,
          hasSession ? ROUTE_SEGMENTS.dashboard : ROUTE_SEGMENTS.signIn,
        ),
        { replace: true },
      );
    }, REDIRECT_SECONDS * 1000);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [status, hasSession, i18n.language, navigate, countdownKey]);

  return (
    <AuthLayout>
      <div className="flex flex-col items-center gap-4 text-center">
        {status === "pending" && (
          <>
            <span className="loading loading-spinner loading-lg" />
            <p className="text-base-content/70">{t("verifyEmail.pending")}</p>
          </>
        )}

        {status === "success" && (
          <>
            <CheckCircle2 className="text-success size-12" />
            <h1 className="text-xl font-semibold">{t("verifyEmail.successTitle")}</h1>
            <p className="text-base-content/70">{t("verifyEmail.successMessage")}</p>
            <p className="text-base-content/50 text-sm" role="status">
              {t("verifyEmail.redirecting", { seconds: Math.max(0, secondsLeft) })}
            </p>
            <GoHomeOrSignInLink className="btn btn-primary" />
          </>
        )}

        {status === "invalid" && (
          <>
            <XCircle className="text-error size-12" />
            <h1 className="text-xl font-semibold">{t("verifyEmail.invalidTitle")}</h1>
            <p className="text-base-content/70">{t("verifyEmail.invalidMessage")}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate(-1)}
                disabled={!canGoBack}
                className="btn btn-ghost bg-base-200"
              >
                {t("verifyEmail.goBack")}
              </button>
              <GoHomeOrSignInLink className="btn btn-primary" />
            </div>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
