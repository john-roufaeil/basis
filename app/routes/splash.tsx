import { useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { ArrowRight, Bot, LogIn, Target, Wallet } from "lucide-react";
import { AuthLayout } from "@/components/shared/layout/AuthLayout";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { Button } from "@/components/shared/Button";
import { useAuthStore } from "@/store/use-auth-store";
import { useOnboardingStore } from "@/store/use-onboarding-store";
import { useLogin as useSignIn } from "@/queries/auth";
import { useCheckProfileCompletion } from "@/queries/profile";
import { usePageTitle } from "@/lib/use-page-title";
import { ROUTE_SEGMENTS, localizedPath } from "@/lib/constants/routes";
import {
  DEMO_ADMIN_ACCOUNTS,
  DEMO_PASSWORD,
  DEMO_PROFILES,
  IS_DEMO_MODE,
} from "@/lib/constants/demo";

const FEATURES = [
  { icon: Wallet, key: "track" },
  { icon: Target, key: "goals" },
  { icon: Bot, key: "advisor" },
] as const;

export default function Splash() {
  const { lang } = useParams<{ lang: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  usePageTitle(t("splash.welcome"));
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const login = useAuthStore((s) => s.login);
  const begin = useOnboardingStore((s) => s.begin);
  const loginMutation = useSignIn();
  const checkProfileCompletion = useCheckProfileCompletion();
  const [pendingDemoEmail, setPendingDemoEmail] = useState<string | null>(null);

  if (isAuthenticated)
    return <Navigate to={localizedPath(lang!, ROUTE_SEGMENTS.dashboard)} replace />;

  async function handleDemoLogin(email: string) {
    setPendingDemoEmail(email);
    try {
      await loginMutation.mutateAsync({ email, password: DEMO_PASSWORD });
      login();
      void checkProfileCompletion();
      navigate(localizedPath(lang!, ROUTE_SEGMENTS.dashboard), { replace: true });
    } catch {
      // loginMutation.onError already surfaced a toast; stay on the splash.
    } finally {
      setPendingDemoEmail(null);
    }
  }

  return (
    <AuthLayout width="2xl">
      <div className="flex w-full flex-col gap-7 sm:gap-8">
        <header>
          <BrandLogo alt={t("app.brand")} className="h-9 w-auto" />
        </header>

        <div className="flex flex-col gap-2.5">
          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            {t("splash.welcome")}
          </h1>
          <p className="text-base-content/65 max-w-xl text-base text-pretty sm:text-lg">
            {t("splash.tagline")}
          </p>
        </div>

        <ul className="grid gap-3 sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, key }) => (
            <li
              key={key}
              className="border-base-300/70 bg-base-200/40 flex flex-col gap-3 rounded-2xl border p-4"
            >
              <span className="bg-primary/10 text-primary grid size-10 shrink-0 place-items-center rounded-xl">
                <Icon className="size-5" />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="text-sm font-semibold">
                  {t(`authPanel.features.${key}.title`)}
                </h2>
                <p className="text-base-content/60 text-xs leading-relaxed text-pretty">
                  {t(`authPanel.features.${key}.description`)}
                </p>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Link
            to={localizedPath(lang!, ROUTE_SEGMENTS.onboarding)}
            onClick={() => begin()}
            className="btn btn-primary flex-1 gap-2 py-2"
          >
            {t("splash.getStarted")}
            <ArrowRight className="size-4" />
          </Link>
          <Link
            to={localizedPath(lang!, ROUTE_SEGMENTS.signIn)}
            className="btn btn-outline flex-1 gap-2 py-2"
          >
            <LogIn className="size-4" />
            {t("splash.login")}
          </Link>
        </div>

        {IS_DEMO_MODE && (
          <section
            aria-labelledby="demo-access-title"
            className="border-base-300 rounded-xl border p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="demo-access-title" className="text-sm font-semibold">
                {t("splash.demo.title")}
              </h2>
              <span className="text-base-content/60 inline-flex items-baseline gap-1 text-xs">
                <span>{t("splash.demo.password")}</span>
                <span className="font-mono" dir="ltr">
                  {DEMO_PASSWORD}
                </span>
              </span>
            </div>

            <ul className="divide-base-300/70 mt-2 divide-y">
              {DEMO_PROFILES.map((profile) => {
                const isPending = pendingDemoEmail === profile.email;
                return (
                  <li
                    key={profile.email}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{profile.name}</p>
                      <p className="text-base-content/60 truncate text-xs" dir="ltr">
                        {profile.email}
                      </p>
                    </div>
                    <Button
                      type="button"
                      onClick={() => void handleDemoLogin(profile.email)}
                      loading={isPending}
                      disabled={loginMutation.isPending && !isPending}
                      aria-label={t("splash.demo.loginAs", { name: profile.name })}
                      className="btn btn-outline btn-sm shrink-0"
                    >
                      {t("splash.demo.use")}
                    </Button>
                  </li>
                );
              })}
            </ul>

            <div className="border-base-300 mt-1 flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium">{t("splash.demo.adminTitle")}</span>
                <ul className="flex flex-col gap-0.5">
                  {DEMO_ADMIN_ACCOUNTS.map((account) => (
                    <li
                      key={account.email}
                      className="flex flex-wrap items-center gap-1.5 text-xs"
                    >
                      <span className="text-base-content/60">
                        {t(`admin.roles.${account.role}`)}
                      </span>
                      <span className="font-mono" dir="ltr">
                        {account.email}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                to={localizedPath(lang!, ROUTE_SEGMENTS.admin)}
                className="link link-hover shrink-0 text-xs"
              >
                {t("splash.demo.adminOpen")}
              </Link>
            </div>

            <p className="text-base-content/50 mt-3 text-xs">{t("splash.demo.note")}</p>
          </section>
        )}
      </div>
    </AuthLayout>
  );
}
