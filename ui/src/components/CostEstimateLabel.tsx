import type { CostByAgent } from "@paperclipai/shared";
import { Badge } from "./ui/badge";
import { t as i18nT } from "@/i18n";
import { enOnly } from "@/i18n";

/** Use this group's ledger counts, never the page-wide estimate count. */
export function CostEstimateLabel({
  eventCount,
  estimatedEventCount,
}: Partial<Pick<CostByAgent, "eventCount" | "estimatedEventCount">>) {
  if (!estimatedEventCount) return null;
  const allEstimated = estimatedEventCount === eventCount;
  return (
    <Badge
      variant="outline"
      className="font-normal text-muted-foreground"
      title={i18nT("s.8229643a72", { estimatedEventCount: estimatedEventCount, v1: enOnly(estimatedEventCount === 1 ? i18nT("s.5ea9c348e5") : i18nT("s.c758ce5194")) })}
    >
      {allEstimated ? i18nT("s.ae64c7cf8d") : i18nT("s.24affbf302")}
    </Badge>
  );
}
