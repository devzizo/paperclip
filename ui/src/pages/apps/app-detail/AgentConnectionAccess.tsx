import { useMemo, useState } from "react";
import type { Agent, ToolCatalogEntry, ToolPolicy, ToolProfileConfiguration } from "@paperclipai/shared";
import { AgentAvatar } from "@/components/AgentAvatar";
import { Button } from "@/components/ui/button";
import { describeError } from "@/api/errors";
import { actionLabel } from "./action-permissions";
import { activeConnectionIntentProfiles } from "./saved-permissions";
import { t as i18nT } from "@/i18n";

export function AgentConnectionAccess({ connectionId, profiles, policies, catalog, agents, canManage, onRemove }: {
  connectionId: string;
  profiles: ToolProfileConfiguration[];
  policies: ToolPolicy[];
  catalog: ToolCatalogEntry[];
  agents: Agent[];
  canManage: boolean;
  onRemove: (profileId: string) => Promise<unknown>;
}) {
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const grants = useMemo(() => activeConnectionIntentProfiles(profiles, connectionId), [profiles, connectionId]);
  const agentsById = useMemo(() => new Map(agents.map(agent => [agent.id, agent])), [agents]);
  const approvalKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const policy of policies) {
      if (policy.enabled && policy.policyType === "require_approval"
        && policy.config?.source === "connection_intent" && policy.config.connectionId === connectionId) {
        keys.add(`${policy.config.agentId}:${policy.selectors?.catalogEntryId}`);
      }
    }
    return keys;
  }, [policies, connectionId]);
  const toolsByProfileId = useMemo(() => {
    const byId = new Map(catalog.map((tool, index) => [tool.id, { tool, index }]));
    return new Map(grants.map(profile => {
      const ids = new Set(profile.entries.filter(entry => entry.effect === "include").map(entry => entry.catalogEntryId));
      const tools = [...ids].flatMap(id => {
        const entry = id ? byId.get(id) : undefined;
        return entry ? [entry] : [];
      }).sort((a, b) => a.index - b.index).map(entry => entry.tool);
      return [profile.id, tools];
    }));
  }, [grants, catalog]);
  if (grants.length === 0) return null;

  async function remove(profileId: string) {
    setPending(profileId);
    setError(null);
    try {
      await onRemove(profileId);
    } catch (cause) {
      setError(describeError(cause).body);
    } finally {
      setPending(null);
    }
  }

  return <section className="flex flex-col gap-3">
    <div className="flex flex-col gap-1 px-4">
      <h2 className="text-sm text-muted-foreground">{i18nT("s.ef797b6245")}</h2>
      <p className="text-xs text-muted-foreground">{i18nT("s.60cd2a1c82")}</p>
    </div>
    {grants.map(profile => {
      const agentId = profile.metadata!.agentId as string;
      const agent = agentsById.get(agentId);
      const tools = toolsByProfileId.get(profile.id) ?? [];
      return <div key={profile.id} className="space-y-3 rounded-2xl bg-muted/50 p-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AgentAvatar agent={agent ?? { id: agentId, name: "Agent" }} size={32} />
            <span className="text-sm font-medium">{agent?.name ?? i18nT("s.5ce2e6f402")}</span>
          </div>
          {canManage && <Button variant="outline" size="sm" disabled={pending !== null} onClick={() => void remove(profile.id)}>
            {pending === profile.id ? i18nT("s.579d7e74c9") : i18nT("s.af3be1b030")}
          </Button>}
        </div>
        <ul className="space-y-2">
          {tools.map(tool => {
            const askFirst = approvalKeys.has(`${agentId}:${tool.id}`);
            return <li key={tool.id} className="flex items-center justify-between gap-4 text-sm">
              <span className="min-w-0 break-all">{actionLabel(tool)}</span>
              <span className="shrink-0 text-muted-foreground">{askFirst ? i18nT("s.1aeb84dfd6") : i18nT("s.77c7b4909d")}</span>
            </li>;
          })}
        </ul>
      </div>;
    })}
    {error && <p role="alert" className="px-4 text-sm text-destructive">{error}</p>}
  </section>;
}
