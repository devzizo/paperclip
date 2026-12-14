import { useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { useCompany } from "@/context/CompanyContext";
import { ReviewQueueCard } from "./ReviewQueueCard";
import { useReviewQueue } from "./useReviewCount";
import { t as i18nT } from "@/i18n";

/**
 * Review — the "decisions waiting on you" inbox (PAP-12371, Finding B).
 *
 * Ask-first approvals used to live only inside the "Needs attention" page,
 * folded together with health/error triage. That buried the one thing a user
 * must act on for their agents to proceed. This is the explicit, top-level
 * home for those approvals, aligned with the Inbox "waiting for your OK"
 * language from the approved PAP-11178 gateway UX. Health issues stay on
 * "Needs attention"; decisions live here.
 */
export function AppsReview() {
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const queue = useReviewQueue();

  useEffect(() => {
    setBreadcrumbs([
      { get label() { return i18nT("s.ab2e26dd8b"); }, href: "/apps" },
      { get label() { return i18nT("s.b83c4cdafe"); } },
    ]);
    return () => setBreadcrumbs([]);
  }, [setBreadcrumbs]);

  if (!selectedCompanyId) {
    return <div className="p-6 text-sm text-muted-foreground">{i18nT("s.0786e7d292")}</div>;
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 pb-16">
      <header className="flex flex-col gap-3">
        <Button asChild variant="ghost" size="sm" className="-ms-3 h-8 self-start text-muted-foreground">
          <Link to="/apps"><ArrowLeft className="size-4" aria-hidden />{i18nT("s.ab2e26dd8b")}</Link>
        </Button>
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl leading-8 font-semibold tracking-tight text-foreground">{i18nT("s.b83c4cdafe")}</h1>
          {queue.loaded ? (
            <p className="text-sm leading-5 text-muted-foreground">
              {queue.count === 0
                ? i18nT("s.200ec39ad0")
                : i18nT("s.904f7b1bec", { count: queue.count, v1: queue.count === 1 ? i18nT("s.088e29b0ab") : i18nT("s.54faec366d"), v2: queue.count === 1 ? i18nT("s.b47f363e2b") : i18nT("s.5f9e5802bb") })}
            </p>
          ) : null}
        </div>
      </header>

      <ReviewQueueCard layout="decisions" />
    </div>
  );
}
