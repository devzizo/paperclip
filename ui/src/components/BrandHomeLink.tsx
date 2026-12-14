import { Link } from "@/lib/router";
import { t as i18nT } from "@/i18n";
import { cn } from "../lib/utils";
import { PaperclipMark } from "./PaperclipLockup";

/**
 * The sidebar brand mark, as a link to the selected company's dashboard.
 * `Link` adds the active company prefix, so "/dashboard" opens e.g. /AZI/dashboard.
 */
export function BrandHomeLink({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <Link
      to="/dashboard"
      aria-label={i18nT("s.d87f47b47e")}
      className={cn("inline-flex shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}
    >
      <PaperclipMark decorative className={markClassName} />
    </Link>
  );
}
