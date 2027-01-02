import { Lock } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { useSectionAccess } from "@/context/SectionAccessContext";
import { t } from "@/i18n";
import { firstOpenPath } from "@/lib/section-access";
import { Navigate, Outlet, useLocation } from "@/lib/router";

/** Layout route that closes the pages a limited member was not given. */
export function SectionGate() {
  const { limit, canOpen } = useSectionAccess();
  const { pathname } = useLocation();
  // Board paths start with the company prefix.
  const path = pathname.replace(/^\/[^/]+/, "");
  if (canOpen(path)) return <Outlet />;
  // Sign-in and company switching land on the home page. Send the member on to one they have.
  if (limit && /^\/(?:dashboard|responsibilities)\/?$/.test(path)) return <Navigate to={firstOpenPath(limit)} replace />;
  // With Inbox and Tasks combined, inbox links open the Tasks page. Decisions is the inbox on its own.
  if (limit?.includes("inbox") && /^\/issues\/?$/.test(path)) return <Navigate to="/decisions" replace />;
  return <EmptyState icon={Lock} title={t("memberSections.deniedTitle")} message={t("memberSections.deniedBody")} />;
}
