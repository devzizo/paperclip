import { codexLocalReasoningEffortsForModel, DEFAULT_CODEX_LOCAL_MODEL } from "@paperclipai/adapter-codex-local";
import { claudeLocalReasoningEffortsForModel, DEFAULT_CLAUDE_LOCAL_MODEL } from "@paperclipai/adapter-claude-local";
import { grokLocalReasoningEffortsForModel } from "@paperclipai/adapter-grok-local";
import { agentHarnessType } from "@paperclipai/shared";

/**
 * Where each agent tool keeps its thinking effort, and which values its model
 * accepts. Mirrors the agent configuration form. `supported: null` means the
 * tool validates the value itself.
 */
export function agentEffortSettings(adapterType: string, config: Record<string, unknown>): { field: string | null; supported: readonly string[] | null } {
  const harness = agentHarnessType(adapterType, config);
  const model = typeof config.model === "string" && config.model ? config.model : null;
  if (harness === "codex_local") {
    return { field: "modelReasoningEffort", supported: codexLocalReasoningEffortsForModel(model ?? DEFAULT_CODEX_LOCAL_MODEL) };
  }
  if (harness === "claude_local") {
    return {
      field: adapterType === "paperclip_runner" ? "modelReasoningEffort" : "effort",
      supported: claudeLocalReasoningEffortsForModel(model ?? DEFAULT_CLAUDE_LOCAL_MODEL),
    };
  }
  if (harness === "grok_local") return { field: "reasoningEffort", supported: grokLocalReasoningEffortsForModel(model ?? "") };
  if (adapterType === "opencode_local") return { field: "variant", supported: null };
  if (adapterType === "pi_local") return { field: "thinking", supported: ["off", "minimal", "low", "medium", "high", "xhigh"] };
  if (adapterType === "kimi_local") return { field: "effort", supported: null };
  return { field: null, supported: [] };
}

export function readAgentEffort(adapterType: string, config: Record<string, unknown>) {
  const { field, supported } = agentEffortSettings(adapterType, config);
  const value = field ? config[field] ?? config.reasoningEffort ?? config.effort : undefined;
  return { current: typeof value === "string" && value ? value : null, supported };
}
