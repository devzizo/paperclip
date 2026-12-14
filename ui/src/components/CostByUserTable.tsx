import type { CostByUserReport } from "@paperclipai/shared";
import { CostAmount } from "./CostAmount";
import { Identity } from "./Identity";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { formatTokens } from "../lib/utils";
import { t as i18nT } from "@/i18n";

export function CostByUserTable({ report }: { report: CostByUserReport }) {
  return (
    <Card className="min-w-0 max-w-full gap-3 py-4">
      <CardHeader className="gap-0 px-5">
        <CardTitle className="text-base">{i18nT("s.77cfc4f41c")}</CardTitle>
      </CardHeader>
      <CardContent className="min-w-0 px-5">
        <div className="max-w-full overflow-x-auto">
          <table aria-label={i18nT("s.dd07d46925")} className="w-full text-sm">
            <thead className="text-muted-foreground">
              <tr className="border-b border-border">
                <th scope="col" className="py-2 pe-4 text-start font-medium">{i18nT("s.9f8a2389a2")}</th>
                <th scope="col" className="px-4 py-2 text-end font-medium">{i18nT("s.fcde5c325d")}</th>
                <th scope="col" className="px-4 py-2 text-end font-medium">{i18nT("s.b568d47f2e")}</th>
                <th scope="col" className="px-4 py-2 text-end font-medium">{i18nT("s.4bed336194")}</th>
                <th scope="col" className="py-2 ps-4 text-end font-medium">{i18nT("s.64ae43e8fe")}</th>
              </tr>
            </thead>
            <tbody>
              {report.rows.length === 0 && (
                <tr><td colSpan={5} className="py-3 text-muted-foreground">{i18nT("s.f9886d16de")}</td></tr>
              )}
              {report.rows.map(row => (
                <tr key={row.userId ?? "unattributed"} className="border-b border-border last:border-0">
                  <th scope="row" className="py-3 pe-4 text-start font-normal">
                    {row.userId ? <Identity name={row.userName ?? "Unknown user"} avatarUrl={row.userImage} /> : i18nT("s.61047288c6")}
                  </th>
                  <td className="px-4 py-3 text-end tabular-nums">{row.runCount.toLocaleString()}</td>
                  <td className="px-4 py-3 text-end tabular-nums">
                    {formatTokens(row.inputTokens + row.cachedInputTokens)}
                    {row.cachedInputTokens > 0 && <div className="whitespace-nowrap text-xs text-muted-foreground">{formatTokens(row.cachedInputTokens)}{" "}{i18nT("s.0c93713c1e")}</div>}
                  </td>
                  <td className="px-4 py-3 text-end tabular-nums">{formatTokens(row.outputTokens)}</td>
                  <td className="py-3 ps-4 text-end tabular-nums">
                    <CostAmount costCents={row.costCents} eventCount={row.eventCount} estimatedEventCount={row.estimatedEventCount} unpricedEventCount={row.unpricedEventCount} />
                    {row.unpricedEventCount > 0 && <div className="whitespace-nowrap text-xs text-muted-foreground">{row.unpricedEventCount}{" "}{i18nT("s.020448ecdb")}{" "}{row.unpricedEventCount === 1 ? i18nT("s.5ea9c348e5") : i18nT("s.c758ce5194")}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {report.rows.some(row => row.userId === null) && (
          <p className="mt-3 text-xs text-muted-foreground">{i18nT("s.2e66b5faf5")}</p>
        )}
      </CardContent>
    </Card>
  );
}
