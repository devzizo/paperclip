import { auditSectionHref, type AuditSection } from "./audit/audit-navigation";
import { t as i18nT } from "@/i18n";

export type AgentAuditView = Extract<AuditSection, "activity" | "runs" | "costs" | "budgets">;

export type AgentDetailView =
  | "overview"
  | "instructions"
  | "skills"
  | "runtime"
  | "secrets"
  | "tools"
  | "channels"
  | "permissions"
  | "api-keys"
  | "revisions"
  | "advanced"
  | AgentAuditView
  | "run-detail";

export type AgentLocalDetailView = Exclude<AgentDetailView, "run-detail">;

export const AGENT_DETAIL_NAVIGATION: ReadonlyArray<{
  label: string;
  items: ReadonlyArray<{ value: AgentLocalDetailView; label: string }>;
}> = [
  {
    get label() { return i18nT("s.5ce2e6f402"); },
    items: [
      { value: "overview", get label() { return i18nT("s.0efc2e6be4"); } },
      { value: "instructions", get label() { return i18nT("s.7e5a975b6a"); } },
      { value: "runtime", get label() { return i18nT("s.90bf15c617"); } },
      { value: "secrets", get label() { return i18nT("s.0642a8795f"); } },
      { value: "permissions", get label() { return i18nT("s.9460161210"); } },
      { value: "advanced", get label() { return i18nT("s.4d06472695"); } },
    ],
  },
  {
    get label() { return i18nT("s.fa1703dd78"); },
    items: [
      { value: "activity", get label() { return i18nT("s.81c0d915fa"); } },
      { value: "runs", get label() { return i18nT("s.fcde5c325d"); } },
      { value: "costs", get label() { return i18nT("s.799b3e5c23"); } },
      { value: "budgets", get label() { return i18nT("s.c13c824248"); } },
    ],
  },
] as const;

const HIDDEN_VIEW_LABELS: Partial<Record<AgentLocalDetailView, string>> = {
  get skills() { return i18nT("s.e09212c7d3"); },
  get tools() { return i18nT("s.4fa8cc860c"); },
  get channels() { return i18nT("s.18e03e2a37"); },
  get "api-keys"() { return i18nT("s.e18ffc8d67"); },
  get revisions() { return i18nT("s.c783eeb350"); },
};

export const AGENT_AUDIT_VIEWS: ReadonlySet<AgentLocalDetailView> = new Set(["activity", "runs", "costs", "budgets"]);

export function isAgentAuditView(view: AgentDetailView): view is AgentAuditView {
  return AGENT_AUDIT_VIEWS.has(view as AgentLocalDetailView);
}

export function agentDetailViewLabel(view: AgentLocalDetailView): string {
  const item = AGENT_DETAIL_NAVIGATION.flatMap((section) => section.items).find((entry) => entry.value === view);
  return item?.label ?? HIDDEN_VIEW_LABELS[view] ?? i18nT("s.0efc2e6be4");
}

export function parseAgentDetailView(value: string | null): AgentLocalDetailView {
  if (value === "identity" || value === "instructions" || value === "prompts") return "instructions";
  if (value === "skills") return "skills";
  if (value === "runtime" || value === "configure" || value === "configuration") return "runtime";
  if (value === "secrets") return "secrets";
  if (value === "tools") return "tools";
  if (value === "channels") return "channels";
  if (value === "permissions" || value === "trust") return "permissions";
  if (value === "api-keys" || value === "keys") return "api-keys";
  if (value === "revisions" || value === "history") return "revisions";
  if (value === "advanced") return "advanced";
  const audit = agentLegacyAuditSection(value);
  if (audit) return audit;
  return "overview";
}

export function agentDetailSegment(view: AgentLocalDetailView): string {
  return view === "instructions" ? "identity" : view;
}

export function agentDetailHref(agentRef: string, view: AgentLocalDetailView = "overview") {
  return `/agents/${agentRef}/${agentDetailSegment(view)}`;
}

export function agentLegacyAuditSection(value: string | null): AgentAuditView | null {
  if (value === "runs") return "runs";
  if (value === "audit" || value === "activity") return "activity";
  if (value === "cost" || value === "costs") return "costs";
  if (value === "budget" || value === "budgets") return "budgets";
  return null;
}

export function agentScopedAuditHref(agentId: string, section: AuditSection) {
  return auditSectionHref(section, {
    mode: section === "activity" ? "agents" : undefined,
    agentId,
  });
}
