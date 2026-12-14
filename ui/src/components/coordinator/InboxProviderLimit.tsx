import type { ReactNode } from "react";
import type { AttentionItem, AttentionProviderLimit } from "@paperclipai/shared";
import { Link } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";
import { t as i18nT } from "@/i18n";

function RetryStatus({ limit }: { limit: AttentionProviderLimit }) {
  if (limit.state === "needs_retry") return i18nT("s.f86db08e17");
  if (limit.state === "retry_requested") return i18nT("s.b36457c0a4");
  return <>{i18nT("s.c535a71665")}{limit.retryAt && <>{" "}{i18nT("s.43eef9a62a")}{" "}<time dateTime={limit.retryAt}>{formatDateTime(limit.retryAt)}</time></>}
  </>;
}

/** This disclosure has no dismissal or retry action. Both belong to the child cards. */
export function InboxLimitCards({ items, renderCard }: {
  items: readonly AttentionItem[];
  renderCard: (item: AttentionItem) => ReactNode;
}) {
  const chains = items.filter(item => item.providerLimit?.grouping === "retry_chain" && item.relatedIssue);
  const taskCount = new Set(chains.map(item => item.relatedIssue!.id)).size;
  if (taskCount < 2) return items.map(renderCard);
  const grouped = new Set(chains);
  return items.map(item => {
    if (!grouped.has(item)) return renderCard(item);
    if (item !== chains[0]) return null;
    return <details key="usage-limits" className="coordinator-decision-card">
      <summary className="cursor-pointer font-medium">{taskCount}{" "}{i18nT("s.67a5d7ac60")}</summary>
      <div className="mt-3 space-y-3">{chains.map(renderCard)}</div>
    </details>;
  });
}

export function InboxProviderLimit({ item, evidence }: { item: AttentionItem; evidence: readonly AttentionItem[] }) {
  const state = item.providerLimit!;
  if (state.grouping === "retry_chain" && item.relatedIssue) {
    const task = item.relatedIssue;
    return <div className="space-y-2">
      <h2><Link to={task.href!}>{task.identifier} {task.title}</Link></h2>
      <p className="text-sm"><RetryStatus limit={state} /></p>
      <p className="text-sm text-muted-foreground">{state.attempts} {state.attempts === 1 ? i18nT("s.38e4e4b0ad") : i18nT("s.05cf9ceb08")} · {state.resetAt
        ? <>{i18nT("s.493087b476")}{" "}<time dateTime={state.resetAt}>{formatDateTime(state.resetAt)}</time></>
        : i18nT("s.f3aa102fb0")}</p>
      <div className="flex flex-wrap items-center gap-3">
        {state.state === "needs_retry" && <Button size="sm" asChild><Link to={task.href!}>{i18nT("s.2d7ffef299")}</Link></Button>}
        <Link to={`/agents/${state.agentId}/runs/${state.runId}`} className="text-sm underline">{state.agentName}{" "}{i18nT("s.128ef65d8b")}</Link>
      </div>
    </div>;
  }
  const members = [item, ...evidence].filter(member => member.providerLimit && member.relatedIssue);
  const tasks = [...new Map(members.map(member => [member.relatedIssue!.id, member])).values()];
  const manual = tasks.filter(task => task.providerLimit!.state === "needs_retry");
  const title = manual.length
    ? i18nT("s.45ec871760", { length: manual.length, v1: manual.length === 1 ? i18nT("s.2e8a0d142a") : i18nT("s.c16222d150") })
    : i18nT("s.806c456437", { length: tasks.length, v1: tasks.length === 1 ? i18nT("s.dd1da3c1cc") : i18nT("s.480c939a2a") });
  const taskLabel = (count: number) => count === 1 ? i18nT("s.7fbb727db4") : i18nT("s.55d8727a05");
  const scheduled = tasks.filter(task => task.providerLimit!.state === "scheduled");
  const firstRetry = scheduled[0]?.providerLimit?.retryAt;
  const sharedRetryAt = firstRetry && scheduled.every(task => task.providerLimit!.retryAt === firstRetry) ? firstRetry : null;
  return <div className="space-y-3">
    <h2>{title}</h2>
    {state.resetAt && <p className="text-sm text-muted-foreground">{i18nT("s.493087b476")}{" "}<time dateTime={state.resetAt}>{formatDateTime(state.resetAt)}</time>.</p>}
    {scheduled.length > 0 && <p className="text-sm text-muted-foreground">{i18nT("s.0b9fc89a66")}{" "}{scheduled.length} {taskLabel(scheduled.length)}
      {sharedRetryAt && <>{" "}{i18nT("s.27e90dfa57")}{" "}<time dateTime={sharedRetryAt}>{formatDateTime(sharedRetryAt)}</time></>}.
    </p>}
    {!scheduled.length && !manual.length && <p className="text-sm text-muted-foreground">{i18nT("s.4f7ccde912")}</p>}
    {manual.length > 0 && <p className="text-sm text-muted-foreground">{i18nT("s.8320359d3d")}</p>}
    <details><summary className="cursor-pointer text-sm">{i18nT("s.69bd4ef9fb")}{" "}{tasks.length} {taskLabel(tasks.length)}</summary>
      <ul className="mt-2 space-y-2">{tasks.map(member => {
        const task = member.relatedIssue!;
        const limit = member.providerLimit!;
        return <li key={task.id} className="flex flex-wrap items-center gap-2 text-sm">
          <Link to={task.href!} className="underline">{task.identifier} {task.title}</Link>
          <span>{limit.agentName} · <RetryStatus limit={limit} /></span>
          <Link to={`/agents/${limit.agentId}/runs/${limit.runId}`} className="underline">{i18nT("s.cac6c0b799")}</Link>
        </li>;
      })}</ul>
    </details>
    {manual.length === 1 && <Button size="sm" asChild><Link to={manual[0]!.relatedIssue!.href!}>{i18nT("s.2d7ffef299")}</Link></Button>}
  </div>;
}
