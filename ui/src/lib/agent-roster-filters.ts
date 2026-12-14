import type { Agent, AiConnectionList } from "@paperclipai/shared";
import { getAdapterLabel } from "@/adapters/adapter-display-registry";
import { pendingAgentSetupDisplayAdapter } from "./agent-setup-choice";
import { agentConnection, agentDefaultModel, bulkAgentHarness } from "./bulk-agent-settings";
import { t as i18nT } from "@/i18n";

export const agentRosterFilterFields = ["model", "status", "harness", "connection"] as const;
export type AgentRosterFilterField = (typeof agentRosterFilterFields)[number];
export type AgentRosterFilters = Record<AgentRosterFilterField, string>;
export type AgentRosterOption = { value: string; label: string };
export const emptyAgentRosterFilters: AgentRosterFilters = { model: "", status: "", harness: "", connection: "" };

/** Use the same metadata for filter choices and roster cells. Index account names once. */
export function buildAgentRosterIndex(agents: readonly Agent[], accounts?: AiConnectionList) {
  const connectionNames = new Map(accounts?.connections.map(c => [JSON.stringify([c.id, c.grantId]), c.name]));
  const poolNames = new Map(accounts?.pools?.map(pool => [pool.id, pool.name]));
  const byAgentId = new Map<string, Record<AgentRosterFilterField, AgentRosterOption>>();
  const choices = Object.fromEntries(agentRosterFilterFields.map(field => [field, new Map<string, AgentRosterOption>()])) as Record<AgentRosterFilterField, Map<string, AgentRosterOption>>;

  for (const agent of agents) {
    if (["terminated", "pending_approval"].includes(agent.status)) continue;
    const pending = pendingAgentSetupDisplayAdapter(agent);
    const harness = pending ?? bulkAgentHarness(agent);
    const model = agentDefaultModel(agent);
    const binding = agentConnection(agent);
    let connection: AgentRosterOption;
    if (pending) connection = { value: "unconfigured", get label() { return i18nT("s.811931bba8"); } };
    else if (["http", "process"].includes(agent.adapterType)) connection = { value: "external", get label() { return i18nT("s.c44f15def5"); } };
    else if (!binding) connection = { value: "local", get label() { return i18nT("s.a06f840380"); } };
    else if (binding.mode === "responsible_user") connection = { value: "responsible_user", get label() { return i18nT("s.3e042d3d4b"); } };
    else if (binding.mode === "router") connection = { value: `pool:${binding.connectionId}`, label: poolNames.get(binding.connectionId) ?? "Connection pool" };
    else connection = { value: `connection:${binding.connectionId}`, label: connectionNames.get(JSON.stringify([binding.connectionId, binding.grantId])) ?? "Assigned connection" };
    const values: Record<AgentRosterFilterField, AgentRosterOption> = {
      harness: { value: harness, label: getAdapterLabel(harness) },
      model: pending ? { value: "unconfigured", get label() { return i18nT("s.a1db9d598b"); } }
        : model ? { value: `model:${model}`, label: model } : { value: "default", get label() { return i18nT("s.6dd2a2f1b1"); } },
      status: { value: agent.status, label: agent.status.charAt(0).toUpperCase() + agent.status.slice(1) },
      connection,
    };
    byAgentId.set(agent.id, values);
    for (const field of agentRosterFilterFields) {
      values[field] = choices[field].get(values[field].value) ?? values[field];
      choices[field].set(values[field].value, values[field]);
    }
  }
  const options = Object.fromEntries(agentRosterFilterFields.map(field => [field,
    [...choices[field].values()].sort((a, b) => a.label.localeCompare(b.label) || a.value.localeCompare(b.value)),
  ])) as Record<AgentRosterFilterField, AgentRosterOption[]>;
  // Names can be equal or unavailable. Keep distinct saved connections selectable
  // without exposing their internal IDs. Roster cells use the same suffixes.
  const labelCounts = new Map<string, number>();
  for (const option of options.connection) labelCounts.set(option.label, (labelCounts.get(option.label) ?? 0) + 1);
  const occurrences = new Map<string, number>();
  for (const option of options.connection) {
    const label = option.label;
    if (labelCounts.get(label)! < 2) continue;
    const occurrence = (occurrences.get(label) ?? 0) + 1;
    occurrences.set(label, occurrence);
    option.label = `${label} (${occurrence})`;
  }
  return { byAgentId, options };
}

export function matchesAgentRosterFilters(
  values: Record<AgentRosterFilterField, AgentRosterOption> | undefined,
  filters: AgentRosterFilters,
) {
  return agentRosterFilterFields.every(field => !filters[field] || values?.[field].value === filters[field]);
}
