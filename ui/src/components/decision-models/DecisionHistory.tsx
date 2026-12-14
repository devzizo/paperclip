import { useQuery } from "@tanstack/react-query";
import type { DecisionHistoryEntry } from "@paperclipai/shared";
import { decisionModelsApi } from "@/api/decision-models";
import { Link } from "@/lib/router";
import { formatDateTime, formatTokens, formatDetailedCents } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { t as i18nT } from "@/i18n";

export function DecisionHistoryTable({ entries, fastResponse = false, fastResponsesEnabled = true }: { entries: (DecisionHistoryEntry & { publicationStatus?: string; connectionName?: string | null })[]; fastResponse?: boolean; fastResponsesEnabled?: boolean }) {
  if (!entries.length) return <p className="text-sm text-muted-foreground">{fastResponse ? i18nT("s.9daaa488d8") : i18nT("s.cf97040250")} <Link to={fastResponse && !fastResponsesEnabled ? "/company/settings/instance/experimental" : "/company/settings/connections"} className="underline underline-offset-4">{fastResponse ? fastResponsesEnabled ? i18nT("s.ace284f0b9") : i18nT("s.a00490d6dc") : i18nT("s.8857190707")}</Link>{" "}{i18nT("s.fbf2753ac0")}</p>;
  return <div className="space-y-3">
    <p className="text-xs text-muted-foreground">{i18nT("s.85a51b17d4")}</p>
    <div className="overflow-x-auto"><table className="w-full text-sm" aria-label={fastResponse ? i18nT("s.9fa5be8783") : i18nT("s.1a0854a01e")}>
      <thead><tr className="border-b border-border text-muted-foreground">{["When / feature", "Responsible", "Task", ...(fastResponse ? ["Connection"] : []), "Model", "Status", "Duration", "Tokens in / out", "Cost"].map(label => <th key={label} className="px-3 py-2 text-start font-medium">{label}</th>)}</tr></thead>
      <tbody>{entries.map(row => <tr key={row.id} className="border-b border-border last:border-0">
        <td className="px-3 py-3"><div className="whitespace-nowrap">{formatDateTime(row.startedAt)}</div><div className="text-xs text-muted-foreground">{row.feature === "settings.test" ? i18nT("s.624ea17aa7") : row.feature}</div></td>
        <td className="px-3 py-3">{row.actorType === "system" ? i18nT("s.f8fc3bb036") : row.userName ?? (row.responsibleUserId === "local-board" ? i18nT("s.82a46d304a") : i18nT("s.10e4f4b8ab"))}</td>
        <td className="px-3 py-3">{row.issueId ? <Link className="underline underline-offset-4" to={`/issues/${row.issueIdentifier ?? row.issueId}`}>{row.issueIdentifier ?? i18nT("s.39e023c51d")}</Link> : "—"}</td>
        {fastResponse && <td className={`px-3 py-3 ${ANALYTICS_MASK_CLASS}`}>{row.connectionName ?? (row.connectionId ? i18nT("s.505176cc7b") : "—")}</td>}
        <td className="px-3 py-3 font-mono text-xs">{row.model}</td>
        <td className="px-3 py-3"><div>{row.status === "succeeded" ? i18nT("s.c8fbda9095") : row.status === "running" ? i18nT("s.73989d9c59") : row.status === "unknown" ? i18nT("s.eeccd83bef") : row.status === "skipped" ? i18nT("s.5a000ad7bd") : row.status === "pending" ? i18nT("s.96f608c16c") : i18nT("s.09fef5d8d9")}</div>{row.publicationStatus && <div className="text-xs text-muted-foreground">{row.publicationStatus}</div>}{row.errorCode && <div className="text-xs text-muted-foreground">{row.errorCode.replaceAll("_", " ")}</div>}</td>
        <td className="px-3 py-3 font-mono">{row.durationMs === null ? "—" : `${(row.durationMs / 1000).toFixed(1)}s`}</td>
        <td className="whitespace-nowrap px-3 py-3 font-mono">{row.inputTokens === null ? "—" : formatTokens(row.inputTokens)} / {row.outputTokens === null ? "—" : formatTokens(row.outputTokens)}</td>
        <td className="px-3 py-3 font-mono"><div>{row.costCents === null ? i18nT("s.bc7819b34f") : formatDetailedCents(row.costCents)}</div>{row.costStatus !== "unpriced" && row.costStatus && <span className="text-xs text-muted-foreground">{row.costStatus === "estimated" ? i18nT("s.ae64c7cf8d") : i18nT("s.73c20ded5e")}</span>}</td>
      </tr>)}</tbody>
    </table></div>
  </div>;
}
export function DecisionHistory({ companyId, from, to }: { companyId: string; from?: string | null; to?: string | null }) {
  const query = useQuery({ queryKey: ["decision-history", companyId, from, to], queryFn: () => decisionModelsApi.history(companyId, from, to), refetchInterval: q => q.state.data?.some(row => row.status === "running") ? 5000 : false });
  if (query.isPending) return <p className="text-sm text-muted-foreground">{i18nT("s.c1e74eadf0")}</p>;
  if (query.error) return <div role="alert" className="space-y-2"><p className="text-sm text-destructive">{i18nT("s.6247d8303f")}</p><Button variant="outline" onClick={() => void query.refetch()}>{i18nT("s.042c862e44")}</Button></div>;
  return <DecisionHistoryTable entries={query.data ?? []} />;
}
