import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, ChevronDown, Plus, RotateCcw, Search, X, Zap } from "lucide-react";
import { aiRuntimeConnectionBindingSchema, agentHarnessType, type Agent, type IssueAssigneeAdapterOverrides } from "@paperclipai/shared";
import { agentsApi, type AdapterModel } from "@/api/agents";
import { useCloudInstance } from "@/hooks/useCloudInstance";
import { useCloudHarnessPolicy } from "@/hooks/useCloudHarnessPolicy";
import { queryKeys } from "@/lib/queryKeys";
import { ACCOUNT_BOUND_MODEL_DISCOVERY_QUERY_OPTIONS, nativeTaskModelCatalogOptions } from "@/lib/native-model-catalog";
import { cn } from "@/lib/utils";
import { useMobileEntityPickerViewportStyle } from "@/hooks/useMobileEntityPickerViewportStyle";
import { confirmTaskEffortModel, getLastComposerEffort, readRecentTaskRunSettings, rememberComposerEffort, rememberTaskRunSettings } from "@/lib/recent-composer-effort";
import { getCompanyRecentAssigneeSelectionIds, trackRecentAssigneeSelection } from "@/lib/recent-assignees";
import { orderItemsBySelectedAndRecent } from "@/lib/recent-selections";
import type { InlineEntityOption } from "@/components/InlineEntitySelector";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  composerCatalogProvider, composerDefaultModel, composerEfforts, composerFastAvailable, DEFAULT_COMPOSER_RUN_SETTINGS,
  EFFORT_LABELS, readComposerRunSettings, supportsComposerModel,
  type ComposerRunSettings,
} from "./composer-run-settings";
import "./composer-run-settings.css";
import { t as i18nT } from "@/i18n";

interface Props {
  companyId: string;
  assigneeValue: string;
  currentAssigneeValue: string;
  options: InlineEntityOption[];
  agents: ReadonlyMap<string, Agent>;
  overrides?: IssueAssigneeAdapterOverrides | null;
  settings: ComposerRunSettings | null;
  rememberTaskSettings?: boolean;
  onSettingsChange: (settings: ComposerRunSettings | null) => void;
  onAssigneeChange: (value: string) => void;
  /** Conversations keep their agent identity; only model/effort is editable here. */
  allowAssigneeChange?: boolean;
  disabled?: boolean;
  mobile?: boolean;
  triggerRef?: Ref<HTMLButtonElement>;
  /** Storybook can supply a fixed catalog; the app loads it for the selected harness. */
  modelOptionsOverride?: readonly (AdapterModel & { detail?: string })[];
  renderAssigneeIdentity?: (value: string, label: string, placement: "trigger" | "option") => ReactNode;
  /** Initial presentation state for embedded examples; ordinary composers start closed. */
  initialOpen?: boolean;
  initialView?: "settings" | "agents" | "models";
  initialModelSearch?: string;
  initialAssigneeSearch?: string;
}

const HARNESS_LABELS: Record<string, string> = {
  claude_local: "Claude Code", codex_local: "Codex", opencode_local: "OpenCode",
  pi_local: "Pi", kimi_local: "Kimi Code", gemini_local: "Gemini CLI",
  cursor: "Cursor", cursor_cloud: "Cursor Cloud", grok_local: "Grok CLI",
  hermes_local: "Hermes CLI", paperclip_runner: "Paperclip Runner",
  process: "Process", http: "HTTP", openclaw_gateway: "OpenClaw Gateway",
  hermes_gateway: "Hermes Gateway",
};

const NO_ASSIGNEE_OPTION: InlineEntityOption = { id: "", get label() { return i18nT("s.2ad6e45b1d"); }, searchText: "Unassigned" };
const RECENT_ASSIGNEE_LIMIT = 5;

function harnessLabel(agent: Agent | undefined): string {
  if (!agent) return "Choose an agent";
  const harness = HARNESS_LABELS[agentHarnessType(agent.adapterType, agent.adapterConfig)] ?? agent.adapterType;
  const provider = composerCatalogProvider(agent);
  const binding = aiRuntimeConnectionBindingSchema.safeParse(agent?.runtimeConfig?.aiConnection).data;
  const poolId = binding?.mode === "router" ? binding.connectionId : undefined;
  return provider === "openrouter" ? `${harness} · OpenRouter` : harness;
}

function unavailableModelReason(agent: Agent | undefined): string {
  if (!agent) return "Choose an agent to select its model and effort.";
  if (agent.adapterType === "paperclip_runner" && agent.adapterConfig.provider === "muse") return "Muse chooses its model and effort. Paperclip has no per-task override.";
  if (agent?.adapterType === "process") return "This agent runs a command. Its harness does not expose a model or effort setting.";
  if (agent?.adapterType === "http") return "This agent calls an HTTP endpoint. The destination service chooses its model.";
  return "This gateway chooses its model remotely; Paperclip has no per-task model setting for it.";
}

function AnimatedBody({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setHeight(element.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <div className="composer-run-settings-height" style={{ height: height ?? "auto" }}><div ref={ref}>{children}</div></div>;
}

export function ComposerRunSettingsPicker({
  companyId, assigneeValue, currentAssigneeValue, options, agents, overrides,
  settings, rememberTaskSettings = false, onSettingsChange, onAssigneeChange, allowAssigneeChange = true, disabled = false, mobile: mobileProp, triggerRef, modelOptionsOverride, renderAssigneeIdentity,
  initialOpen = false, initialView = "settings", initialModelSearch = "", initialAssigneeSearch = "",
}: Props) {
  const [open, setOpen] = useState(initialOpen);
  const [requestedView, setView] = useState<"settings" | "agents" | "models">(initialView);
  const [modelSearch, setModelSearch] = useState(initialModelSearch);
  const [assigneeSearch, setAssigneeSearch] = useState(initialAssigneeSearch);
  const [highlightedAssignee, setHighlightedAssignee] = useState(0);
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(max-width: 639px)").matches);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(max-width: 639px)");
    const update = () => setNarrow(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const mobile = mobileProp ?? narrow;
  const mobileViewportStyle = useMobileEntityPickerViewportStyle();
  const agentId = assigneeValue.startsWith("agent:") ? assigneeValue.slice(6) : "";
  const agent = agents.get(agentId);
  const cloud = Boolean(useCloudInstance());
  const harnessPolicy = useCloudHarnessPolicy();
  const modelSupported = supportsComposerModel(agent) && (!cloud || Boolean(agent && harnessPolicy.isCloudHarnessAllowed(agent.adapterType, agent.adapterConfig)));
  const view = (requestedView === "models" && !modelSupported) || (requestedView === "agents" && !allowAssigneeChange)
    ? "settings"
    : requestedView;
  const provider = composerCatalogProvider(agent);
  const isMuseRunner = agent?.adapterType === "paperclip_runner" && provider === "muse";
  useEffect(() => {
    if (isMuseRunner && settings !== null) onSettingsChange(null);
  }, [isMuseRunner, settings, onSettingsChange]);
  const binding = aiRuntimeConnectionBindingSchema.safeParse(agent?.runtimeConfig?.aiConnection).data;
  const poolId = binding?.mode === "router" ? binding.connectionId : undefined;
  const nativeCatalog = nativeTaskModelCatalogOptions(agent);
  const acpxAgent = agent?.adapterType === "paperclip_runner" && provider === "acpx" && typeof agent.adapterConfig.acpxAgent === "string" ? agent.adapterConfig.acpxAgent : undefined;
  const preferenceScope = rememberTaskSettings && agent && modelSupported
    ? JSON.stringify([companyId, agentId, agent.adapterType, provider, acpxAgent, poolId])
    : null;
  const hasTaskOverrides = Boolean(rememberTaskSettings && overrides);
  const remembered = useMemo(
    () => preferenceScope && !hasTaskOverrides ? readRecentTaskRunSettings(preferenceScope) : undefined,
    [preferenceScope, hasTaskOverrides, settings],
  );
  const nativeCatalogScope = JSON.stringify(nativeCatalog ?? null);
  const requestNativeModels = Boolean(nativeCatalog && open && view !== "agents" && !modelOptionsOverride);
  const { data: fetchedModels = [], isPending: modelsPending, refetch: refreshModels } = useQuery({
    queryKey: agent && modelSupported
      ? [...queryKeys.agents.adapterModels(companyId, agent.adapterType, agent.defaultEnvironmentId ?? null, provider), poolId ?? null, nativeCatalog ?? null, acpxAgent ?? null]
      : ["agents", "composer-models", "none"],
    queryFn: () => agentsApi.adapterModels(companyId, agent!.adapterType, {
      environmentId: agent!.defaultEnvironmentId ?? null, provider, poolId, acpxAgent, ...nativeCatalog,
    }),
    ...(nativeCatalog ? ACCOUNT_BOUND_MODEL_DISCOVERY_QUERY_OPTIONS : {}),
    enabled: Boolean(agent && modelSupported && !modelOptionsOverride && (!nativeCatalog || requestNativeModels)),
  });
  useEffect(() => {
    if (requestNativeModels) void refreshModels();
  }, [requestNativeModels, nativeCatalogScope, companyId, agent?.defaultEnvironmentId, refreshModels]);
  // The server resolves instance-declared models first and otherwise returns the
  // adapter's curated catalog. Do not replace a declared Codex list locally.
  const models: readonly (AdapterModel & { detail?: string })[] = modelOptionsOverride
    ?? fetchedModels;
  const catalogPending = modelsPending && !modelOptionsOverride;
  const base = assigneeValue === currentAssigneeValue
    ? readComposerRunSettings(overrides, agent?.adapterType)
    : DEFAULT_COMPOSER_RUN_SETTINGS;
  const rememberedModel = remembered?.model ?? null;
  const selected = settings ?? { ...base, model: rememberedModel ?? base.model };
  const configuredModel = composerDefaultModel(agent);
  const model = selected.model ?? configuredModel;
  const modelName = models.find((item) => item.id === model)?.label ?? model ?? "";
  const catalogIds = models.map((item) => item.id);
  const effortValidatedForModel = remembered?.effort && remembered.effortModel === model;
  const knownEffortModels = effortValidatedForModel
    ? [...catalogIds, model]
    : catalogIds;
  const choices = composerEfforts(agent, model, knownEffortModels);
  const effort = selected.effort && choices.includes(selected.effort) ? selected.effort : null;
  const effortIndex = effort ? choices.indexOf(effort) + 1 : 0;
  const effortLabel = effort ? EFFORT_LABELS[effort] ?? effort : "Default";
  const fastAvailable = composerFastAvailable(agent, model);
  const preferredEffort = hasTaskOverrides ? undefined : remembered ? remembered.effort : getLastComposerEffort(companyId);
  const restoredEffort = preferredEffort && choices.includes(preferredEffort) ? preferredEffort : null;
  // A delayed result may fill in effort for the draft settings we supplied.
  // Replacing those settings with a user edit or recovered draft cancels it.
  const pendingEffort = useRef<{ scope: string; settings: ComposerRunSettings } | null>(null);
  useEffect(() => {
    if (!modelSupported || hasTaskOverrides) return;
    if (settings) {
      const pending = pendingEffort.current;
      if (!restoredEffort || pending?.settings !== settings || pending.scope !== preferenceScope) return;
    } else if (base.effort || (!rememberedModel && !restoredEffort)) {
      return;
    }
    if (preferenceScope && remembered && restoredEffort) {
      confirmTaskEffortModel(preferenceScope, remembered, model);
    }
    const next = { model: selected.model, effort: restoredEffort, fast: selected.fast };
    pendingEffort.current = preferenceScope && catalogPending && preferredEffort && !restoredEffort
      ? { scope: preferenceScope, settings: next }
      : null;
    onSettingsChange(next);
  }, [settings, modelSupported, hasTaskOverrides, base.effort, rememberedModel, restoredEffort, catalogPending, preferredEffort, preferenceScope, remembered, model, selected.model, selected.fast, onSettingsChange]);
  const changed = Boolean(selected.model || selected.effort || selected.fast);
  const assigneeOptions = useMemo(() => {
    if (!open || view !== "agents") return [];
    const agentOptions: InlineEntityOption[] = [];
    const peopleOptions: InlineEntityOption[] = [];
    const available = new Set<string>();
    for (const item of options) {
      const { id } = item;
      if (!id) continue;
      available.add(id);
      if (id.startsWith("agent:")) agentOptions.push(item);
      else peopleOptions.push(item);
    }
    const recentIds = [...new Set(getCompanyRecentAssigneeSelectionIds(companyId))]
      .filter((id) => available.has(id));
    return orderItemsBySelectedAndRecent(
      [...agentOptions, ...peopleOptions, NO_ASSIGNEE_OPTION], null, recentIds, RECENT_ASSIGNEE_LIMIT,
    );
  }, [open, view, options, companyId]);
  const assigneeQuery = assigneeSearch.trim().toLowerCase();
  const filteredAssignees = !assigneeQuery ? assigneeOptions : assigneeOptions.filter((item) => {
    const optionAgent = agents.get(item.id.startsWith("agent:") ? item.id.slice(6) : "");
    return `${item.label} ${item.searchText ?? ""} ${optionAgent?.role ?? ""} ${harnessLabel(optionAgent)}`
      .toLowerCase().includes(assigneeQuery);
  });
  const query = modelSearch.trim();
  const filteredModels = models.filter((item) =>
    `${item.label} ${item.id}`.toLowerCase().includes(query.toLowerCase()));
  const exactMatch = models.some((item) => item.id.toLowerCase() === query.toLowerCase());
  const needsProvider = agent && (["opencode_local", "pi_local", "kimi_local"].includes(agent.adapterType)
    || (agent.adapterType === "paperclip_runner" && provider === "opencode"));
  const manualValid = query.length > 0 && !/\s/.test(query)
    && (!needsProvider || /^[^/]+\/.+[^/]$/.test(query))
    && (provider !== "openrouter" || /^openrouter\/[^/]+\/.+[^/]$/.test(query));

  const previousAgentId = useRef(agentId);
  useEffect(() => {
    if (previousAgentId.current === agentId) return;
    previousAgentId.current = agentId;
    setView((current) => current === "agents" ? "agents" : "settings");
    setModelSearch("");
  }, [agentId]);

  const chooseAssignee = (value: string) => {
    if (value) trackRecentAssigneeSelection(value, companyId);
    if (value !== assigneeValue) {
      onAssigneeChange(value);
      onSettingsChange(null);
    }
    setOpen(false);
    setView("settings");
    setAssigneeSearch("");
  };
  const saveSelection = (next: ComposerRunSettings, effortModel: string, effortPreference = next.effort) => {
    if (preferenceScope) rememberTaskRunSettings(preferenceScope, next.model, effortPreference, effortModel);
    onSettingsChange(next);
  };
  const chooseModel = (value: string | null) => {
    const effortModel = value ?? configuredModel;
    const nextChoices = composerEfforts(agent, effortModel, knownEffortModels);
    const preferred = selected.effort ?? preferredEffort;
    const next = { model: value, effort: preferred && nextChoices.includes(preferred) ? preferred : null, fast: false };
    if (preferenceScope && catalogPending && preferred && !nextChoices.length) {
      const validatedEffortModel = choices.includes(preferred) ? model : remembered?.effortModel ?? "";
      pendingEffort.current = { scope: preferenceScope, settings: next };
      saveSelection(next, validatedEffortModel, preferred);
    } else {
      saveSelection(next, effortModel);
    }
    setView("settings");
    setModelSearch("");
  };
  const reset = () => {
    rememberComposerEffort(companyId, null);
    saveSelection(DEFAULT_COMPOSER_RUN_SETTINGS, configuredModel);
  };
  const closeButton = mobile ? <DialogClose asChild><button type="button" aria-label={i18nT("s.5926a053e8")} className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent"><X className="size-4" /></button></DialogClose> : null;
  const Trigger = mobile ? DialogTrigger : PopoverTrigger;
  const modelTrigger = <button ref={allowAssigneeChange ? undefined : triggerRef} type="button" disabled={disabled} aria-label={i18nT("s.9faf66cccc")} aria-haspopup="dialog" aria-expanded={open && view !== "agents"} onClick={() => { setView("settings"); if (allowAssigneeChange) setOpen(true); }}
    className="flex h-8 min-w-0 max-w-full items-center gap-1.5 rounded-full px-2.5 text-muted-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
    <span data-testid="task-chat-composer-model-label" className="min-w-0 truncate text-foreground/70">{open ? i18nT("s.426e995abe") : modelName || i18nT("s.808d7dca8a")}</span>
    {!open && effort ? <span className="hidden shrink-0 sm:inline">{effortLabel}</span> : null}
    <ChevronDown className="size-3 shrink-0" aria-hidden />
  </button>;
  const AssigneeHeader = allowAssigneeChange ? "button" : "div";
  const triggers = <div data-testid="task-chat-composer-selection" className="flex min-w-0 max-w-full items-center rounded-full bg-muted text-xs font-medium">
    {allowAssigneeChange ? <Trigger asChild><button ref={triggerRef} type="button" disabled={disabled} aria-label={i18nT("s.cb436614ee")} data-testid="task-chat-composer-assignee"
      onClick={() => { setView("agents"); setHighlightedAssignee(0); }}
      className="flex h-8 min-w-0 max-w-full items-center gap-1.5 rounded-full px-2.5 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
      {renderAssigneeIdentity?.(assigneeValue, agent?.name ?? "Unassigned", "trigger")}
      <span data-testid="task-chat-composer-assignee-label" className="min-w-0 truncate">{assigneeValue ? options.find((item) => item.id === assigneeValue)?.label ?? i18nT("s.e57016edce") : NO_ASSIGNEE_OPTION.label}</span>
      {!modelSupported ? <ChevronDown className="size-3 shrink-0 text-muted-foreground" aria-hidden /> : null}
    </button></Trigger> : null}
    {modelSupported ? <>
      {allowAssigneeChange ? <><span className="text-muted-foreground" aria-hidden>·</span>{modelTrigger}</> : <Trigger asChild>{modelTrigger}</Trigger>}
    </> : null}
  </div>;

  const body = view === "settings" ? <div className="min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-3" data-testid="composer-run-settings-view">
    <div className="flex items-center gap-2">
      <AssigneeHeader type={allowAssigneeChange ? "button" : undefined} aria-label={allowAssigneeChange ? "Choose assignee" : undefined} onClick={allowAssigneeChange ? () => setView("agents") : undefined}
        className={cn("flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-start", allowAssigneeChange && "hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}>
        {renderAssigneeIdentity?.(assigneeValue, agent?.name ?? "Unassigned", "option") ?? <span className="grid size-6 shrink-0 place-items-center rounded-md bg-secondary text-xs font-semibold text-secondary-foreground">{agent?.name.slice(0, 1) ?? "?"}</span>}
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{agent?.name ?? options.find((item) => item.id === assigneeValue)?.label ?? i18nT("s.e57016edce")}</span><span className="block truncate text-xs text-muted-foreground">{harnessLabel(agent)}</span></span>
        {allowAssigneeChange ? <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden /> : null}
      </AssigneeHeader>
      {!choices.length && modelSupported ? <button type="button" aria-label={i18nT("s.ef0f8b15df")} title={i18nT("s.ef0f8b15df")} disabled={!changed} onClick={reset} className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent disabled:opacity-40"><RotateCcw className="size-4" /></button> : null}
      {closeButton}
    </div>
    {modelSupported ? <>
      <button type="button" aria-label={i18nT("s.3a402bdd0f")} onClick={() => setView("models")} className="mt-3 flex w-full items-center gap-2 rounded-md px-1 py-1 text-start hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="min-w-0 flex-1"><span className="block text-xs text-muted-foreground">{i18nT("s.68c2cc7f0c")}</span><span className="block truncate text-sm font-medium">{modelName || i18nT("s.808d7dca8a")}</span></span><ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>
      {choices.length ? <div className="mt-3">
        <div className="flex items-center gap-2">
          {fastAvailable ? <button type="button" aria-label={i18nT("s.ad388d2df1")} aria-pressed={selected.fast} title={i18nT("s.ad388d2df1")} onClick={() => onSettingsChange({ ...selected, fast: !selected.fast })} className={cn("grid size-8 shrink-0 place-items-center rounded-md hover:bg-accent", selected.fast ? "composer-run-settings-accent bg-accent" : "text-muted-foreground")}><Zap className="size-4" /></button> : <span className="size-8 shrink-0" aria-hidden />}
          <label htmlFor="composer-run-effort" data-testid="selected-effort" className="composer-run-settings-accent min-w-0 flex-1 text-center text-sm font-medium">{effortLabel}</label>
          <button type="button" aria-label={i18nT("s.ef0f8b15df")} title={i18nT("s.ef0f8b15df")} disabled={!changed} onClick={reset} className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent disabled:opacity-40"><RotateCcw className="size-4" /></button>
        </div>
        <input id="composer-run-effort" type="range" min={0} max={choices.length} step={1} value={effortIndex} aria-label={agent?.adapterType === "pi_local" ? "Thinking" : "Effort"} aria-valuetext={effortLabel}
          onChange={(event) => {
            const nextEffort = Number(event.target.value) === 0 ? null : choices[Number(event.target.value) - 1]!;
            rememberComposerEffort(companyId, nextEffort);
            saveSelection({ ...selected, effort: nextEffort }, model);
          }}
          className="composer-run-effort-range mt-3 w-full" style={{ "--fill": `${effortIndex / choices.length * 100}%` } as CSSProperties} />
      </div> : null}
    </> : agent ? <div className="mt-3 rounded-md bg-muted/40 px-3 py-2 text-xs text-muted-foreground" data-testid="model-unavailable">{unavailableModelReason(agent)}</div> : null}
  </div> : view === "agents" ? <div className="composer-run-settings-list-view p-2">
    <div className="flex items-center gap-2 px-1 py-1.5"><span className="min-w-0 flex-1 text-xs font-semibold">{i18nT("s.3f1566555a")}</span>{closeButton}</div>
    <div className="relative mt-2"><Search className="pointer-events-none absolute start-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden /><input autoFocus type="search" aria-label={i18nT("s.8d70b13476")} placeholder={i18nT("s.dc60b6dc3b")} value={assigneeSearch} onChange={(event) => { setAssigneeSearch(event.target.value); setHighlightedAssignee(0); }} onKeyDown={(event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); setHighlightedAssignee((current) => filteredAssignees.length ? (current + (event.key === "ArrowDown" ? 1 : -1) + filteredAssignees.length) % filteredAssignees.length : 0); }
      if (event.key === "Enter" && filteredAssignees.length) { event.preventDefault(); chooseAssignee(filteredAssignees[Math.min(highlightedAssignee, filteredAssignees.length - 1)]!.id); }
    }} className="h-9 w-full rounded-md border border-border bg-background ps-8 pe-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring" /></div>
    <div className="mt-2 min-h-0 max-h-60 overflow-y-auto overscroll-contain touch-pan-y" role="listbox" aria-label={i18nT("s.31adab30d3")}>{filteredAssignees.map((item, index) => {
      const optionAgent = agents.get(item.id.startsWith("agent:") ? item.id.slice(6) : "");
      return <button key={item.id} type="button" role="option" aria-selected={item.id === assigneeValue} onMouseEnter={() => setHighlightedAssignee(index)} onClick={() => chooseAssignee(item.id)} className={cn("flex w-full items-center gap-2 rounded-md px-2 py-2 text-start focus-visible:outline-none", highlightedAssignee === index ? "bg-accent" : "hover:bg-accent")}>{renderAssigneeIdentity?.(item.id, item.label, "option")}<span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{item.label}</span>{optionAgent ? <span className="block truncate text-xs text-muted-foreground">{optionAgent.role}</span> : null}</span>{optionAgent ? <span className="truncate text-xs text-muted-foreground">{harnessLabel(optionAgent)}</span> : null}{item.id === assigneeValue ? <Check className="composer-run-settings-accent size-4" /> : null}</button>;
    })}{!filteredAssignees.length ? <p className="px-2 py-2 text-xs text-muted-foreground">{i18nT("s.0be6a25758")}</p> : null}</div>
  </div> : <div className="composer-run-settings-list-view p-2">
    <div className="flex items-center gap-2 px-1 py-1.5"><button type="button" aria-label={i18nT("s.4e3e73c9c0")} onClick={() => setView("settings")} className="grid size-7 place-items-center rounded-md hover:bg-accent"><ArrowLeft className="size-4" /></button><span className="min-w-0 flex-1"><span className="block text-xs font-semibold">{i18nT("s.8609363e98")}</span><span className="block truncate text-xs text-muted-foreground">{harnessLabel(agent)}</span></span>{closeButton}</div>
    <div className="relative mt-2"><Search className="pointer-events-none absolute start-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden /><input autoFocus type="search" aria-label={i18nT("s.449072e8ef")} placeholder={i18nT("s.449072e8ef")} value={modelSearch} onChange={(event) => setModelSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && manualValid && !exactMatch) chooseModel(query); }} className="h-9 w-full rounded-md border border-border bg-background ps-8 pe-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring" /></div>
    <div className="mt-2 min-h-0 max-h-60 overflow-y-auto overscroll-contain touch-pan-y" role="listbox" aria-label={i18nT("s.f3798f81c7")}>
      {!query ? <button type="button" role="option" aria-selected={selected.model === null} onClick={() => chooseModel(null)} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-start hover:bg-accent"><span className="min-w-0 flex-1"><span className="block text-sm font-medium">{i18nT("s.a2b86d293a")}</span><span className="block truncate text-xs text-muted-foreground">{models.find((item) => item.id === configuredModel)?.label || configuredModel || i18nT("s.808d7dca8a")}</span></span>{selected.model === null ? <Check className="composer-run-settings-accent size-4" /> : null}</button> : null}
      {filteredModels.map((item) => <button type="button" role="option" aria-selected={selected.model === item.id} key={item.id} onClick={() => chooseModel(item.id)} className="flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-start text-sm transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"><span className="min-w-0 flex-1"><span className="block truncate font-medium">{item.label}</span><span className="block truncate font-mono text-xs text-muted-foreground">{item.id}</span></span>{item.detail || item.id === configuredModel ? <span className="shrink-0 text-xs text-muted-foreground">{item.detail ?? i18nT("s.0f5b544c7e")}</span> : null}{selected.model === item.id ? <Check className="composer-run-settings-accent size-4 shrink-0" /> : null}</button>)}
      {catalogPending ? <p className="px-2.5 py-2 text-xs text-muted-foreground">{i18nT("s.d23f24f375")}</p> : null}
      {!catalogPending && !filteredModels.length && query ? <p className="px-2.5 py-2 text-xs text-muted-foreground">{i18nT("s.07ad01f981")}</p> : null}
    </div>
    {query && !exactMatch ? <div className="mt-2 border-t border-border pt-2"><button type="button" disabled={!manualValid} onClick={() => chooseModel(query)} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-start text-sm hover:bg-accent disabled:opacity-40"><Plus className="size-4 shrink-0" aria-hidden /><span className="min-w-0 flex-1 truncate">{i18nT("s.0c6c24023b")}{" "}<span className="font-mono font-semibold">{query}</span></span></button>{!manualValid ? <p className="px-2.5 text-xs text-destructive">{provider === "openrouter" ? i18nT("s.1d45d0fcbd") : i18nT("s.62d8e46566")}</p> : null}</div> : null}
    <p className="px-2.5 pb-1 pt-2 text-xs text-muted-foreground">{provider === "openrouter" ? i18nT("s.532a38060a") : i18nT("s.ef30477f43")}</p>
  </div>;

  const onOpenChange = (next: boolean) => { setOpen(next); if (!next) { setView("settings"); setModelSearch(""); setAssigneeSearch(""); } };
  // The desktop portal needs its own scroll lock inside the new-task dialog.
  return mobile ? <Dialog open={open} onOpenChange={onOpenChange}>{triggers}<DialogContent aria-describedby={undefined} showCloseButton={false} style={mobileViewportStyle} className="composer-mobile-dialog gap-0 overflow-hidden p-0" data-testid="composer-mobile-dialog"><DialogTitle className="sr-only">{view === "agents" ? i18nT("s.cb436614ee") : modelSupported ? i18nT("s.9faf66cccc") : i18nT("s.55dec075ea")}</DialogTitle><AnimatedBody>{body}</AnimatedBody></DialogContent></Dialog>
    : <Popover modal open={open} onOpenChange={onOpenChange}><PopoverAnchor asChild>{triggers}</PopoverAnchor><PopoverContent side="top" align="end" sideOffset={8} className="w-80 max-w-full p-0 shadow-sm" data-testid="composer-model-popover"><AnimatedBody>{body}</AnimatedBody></PopoverContent></Popover>;
}
