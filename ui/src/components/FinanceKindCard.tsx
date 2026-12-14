import type { FinanceByKind } from "@paperclipai/shared";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { financeEventKindDisplayName, formatCents } from "@/lib/utils";
import { t as i18nT, enOnly } from "@/i18n";

interface FinanceKindCardProps {
  rows: FinanceByKind[];
}

export function FinanceKindCard({ rows }: FinanceKindCardProps) {
  return (
    <Card>
      <CardHeader className="px-4 pt-4 pb-1">
        <CardTitle className="text-base">{i18nT("s.54da97355e")}</CardTitle>
        <CardDescription>{i18nT("s.5d7097b556")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 px-4 pb-4 pt-3">
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{i18nT("s.cbfe868f72")}</p>
        ) : (
          rows.map((row) => (
            <div
              key={`${row.eventKind}:${row.currency}`}
              className="flex items-center justify-between gap-3 border border-border px-3 py-2"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{financeEventKindDisplayName(row.eventKind)}</div>
                <div className="text-xs text-muted-foreground">
                  {row.eventCount}{" "}{i18nT("s.5006ed0248")}{enOnly(row.eventCount === 1 ? "" : "s")} · {row.billerCount}{" "}{i18nT("s.05c8787f74")}{enOnly(row.billerCount === 1 ? "" : "s")}
                </div>
              </div>
              <div className="text-end tabular-nums">
                <div className="text-sm font-medium">{formatCents(row.netCents, row.currency)}</div>
                <div className="text-xs text-muted-foreground">
                  {formatCents(row.debitCents, row.currency)}{" "}{i18nT("s.7369c3ca5c")}</div>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
