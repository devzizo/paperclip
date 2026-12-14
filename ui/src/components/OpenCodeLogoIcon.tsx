import { cn } from "../lib/utils";
import { t as i18nT } from "@/i18n";

interface OpenCodeLogoIconProps {
  className?: string;
}

export function OpenCodeLogoIcon({ className }: OpenCodeLogoIconProps) {
  return (
    <>
      <img
        src="/brands/opencode-logo-light-square.svg"
        alt={i18nT("s.6e2b310395")}
        className={cn("dark:hidden", className)}
      />
      <img
        src="/brands/opencode-logo-dark-square.svg"
        alt={i18nT("s.6e2b310395")}
        className={cn("hidden dark:block", className)}
      />
    </>
  );
}
