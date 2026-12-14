import { QueryErrorState, useQueryView } from "@/components/QueryView";
import { useState, type ReactNode } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { Agent, DecisionHistoryScope } from "@paperclipai/shared";
import { attentionApi } from "@/api/attention";
import { projectsApi } from "@/api/projects";
import { useNavigate } from "@/lib/router";
import { queryKeys } from "@/lib/queryKeys";
import { DECISION_HISTORY_OUTCOME_OPTIONS, DECISION_HISTORY_SCOPE_OPTIONS, DEFAULT_DECISION_HISTORY_SCOPE } from "@/lib/coordinator-attention";
import { CoordinatorDecisionReceipt as Receipt } from "@/components/coordinator/CoordinatorDecisionReceipt";
import { ToolbarSearch } from "@/components/ToolbarSearch";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/EmptyState";
import { InboxFilter } from "@/components/InboxFilter";
import { t as i18nT } from "@/i18n";

type Group = "none" | "task" | "agent" | "project";

/** "Handled for me" is a filter on who the card was for, not an outcome (PAP-749 plan §6). */
const HANDLED_FOR_ME = "handled_for_me";

/**
 * The Decision history panel of both Decisions pages (PAP-749 plan §3): every
 * closed card — answered, approved, withdrawn, expired or closed with its
 * task, approvals included. It opens on "Handled by me or for me"; Everyone
 * lists every person's (PAP-768). Search, filter by outcome, agent and
 * project within either, and open the task or approval.
 */
export function DecisionHistoryPanel({
  companyId,
  agents,
  userLabelMap,
  afterControls,
}: {
  companyId: string;
  agents: Agent[];
  userLabelMap?: ReadonlyMap<string, string>;
  afterControls?: ReactNode;
}) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [outcome, setOutcome] = useState("");
  const [agentId, setAgentId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [groupBy, setGroupBy] = useState<Group>("none");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [scope, setScope] = useState<DecisionHistoryScope>(DEFAULT_DECISION_HISTORY_SCOPE);
  const projects = useQuery({ queryKey: queryKeys.projects.list(companyId), queryFn: () => projectsApi.list(companyId) });
  const history = useInfiniteQuery({
    queryKey: [...queryKeys.attention(companyId), "history", { search, outcome, agentId, projectId, sort, scope }],
    queryFn: ({ pageParam }) => attentionApi.history(companyId, {
      search, agentId, projectId, sort, scope, cursor: pageParam, limit: 40,
      ...(outcome === HANDLED_FOR_ME ? { handledForMe: true } : { outcome }),
    }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const historyView = useQueryView(history);
  const waiting = historyView.kind === "loading" || historyView.kind === "reconnecting";
  const items = history.data?.pages.flatMap((page) => page.items) ?? [];
  const groups = new Map<string, typeof items>();
  for (const item of items) {
    const label = groupBy === "task" ? item.issueIdentifier ?? item.issueTitle ?? i18nT("s.65596504f6") : groupBy === "agent" ? item.agentName ?? i18nT("s.6f441b7142") : groupBy === "project" ? item.projectName ?? i18nT("s.c326b75775") : "";
    groups.set(label, [...(groups.get(label) ?? []), item]);
  }
  return <div className="space-y-5" data-decision-history>
    <div role="toolbar" aria-label={i18nT("s.34476eccbf")} className="space-y-5">
      <ToolbarSearch query={search} onQueryChange={setSearch} label={i18nT("s.77f314f865")} placeholder={i18nT("s.9f168b29a3")} />
      <div data-canonical-toolbar="history">
        <InboxFilter<DecisionHistoryScope> label={i18nT("s.40e1bdcde6")} heading={i18nT("s.dca191a91b")} value={scope}
          options={DECISION_HISTORY_SCOPE_OPTIONS} onChange={setScope} />
        <InboxFilter label={i18nT("s.19340dbbdf")} heading={i18nT("s.d3f0610632")} value={outcome} onChange={setOutcome}
          options={[{ value: "", get label() { return i18nT("s.8769f8f20d"); } }, ...DECISION_HISTORY_OUTCOME_OPTIONS, { value: HANDLED_FOR_ME, get label() { return i18nT("s.d248002d51"); } }]} />
        <InboxFilter<typeof sort> label={i18nT("s.3c55f74556")} heading={i18nT("s.a2a5bdeca9")} value={sort} onChange={setSort}
          options={[{ value: "newest", get label() { return i18nT("s.f5ec7772ca"); } }, { value: "oldest", get label() { return i18nT("s.6a99c65c33"); } }]} />
        <InboxFilter label={i18nT("s.7acd52ab06")} heading={i18nT("s.64acf7e2a7")} value={agentId} onChange={setAgentId}
          options={[{ value: "", get label() { return i18nT("s.b94d6ccc42"); } }, ...agents.map(agent => ({ value: agent.id, label: agent.name }))]} />
        <InboxFilter label={i18nT("s.d3366ba37d")} heading={i18nT("s.53e890d5f0")} value={projectId} onChange={setProjectId}
          options={[{ value: "", get label() { return i18nT("s.403b21693e"); } }, ...(projects.data ?? []).map(project => ({ value: project.id, label: project.name }))]} />
        <InboxFilter<Group> label={i18nT("s.280e8951f0")} heading={i18nT("s.8f0d8d8348")} value={groupBy} onChange={setGroupBy}
          options={[{ value: "none", get label() { return i18nT("s.a0d021ffbc"); } }, { value: "task", get label() { return i18nT("s.f00aeca27b"); } }, { value: "agent", get label() { return i18nT("s.465814ada4"); } }, { value: "project", get label() { return i18nT("s.41c4236248"); } }]} />
      </div>
    </div>
    {afterControls}
    {waiting ? <p role="status" className="text-sm text-muted-foreground">{i18nT("s.2eb515b0d2")}</p> : null}
    {historyView.kind === "error" ? <QueryErrorState error={historyView.error} onRetry={historyView.retry} /> : null}
    {!waiting && historyView.kind !== "error" && !items.length && <EmptyState placement="upper"
      message={scope === "mine" && !search && !outcome && !agentId && !projectId ? i18nT("s.ad36f193c7") : i18nT("s.9f9bb27815")}
      action={scope === "mine" ? "Show everyone's decisions" : undefined}
      onAction={() => setScope("all")}
      hideActionIcon
    />}
    <div className="space-y-4">{[...groups].map(([label, entries]) => <section key={label} className="space-y-3">
      {label && <h3 className="text-sm font-medium text-muted-foreground">{label}</h3>}
      {entries.map(item => <Receipt key={item.id} item={item} onOpen={navigate} userLabelMap={userLabelMap} showTimestamp />)}
    </section>)}</div>
    {history.hasNextPage ? <Button variant="outline" disabled={history.isFetchingNextPage} onClick={() => void history.fetchNextPage()}>{history.isFetchingNextPage ? i18nT("s.33ce417454") : i18nT("s.795fe8009a")}</Button> : null}
  </div>;
}
