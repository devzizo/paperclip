import { firstOpenPath } from "@/lib/section-access";
import { useSectionAccess } from "@/context/SectionAccessContext";
import { DASHBOARD_HOME_PATH, resolveCompanyHomePath } from "@/lib/company-home";
import { useResponsibilitiesEnabled } from "./useResponsibilitiesEnabled";

/**
 * The company-relative home path (`/dashboard` or `/responsibilities`).
 *
 * `path` falls back to Dashboard while the flag loads so links always have a
 * target; redirects should wait for `loaded` (or use `CompanyHomeRedirect`)
 * to avoid landing on Dashboard and then jumping to Responsibilities.
 */
export function useCompanyHomePath(): { path: string; loaded: boolean; error: unknown; retry: () => void } {
  const flag = useResponsibilitiesEnabled();
  const resolved = resolveCompanyHomePath(flag);
  const { limit, loaded: accessLoaded, canOpen } = useSectionAccess();
  const home = resolved ?? DASHBOARD_HOME_PATH;
  return { path: limit && !canOpen(home) ? firstOpenPath(limit) : home, loaded: resolved !== null && accessLoaded, error: flag.error, retry: flag.retry };
}
