import { useThemeStore } from "@/store/use-theme-store";

const BRAND_LOGOS = {
  full: {
    light: "/logo.webp",
    dark: "/logo-dark.webp",
  },
  collapsed: {
    light: "/logo-collapsed.webp",
    dark: "/logo-collapsed-dark.webp",
  },
} as const;

export type BrandLogoVariant = keyof typeof BRAND_LOGOS;

/**
 * Renders the basis brand logo for the active theme: the dark-ink mark for
 * light surfaces and the off-white mark for dark surfaces. `collapsed` is the
 * geometric mark alone; `full` includes the wordmark.
 */
export function BrandLogo({
  variant = "full",
  alt,
  className,
}: {
  variant?: BrandLogoVariant;
  alt: string;
  className?: string;
}) {
  const isDark = useThemeStore((state) => state.theme === "dark");
  const sources = BRAND_LOGOS[variant];

  return (
    <img
      draggable="false"
      src={isDark ? sources.dark : sources.light}
      alt={alt}
      className={className}
    />
  );
}
