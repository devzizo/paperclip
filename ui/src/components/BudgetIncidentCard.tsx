import { useState } from "react";
import type { BudgetIncident, BudgetPolicySummary } from "@paperclipai/shared";
import { AlertOctagon, AlertTriangle, ArrowUpRight } from "lucide-react";
import { formatCents } from "../lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { t as i18nT } from "@/i18n";

function centsInputValue(value: number) {
  return (value / 100).toFixed(2);
}

function parseDollarInput(value: string) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * 100);
}

function incidentStateLabel(incident: BudgetIncident) {
  if (incident.status === "resolved") return i18nT("s.d999aeb054");
  if (incident.status === "dismissed") return i18nT("s.e8db5f4582");
  if (incident.approvalStatus === "revision_requested") return i18nT("s.aff666f44e");
  if (incident.approvalStatus === "pending") return i18nT("s.25d1b4bbf1");
  return i18nT("s.cf9b77061f");
}

export function BudgetIncidentCard({
  incident,
  policy,
  onRaiseAndResume,
  onAllowUnpricedUsage,
  onKeepPaused,
  isMutating,
}: {
  incident: BudgetIncident;
  policy?: BudgetPolicySummary | null;
  onRaiseAndResume: (amountCents: number) => void;
  onAllowUnpricedUsage?: () => void;
  onKeepPaused: () => void;
  isMutating?: boolean;
}) {
  const isWarning = incident.thresholdType === "soft";
  const effectiveObserved = policy ? policy.observedAmount : incident.amountObserved;
  const effectiveLimit = policy ? policy.amount : incident.amountLimit;
  const isIncompleteAccountingHardStop =
    incident.thresholdType === "hard" &&
    (policy
      ? (policy.unpricedUsageBlocked ??
        (policy.unpricedUsagePolicy !== "allow" &&
          (policy.unpricedEventCount > 0 || (policy.status === "hard_stop" && policy.observedAmount < policy.amount))))
      : incident.amountObserved < incident.amountLimit);
  const [draftAmount, setDraftAmount] = useState(
    centsInputValue(isWarning
      ? Math.max(effectiveObserved, effectiveLimit) + 1000
      : Math.max(effectiveObserved + 1000, effectiveLimit)),
  );
  const parsed = parseDollarInput(draftAmount);
  const stateLabel = incidentStateLabel(incident);

  return (
    <Card className={isWarning ? "overflow-hidden border-amber-500/30 bg-amber-500/5" : "overflow-hidden border-red-500/20 bg-(image:--gradient-extract-4)"}>
      <CardHeader className="px-5 pt-5 pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <div className={isWarning
                ? "text-(length:--text-micro) uppercase tracking-(--tracking-caps) text-amber-700 dark:text-amber-200"
                : "text-(length:--text-micro) uppercase tracking-(--tracking-caps) text-red-700/90 dark:text-red-200/80"}>
                {incident.scopeType} {isWarning ? i18nT("s.d88aed00ae") : i18nT("s.75aecddffd")}
              </div>
              <Badge variant={incident.status === "resolved" ? "outline" : "secondary"}>
                {stateLabel}
              </Badge>
            </div>
            <CardTitle className={isWarning ? "mt-1 text-base" : "mt-1 text-base text-red-950 dark:text-red-50"}>{incident.scopeName}</CardTitle>
            <CardDescription className={isWarning ? "mt-1" : "mt-1 text-red-900/75 dark:text-red-100/70"}>
              {isIncompleteAccountingHardStop
                ? i18nT("s.f8fb02d0f8", { v0: formatCents(effectiveObserved), v1: formatCents(effectiveLimit) })
                : isWarning
                  ? i18nT("s.e346d389d4", { v0: formatCents(effectiveObserved), v1: formatCents(effectiveLimit) })
                  : i18nT("s.4289bd96e4", { v0: formatCents(effectiveObserved), v1: formatCents(effectiveLimit) })}
            </CardDescription>
          </div>
          {isWarning ? (
            <div className="rounded-full border border-amber-500/30 bg-amber-500/10 p-2 text-amber-600 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4" />
            </div>
          ) : (
            <div className="rounded-full border border-red-400/30 bg-red-500/10 p-2 text-red-600 dark:text-red-200">
              <AlertOctagon className="h-4 w-4" />
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4 px-5 pb-5 pt-0">
        {isIncompleteAccountingHardStop ? null : (
          <div className="rounded-xl border border-border/60 bg-background/60 p-3">
            <label className="text-(length:--text-micro) uppercase tracking-(--tracking-caps) text-muted-foreground">{i18nT("s.ff83d43319")}</label>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row">
              <Input
                value={draftAmount}
                onChange={(event) => setDraftAmount(event.target.value)}
                inputMode="decimal"
                placeholder="0.00"
              />
              <Button
                className="gap-2"
                disabled={isMutating || parsed === null || parsed <= effectiveObserved}
                onClick={() => {
                  if (typeof parsed === "number") onRaiseAndResume(parsed);
                }}
              >
                <ArrowUpRight className="h-4 w-4" />
                {isMutating ? i18nT("s.b8f8bc11c7") : isWarning ? i18nT("s.adc08c8ce1") : i18nT("s.dccc269b94")}
              </Button>
            </div>
            {parsed !== null && parsed <= effectiveObserved ? (
              <p className="mt-2 text-xs text-red-700 dark:text-red-200/80">{i18nT("s.d7fdce2176")}</p>
            ) : null}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          {isIncompleteAccountingHardStop && !onAllowUnpricedUsage ? (
            <p className="text-xs text-muted-foreground">{i18nT("s.4c9dae335a")}</p>
          ) : (
            <Button variant="ghost" size="sm" className="text-muted-foreground" disabled={isMutating} onClick={onKeepPaused}>
              {isWarning ? i18nT("s.a3da6a26c6") : i18nT("s.de12f780fd")}
            </Button>
          )}
          {isIncompleteAccountingHardStop && onAllowUnpricedUsage ? (
            <Button size="sm" disabled={isMutating} onClick={onAllowUnpricedUsage}>
              {isMutating ? i18nT("s.b8f8bc11c7") : i18nT("s.b242f666f6")}
            </Button>
          ) : isIncompleteAccountingHardStop ? (
            <Button variant="ghost" size="sm" className="text-muted-foreground" disabled={isMutating} onClick={onKeepPaused}>{i18nT("s.de12f780fd")}</Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
