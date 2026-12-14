import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  CloudTrialGateReason,
  CloudTrialHeldIssueSummaryCompat,
} from "@/lib/cloud-trial-gate";
import { cn } from "@/lib/utils";
import { t as i18nT } from "@/i18n";

export interface CloudTrialBlockedBannerProps {
  gateReason: CloudTrialGateReason | null;
  heldIssues?: CloudTrialHeldIssueSummaryCompat[];
  canMigrate?: boolean;
  onConnect: () => void;
  className?: string;
}

/**
 * Inline composer banner shown when the user dismissed the connect-a-model
 * modal while starter inference is gated (`exhausted` or `work_requires_model`).
 * Keeps chat sending disabled and gives a direct CTA to re-open the modal.
 */
export function CloudTrialBlockedBanner({
  gateReason,
  heldIssues = [],
  canMigrate = true,
  onConnect,
  className,
}: CloudTrialBlockedBannerProps) {
  const isWorkRequiresModel = gateReason === "work_requires_model";
  const heldCount = heldIssues.length;

  const title = isWorkRequiresModel
    ? i18nT("s.a2b3ea7353")
    : i18nT("s.08d829c55d");

  const description = !canMigrate
    ? i18nT("s.d4cba91efc")
    : isWorkRequiresModel
      ? heldCount === 1
        ? i18nT("s.7f7baadd00", { v0: heldIssues[0]?.identifier ? `${heldIssues[0].identifier} (${heldIssues[0].title})` : heldIssues[0]?.title || "Your subtask" })
        : heldCount > 1
          ? i18nT("s.e5ab3ac0ea", { heldCount: heldCount })
          : i18nT("s.9f298507fa")
      : i18nT("s.e78467fde5");

  return (
    <div
      role="status"
      data-testid="cloud-trial-blocked-banner"
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-foreground">
          <Sparkles className="size-3.5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="text-sm font-medium text-foreground">{title}</p>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      {canMigrate && (
        <Button
          type="button"
          size="sm"
          onClick={onConnect}
          className="shrink-0"
        >{i18nT("s.aaf2b3ec7d")}<ArrowRight className="ms-1.5 size-3.5" aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
