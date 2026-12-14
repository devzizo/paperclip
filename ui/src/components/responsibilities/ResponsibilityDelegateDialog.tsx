import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Agent, ResponsibilityDelegationMode, ResponsibilityDelegationResult } from "@paperclipai/shared";
import { CircleCheck } from "lucide-react";
import { agentsApi } from "@/api/agents";
import { responsibilitiesApi } from "@/api/responsibilities";
import { describeError } from "@/api/errors";
import { QueryErrorState, useQueryView } from "@/components/QueryView";
import { usePrimaryAgentPresentation } from "@/components/primary-agent/PrimaryAgentPresentation";
import { SearchableSelect, type SearchableSelectGroup, type SearchableSelectOption } from "@/components/SearchableSelect";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "@/lib/router";
import { queryKeys } from "@/lib/queryKeys";
import {
  buildDelegationPayload,
  DEFAULT_DELEGATION_MODE,
  RESPONSIBILITY_DELEGATION_MODE_OPTIONS,
} from "@/lib/responsibilities";
import { issueUrl } from "@/lib/utils";
import { t as i18nT } from "@/i18n";

export interface ResponsibilityDelegateTarget {
  id: string;
  title: string;
}

export interface ResponsibilityDelegateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  responsibility: ResponsibilityDelegateTarget;
  /** Prefill for "What should the agent do?", e.g. the reason a responsibility needs you. */
  defaultTitle?: string;
  /** File the new task under this project. */
  projectId?: string | null;
  /** Called with the created task once the server accepts it. */
  onDelegated?: (result: ResponsibilityDelegationResult) => void;
}

interface AgentOption extends SearchableSelectOption {
  agent: Agent;
}

/** Agents that can take new work, the person's primary agent first. */
export function orderDelegationAgents(agents: readonly Agent[], primaryAgentId: string | null): Agent[] {
  const available = agents.filter((agent) => agent.status !== "terminated");
  const primary = available.find((agent) => agent.id === primaryAgentId);
  const rest = available
    .filter((agent) => agent !== primary)
    .sort((a, b) => a.name.localeCompare(b.name));
  return primary ? [primary, ...rest] : rest;
}

/**
 * "New task for an agent": pick who, how they work on it, and what to do.
 * Creates one task assigned to the agent, filed under the responsibility, and wakes it.
 */
export function ResponsibilityDelegateDialog({
  open,
  onOpenChange,
  companyId,
  responsibility,
  defaultTitle = "",
  projectId = null,
  onDelegated,
}: ResponsibilityDelegateDialogProps) {
  const queryClient = useQueryClient();
  const primary = usePrimaryAgentPresentation(companyId);
  const primaryAgentId = primary?.primaryAgentId ?? null;
  const agentsQuery = useQuery({
    queryKey: queryKeys.agents.list(companyId),
    queryFn: () => agentsApi.list(companyId),
    enabled: open && !!companyId,
  });
  const agentsView = useQueryView(agentsQuery);
  const ordered = useMemo(
    () => orderDelegationAgents(agentsQuery.data ?? [], primaryAgentId),
    [agentsQuery.data, primaryAgentId],
  );
  const groups = useMemo<SearchableSelectGroup<string, AgentOption>[]>(() => {
    const toOption = (agent: Agent): AgentOption => ({
      key: agent.id,
      value: agent.id,
      label: agent.name,
      searchText: [agent.title, agent.role].filter(Boolean).join(" "),
      agent,
    });
    const primaryAgent = ordered[0]?.id === primaryAgentId ? ordered[0] : null;
    const others = primaryAgent ? ordered.slice(1) : ordered;
    return [
      ...(primaryAgent ? [{ id: "primary", get label() { return i18nT("s.545a8d2865"); }, options: [toOption(primaryAgent)] }] : []),
      ...(others.length > 0 ? [{ id: "others", label: primaryAgent ? "Other agents" : undefined, options: others.map(toOption) }] : []),
    ];
  }, [ordered, primaryAgentId]);

  const [agentId, setAgentId] = useState("");
  const [mode, setMode] = useState<ResponsibilityDelegationMode>(DEFAULT_DELEGATION_MODE);
  const [title, setTitle] = useState(defaultTitle);
  const [instructions, setInstructions] = useState("");
  const [created, setCreated] = useState<ResponsibilityDelegationResult | null>(null);
  const titleInput = useRef<HTMLInputElement>(null);

  // Fresh form each time it opens, with the prefill for this launch.
  useEffect(() => {
    if (!open) return;
    setTitle(defaultTitle);
    setInstructions("");
    setMode(DEFAULT_DELEGATION_MODE);
    setCreated(null);
    setAgentId("");
  }, [open, defaultTitle]);

  // Default to the first choice (the primary agent when there is one).
  const effectiveAgentId = agentId || ordered[0]?.id || "";

  const delegate = useMutation({
    mutationFn: () =>
      responsibilitiesApi.delegate(
        responsibility.id,
        buildDelegationPayload({ title, instructions, assigneeAgentId: effectiveAgentId, mode, projectId }),
      ),
    onSuccess: (result) => {
      setCreated(result);
      onDelegated?.(result);
      void queryClient.invalidateQueries({ queryKey: queryKeys.responsibilities.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.issues.list(companyId) });
    },
  });

  // Reset a previous error when the form opens again.
  const resetDelegate = delegate.reset;
  useEffect(() => {
    if (open) resetDelegate();
  }, [open, resetDelegate]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !effectiveAgentId || delegate.isPending) return;
    delegate.mutate();
  };

  const assignee = created ? ordered.find((agent) => agent.id === created.issue.assigneeAgentId) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Start in "What to do": the agent picker opens when it takes focus, and
          opened unasked it covers the "How" choices below it. */}
      <DialogContent
        className="sm:max-w-xl"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          titleInput.current?.focus();
        }}
      >
        {created ? (
          <div className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CircleCheck className="size-5 text-(--status-task-icon-done)" aria-hidden="true" />{i18nT("s.de1d015c28")}</DialogTitle>
              <DialogDescription>
                {assignee ? i18nT("s.eaf2057cd8", { name: assignee.name }) : i18nT("s.402f7bc279")}{" "}{i18nT("s.a8046986d8")}{" "}{responsibility.title}.
              </DialogDescription>
            </DialogHeader>
            <Link
              to={issueUrl(created.issue)}
              className="flex items-baseline gap-2 rounded-md text-sm text-foreground underline-offset-4 hover:underline"
              onClick={() => onOpenChange(false)}
            >
              {created.issue.identifier ? (
                <span className="font-mono text-xs text-muted-foreground">{created.issue.identifier}</span>
              ) : null}
              <span>{created.issue.title}</span>
            </Link>
            <DialogFooter className="sm:justify-between">
              <Button variant="ghost" onClick={() => setCreated(null)}>{i18nT("s.85501281fd")}</Button>
              <Button onClick={() => onOpenChange(false)}>{i18nT("s.e9b450d14b")}</Button>
            </DialogFooter>
          </div>
        ) : (
          <form className="flex flex-col gap-5" onSubmit={submit}>
            <DialogHeader>
              <DialogTitle>{i18nT("s.726d5dc572")}</DialogTitle>
              <DialogDescription>{i18nT("s.2ea7fcb924")}{" "}{responsibility.title}{" "}{i18nT("s.d4c8b08578")}</DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-foreground">{i18nT("s.7d531617dd")}</span>
              <SearchableSelect<string, AgentOption>
                value={effectiveAgentId}
                groups={groups}
                onValueChange={(value) => setAgentId(value)}
                placeholder={agentsQuery.isPending ? i18nT("s.aa8e27d122") : i18nT("s.faaaf2b469")}
                searchPlaceholder={i18nT("s.97ce8aa50f")}
                emptyMessage={i18nT("s.ddd36080e5")}
                loading={agentsQuery.isPending}
                triggerAriaLabel="Agent"
                disablePortal
              />
              {agentsView.kind === "error" ? (
                <QueryErrorState
                  error={agentsView.error}
                  size="inline"
                  action="load agents"
                  onRetry={agentsView.retry}
                  retrying={agentsView.isFetching}
                />
              ) : null}
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-foreground">{i18nT("s.0c81abc87b")}</span>
              <RadioCardGroup
                ariaLabel="How the agent works"
                value={mode}
                onValueChange={(value) => setMode(value as ResponsibilityDelegationMode)}
                options={RESPONSIBILITY_DELEGATION_MODE_OPTIONS.map((option) => ({
                  value: option.value,
                  title: option.title,
                  description: option.description,
                }))}
                className="sm:grid-cols-2"
              />
            </div>

            <label className="flex flex-col gap-2 text-sm">
              <span className="font-medium text-foreground">{i18nT("s.779b1d581e")}</span>
              <Input
                ref={titleInput}
                value={title}
                maxLength={200}
                placeholder={i18nT("s.591b6ffc2e")}
                onChange={(event) => setTitle(event.target.value)}
                required
              />
            </label>
            <label className="flex flex-col gap-2 text-sm">
              <span className="font-medium text-foreground">{i18nT("s.ead9064285")}{" "}<span className="font-normal text-muted-foreground">{i18nT("s.b16c7ac6fa")}</span>
              </span>
              <Textarea
                rows={3}
                value={instructions}
                placeholder={i18nT("s.3a97374fb6")}
                onChange={(event) => setInstructions(event.target.value)}
              />
            </label>

            {delegate.error ? (
              <p role="alert" className="text-sm text-destructive">{i18nT("s.3f1329984a")}{" "}{describeError(delegate.error).body}
              </p>
            ) : null}

            <DialogFooter className="sm:justify-between">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>{i18nT("s.77dfd2135f")}</Button>
              <Button type="submit" disabled={!title.trim() || !effectiveAgentId || delegate.isPending}>
                {delegate.isPending ? i18nT("s.3ff0e29b3e") : i18nT("s.f1f1450ff8")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
