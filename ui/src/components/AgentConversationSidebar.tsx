import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronsUpDown, MoreVertical, PanelLeftOpen, Plus, Search, Settings2, Users, X } from "lucide-react";
import { SortablePinnedList, SortablePinnedRow } from "./PinnedNavigationList";
import { Badge } from "./ui/badge";
import type { Agent } from "@paperclipai/shared";
import { AgentChatPicker } from "@/components/AgentChatPicker";
import { AgentAvatar } from "@/components/AgentAvatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Link, useNavigate } from "@/lib/router";
import { agentRouteRef, cn } from "@/lib/utils";
import { agentDetailHref } from "@/pages/agent-detail-navigation";
import { t as i18nT } from "@/i18n";

export interface AgentConversationSidebarProps {
  agents: Agent[];
  compact?: boolean;
  mobileSwitcher?: boolean;
  /** Agents with a saved conversation; defaults to every listed agent. */
  existingChatAgentIds?: readonly string[];
  availableAgents?: Agent[];
  activeId?: string;
  activeAgent?: Agent;
  previews?: Record<string, string>;
  unreadAgentIds?: readonly string[];
  unreadMessageCounts?: ReadonlyMap<string, number>;
  loading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
  initialSearch?: string;
  onSelect?: (agent: Agent, signal?: AbortSignal) => void | Promise<void>;
  onBrowse?: () => void;
  onAddChat?: (agent: Agent, signal?: AbortSignal) => void | Promise<void>;
  historyLoading?: boolean;
  historyError?: Error | null;
  onRetryHistory?: () => void;
  onCreateAgent?: () => void;
  onConfigureAgent?: (agent: Agent) => void;
  renderAgentAction?: (agent: Agent) => ReactNode;
  pinnedAgentIds?: readonly string[];
  pinError?: string | null;
  onReorderPins?: (ids: string[]) => void;
}

const NO_PINNED_AGENTS: readonly string[] = [];
const contactRowClassName = "agent-pin-row agent-contact-pin-row group/agent-pin relative rounded-md";

/** Searchable navigation for one conversation per agent. */
export function AgentConversationSidebar({ agents, compact = false, mobileSwitcher = false, existingChatAgentIds, availableAgents = agents, activeId, activeAgent: providedActiveAgent, previews = {}, unreadAgentIds = [], unreadMessageCounts, loading = false, error, onRetry, initialSearch = "", onSelect, onBrowse, onAddChat, historyLoading, historyError, onRetryHistory, onCreateAgent, onConfigureAgent, renderAgentAction, pinnedAgentIds = NO_PINNED_AGENTS, pinError, onReorderPins }: AgentConversationSidebarProps) {
  const navigate = useNavigate();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [openMenuAgentId, setOpenMenuAgentId] = useState<string | null>(null);
  const [search, setSearch] = useState(initialSearch);
  const searchRef = useRef<HTMLInputElement>(null);
  const headingId = useId();
  const unreadIds = useMemo(() => new Set(unreadAgentIds), [unreadAgentIds]);
  const pinnedIds = useMemo(() => new Set(pinnedAgentIds), [pinnedAgentIds]);
  const activeAgent = useMemo(() => {
    if (!mobileSwitcher) return undefined;
    if (providedActiveAgent !== undefined) return providedActiveAgent;
    return activeId ? agents.find((agent) => agent.id === activeId) : undefined;
  }, [activeId, agents, mobileSwitcher, providedActiveAgent]);
  const otherUnreadCount = useMemo(() => {
    if (!mobileSwitcher || !unreadMessageCounts) return 0;
    let total = 0;
    for (const [id, count] of unreadMessageCounts) {
      if (id !== activeId && count > 0) total += count;
    }
    return total;
  }, [activeId, mobileSwitcher, unreadMessageCounts]);
  const pickerTrigger = compact ? (
    <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={i18nT("s.ebac0667e9")} title={i18nT("s.ebac0667e9")}>
      <PanelLeftOpen className="size-4" aria-hidden />
    </Button>
  ) : mobileSwitcher ? (
    <Button
      variant="ghost"
      size="sm"
      data-mobile-contextual-nav="agent-chat"
      aria-label={i18nT("s.ebac0667e9")}
      className="h-8 w-full max-w-full justify-between gap-2 px-2 text-xs font-medium text-foreground"
    >
      <span className="flex min-w-0 items-center gap-2">
        {activeAgent ? (
          <AgentAvatar agent={activeAgent} size={20} />
        ) : (
          <Users className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        )}
        <span className="truncate">{activeAgent ? activeAgent.name : i18nT("s.faaaf2b469")}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
        {otherUnreadCount > 0 ? (
          <Badge
            variant="ghost"
            className="bg-primary px-1.5 py-0 text-(length:--text-nano) leading-tight font-mono tabular-nums text-primary-foreground"
          >
            {otherUnreadCount > 99 ? "99+" : otherUnreadCount}
          </Badge>
        ) : null}
        <ChevronsUpDown className="size-3.5 shrink-0" aria-hidden="true" />
      </span>
    </Button>
  ) : undefined;
  const picker = <AgentChatPicker agents={compact || mobileSwitcher ? agents : availableAgents} open={pickerOpen} onOpenChange={setPickerOpen}
    trigger={pickerTrigger}
    unreadMessageCounts={unreadMessageCounts}
    existingChatAgentIds={existingChatAgentIds ?? agents.map(agent => agent.id)} loading={loading} error={error} onRetry={onRetry}
    renderAgentIcon={agent => <AgentAvatar agent={agent} size={32} />}
    onSelect={async (agent, signal) => {
      if (onAddChat) await onAddChat(agent, signal);
      else if (onSelect) await onSelect(agent, signal);
      else navigate(`/chats/${encodeURIComponent(agentRouteRef(agent))}`);
      if (!signal?.aborted) setSearch("");
    }} />;
  if (compact) return picker;
  if (mobileSwitcher) {
    return (
      <div className="flex flex-col gap-1.5 border-b border-border bg-background px-3 py-1.5">
        {picker}
        {historyError ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 px-2 py-1">
            <p className="text-xs text-muted-foreground">{i18nT("s.ec9886d6a8")}</p>
            {onRetryHistory ? (
              <Button variant="outline" size="sm" onClick={onRetryHistory}>{i18nT("s.a55c5fd799")}</Button>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }
  const query = search.trim().toLocaleLowerCase();
  const matching = agents.filter(agent => `${agent.name} ${agent.title ?? ""} ${agent.role}`.toLocaleLowerCase().includes(query));
  const byId = new Map(matching.map(agent => [agent.id, agent]));
  const pins = pinnedAgentIds.flatMap(id => {
    const agent = byId.get(id);
    return agent ? [agent] : [];
  });
  const visible = [...pins, ...matching.filter(agent => !pinnedIds.has(agent.id))];
  const visiblePinnedIds = pins.map(agent => agent.id);
  function focusSearch() {
    setSearch("");
    searchRef.current?.focus();
  }
  return <aside aria-labelledby={headingId} className="flex h-full min-h-0 flex-col border-e border-border bg-background">
    <h2 id={headingId} className="sr-only">{i18nT("s.90f1333e58")}</h2>
    <div className="flex shrink-0 items-center gap-2 px-3 pb-3 pt-5">
      <div className="relative min-w-0 flex-1">
        <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input ref={searchRef} aria-label={i18nT("s.9ad51deafc")} placeholder={i18nT("s.9ad51deafc")} value={search} onChange={event => setSearch(event.target.value)}
          onKeyDown={event => { if (event.key === "Escape") { event.stopPropagation(); setSearch(""); } }}
          className="h-9 ps-8 pe-8 text-xs md:text-xs" />
        {search && <Button variant="ghost" size="icon-xs" aria-label={i18nT("s.67300d0fed")} className="absolute end-1 top-1/2 -translate-y-1/2" onClick={focusSearch}><X className="size-3" /></Button>}
      </div>
    </div>
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 pb-3 scrollbar-auto-hide">
      <span role="status" className="sr-only">{loading ? i18nT("s.e9d88803b5") : `${visible.length} ${visible.length === 1 ? i18nT("s.0608c40546") : i18nT("s.e7052aeb5d")}`}</span>
      {historyLoading && <p role="status" className="px-2 text-xs text-muted-foreground">{i18nT("s.6d7762e451")}</p>}
      {historyError && <div role="alert" className="flex flex-col items-start gap-2 px-2 py-3">
        <p className="text-xs text-muted-foreground">{i18nT("s.ec9886d6a8")}</p>
        <Button variant="outline" size="sm" onClick={onRetryHistory}>{i18nT("s.a55c5fd799")}</Button>
      </div>}
      {pinError && <p role="alert" className="px-2 text-xs text-destructive">{pinError}</p>}
      {error ? <div role="alert" className="flex flex-col items-start gap-2 px-2 py-6"><p className="text-sm">{i18nT("s.6df847d8d8")}</p><Button variant="outline" size="sm" onClick={onRetry}>{i18nT("s.042c862e44")}</Button></div> : loading ? <div aria-hidden="true" className="flex flex-col gap-1">
        {[0, 1, 2, 3].map(index => <div key={index} className="flex items-center gap-3 rounded-md px-2 py-3 motion-safe:animate-pulse">
          <div className="size-8 shrink-0 rounded-lg bg-muted" />
          <div className="flex flex-1 flex-col gap-2"><div className="h-3 w-2/3 rounded-sm bg-muted" /><div className="h-2 w-full rounded-sm bg-muted" /></div>
        </div>)}
      </div> : visible.length ? <nav aria-label={i18nT("s.4a0447d775")} className="flex flex-col gap-1">
        <SortablePinnedList keys={visiblePinnedIds} onReorder={onReorderPins}>
        {visible.map(agent => {
          const unreadCount = unreadMessageCounts?.get(agent.id) ?? 0;
          const canReorder = pinnedIds.has(agent.id) && !!onReorderPins;
          const menuOpen = openMenuAgentId === agent.id;
          const routeRef = encodeURIComponent(agent.status === "terminated" ? agent.id : agentRouteRef(agent));
          const configureHref = agentDetailHref(routeRef, "runtime");
          return <SortablePinnedRow key={agent.id} id={agent.id} label={agent.name} disabled={!canReorder} className={contactRowClassName}
            data-selected={activeId === agent.id || undefined}
            data-menu-open={menuOpen || undefined}
            handleClassName="static end-auto top-auto translate-y-0 size-8 pointer-coarse:size-7 opacity-100 focus-visible:outline-none" handleIconClassName="size-4">
            {handle => <>
              <div className={cn(
                "agent-contact-row relative flex min-w-0 items-center gap-3 pointer-coarse:gap-2 rounded-md px-2.5 py-3 text-start transition-colors",
                activeId === agent.id
                  ? "bg-accent text-accent-foreground"
                  : "group-hover/agent-pin:bg-accent/60 group-focus-within/agent-pin:bg-accent/60 group-data-[menu-open=true]/agent-pin:bg-accent/60",
              )}>
                <Link to={`/chats/${routeRef}`}
                  aria-label={i18nT("s.73d31931fd", { name: agent.name })}
                  aria-current={activeId === agent.id ? "page" : undefined}
                  title={`${agent.name}${agent.title ? ` · ${agent.title}` : ""}`}
                  onClick={event => { if (onSelect) { event.preventDefault(); onSelect(agent); } }}
                  className="shrink-0 after:absolute after:inset-0 after:rounded-md focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring">
                  <AgentAvatar agent={agent} size={40} />
                </Link>
                <span className="agent-pin-text pointer-events-none relative flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-medium">{agent.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{agent.status === "terminated" ? i18nT("s.a1848f42ec") : agent.title ?? agent.role}</span>
                </span>
                {unreadCount > 0 ? <Badge variant="ghost" aria-label={i18nT("s.f1b5d56db4", { unreadCount: unreadCount, v1: unreadCount === 1 ? i18nT("s.6f9b9af3cd") : i18nT("s.17f3467db1"), name: agent.name })} className="shrink-0 bg-primary font-mono tabular-nums text-primary-foreground transition-opacity group-hover/agent-pin:opacity-0 group-focus-within/agent-pin:opacity-0 group-data-[menu-open=true]/agent-pin:opacity-0 pointer-coarse:pointer-events-none pointer-coarse:absolute pointer-coarse:start-9 pointer-coarse:top-1.5 pointer-coarse:z-10 pointer-coarse:h-4 pointer-coarse:min-w-4 pointer-coarse:px-1 pointer-coarse:py-0 pointer-coarse:text-(length:--text-nano) pointer-coarse:leading-none pointer-coarse:ring-2 pointer-coarse:ring-background pointer-coarse:opacity-100">{unreadCount}</Badge>
                  : unreadIds.has(agent.id) && <span role="img" aria-label={i18nT("s.e926d329fb", { name: agent.name })} className="size-2 shrink-0 rounded-full bg-primary transition-opacity group-hover/agent-pin:opacity-0 group-focus-within/agent-pin:opacity-0 group-data-[menu-open=true]/agent-pin:opacity-0 pointer-coarse:pointer-events-none pointer-coarse:absolute pointer-coarse:start-11 pointer-coarse:top-2.5 pointer-coarse:z-10 pointer-coarse:ring-2 pointer-coarse:ring-background pointer-coarse:opacity-100" />}
              </div>
              <div className="agent-contact-actions pointer-events-none absolute inset-y-1 end-2 pointer-coarse:end-1 flex items-center rounded-md opacity-0 transition-opacity group-hover/agent-pin:pointer-events-auto group-hover/agent-pin:opacity-100 group-focus-within/agent-pin:pointer-events-auto group-focus-within/agent-pin:opacity-100 group-data-[menu-open=true]/agent-pin:pointer-events-auto group-data-[menu-open=true]/agent-pin:opacity-100 pointer-coarse:pointer-events-auto pointer-coarse:opacity-100">
                <DropdownMenu
                  open={menuOpen}
                  onOpenChange={open => {
                    setOpenMenuAgentId(current => (open ? agent.id : current === agent.id ? null : current));
                  }}
                >
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label={i18nT("s.429e586d01", { name: agent.name })}
                      title={i18nT("s.429e586d01", { name: agent.name })}
                      onClick={event => event.stopPropagation()}
                      className="flex size-8 pointer-coarse:size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:text-foreground"
                    >
                      <MoreVertical aria-hidden="true" className="size-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="max-w-72">
                    <DropdownMenuItem asChild>
                      <Link
                        to={configureHref}
                        onClick={() => {
                          onConfigureAgent?.(agent);
                        }}
                      >
                        <Settings2 aria-hidden="true" className="size-4" />
                        <span className="truncate">{i18nT("s.792c81a4cf")}{" "}{agent.name}</span>
                      </Link>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                {renderAgentAction?.(agent)}
                {handle}
              </div>
            </>}
          </SortablePinnedRow>;
        })}
        </SortablePinnedList>
      </nav> : !agents.length && (historyLoading || historyError) ? null : <div className="flex flex-col items-start gap-2 px-2 py-6">
        <p className="text-sm font-medium">{agents.length ? i18nT("s.b1da2fe49c") : i18nT("s.adf816956b")}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">{agents.length ? i18nT("s.bb064a71ed") : i18nT("s.c86ef1b22c")}</p>
        {!agents.length && <Button variant="outline" size="sm" onClick={() => setPickerOpen(true)}>{i18nT("s.faaaf2b469")}</Button>}
        {agents.length > 0 && <Button variant="outline" size="sm" onClick={focusSearch}>{i18nT("s.67300d0fed")}</Button>}
      </div>}
      {onCreateAgent && !loading && !error && <button type="button" onClick={onCreateAgent}
        className="flex min-w-0 items-center gap-3 rounded-md px-2.5 py-3 text-start hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center"><span className="agent-contact-create flex size-8 items-center justify-center bg-muted"><Plus className="size-5 text-foreground" /></span></span>
        <span className="text-sm font-medium">{i18nT("s.e02d71d126")}</span>
      </button>}
    </div>
    {onBrowse && <div className="shrink-0 px-3 py-4">
      <Button variant="ghost" size="sm" className="w-full justify-start gap-2 px-2 text-muted-foreground" onClick={onBrowse}>
        <Users className="size-4" />{i18nT("s.788dbb9239")}</Button>
    </div>}
    {picker}
  </aside>;
}
