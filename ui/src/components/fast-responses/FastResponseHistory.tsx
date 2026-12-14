import { useQuery } from "@tanstack/react-query";
import { fastResponsesApi } from "@/api/fast-responses";
import { DecisionHistoryTable } from "@/components/decision-models/DecisionHistory";
import { Button } from "@/components/ui/button";
import { useFastResponsesEnabled } from "@/hooks/useFastResponsesEnabled";
import { t as i18nT } from "@/i18n";
export function FastResponseHistory({
  companyId,
  from,
  to,
}: {
  companyId: string;
  from?: string | null;
  to?: string | null;
}) {
  const { enabled } = useFastResponsesEnabled();
  const query = useQuery({
    queryKey: ["fast-response-history", companyId, from, to],
    queryFn: () =>
      fastResponsesApi.history(companyId, from ?? undefined, to ?? undefined),
    refetchInterval: (q) =>
      q.state.data?.some(
        (r) =>
          ["pending", "running"].includes(r.status) ||
          ["pending", "streaming", "retry"].includes(r.publicationStatus),
      )
        ? 3000
        : false,
  });
  if (query.isPending)
    return (
      <p className="text-sm text-muted-foreground">{i18nT("s.d97dceb739")}</p>
    );
  if (query.error)
    return (
      <div role="alert">
        <p className="text-sm text-destructive">{i18nT("s.0a528bab6e")}</p>
        <Button variant="outline" onClick={() => void query.refetch()}>{i18nT("s.042c862e44")}</Button>
      </div>
    );
  return <DecisionHistoryTable entries={query.data ?? []} fastResponse fastResponsesEnabled={enabled} />;
}
