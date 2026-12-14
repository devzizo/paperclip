import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { CompanySecret, EnvBinding, RoutineEnvConfig, RoutineTrigger, RoutineVariable } from "@paperclipai/shared";
import { GitBranch, Plus, Webhook, X } from "lucide-react";
import { AgentAvatar } from "@/components/AgentAvatar";
import { InlineEntitySelector } from "@/components/InlineEntitySelector";
import { MarkdownEditor, type MarkdownEditorRef, type MentionOption } from "@/components/MarkdownEditor";
import { RoutineVariablesEditor } from "@/components/RoutineVariablesEditor";
import { ScheduleEditor } from "@/components/ScheduleEditor";
import { EnvironmentVariablesEditor, type EnvironmentVariablesEditorHandle } from "@/components/environment-variables-editor";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { deriveInitials } from "@/components/Identity";
import { cn } from "@/lib/utils";
import type { RoutinePageAgent, RoutinePageProject, RoutinePerson } from "./RoutinePage";
import { WEBHOOK_HEALTH_LABELS, webhookHealth, webhookTitle } from "./routine-summary";
import { t as i18nT } from "@/i18n";

export type RoutineFormDraft = {
  title: string;
  description: string;
  projectId: string;
  assigneeAgentId: string;
  responsibleUserId: string;
  /** The responsibility this routine is filed under itself; empty for none. */
  responsibilityId: string;
  variables: RoutineVariable[];
  env: RoutineEnvConfig | null;
  schedule: { cronExpression: string; timezone: string } | null;
};

export const EMPTY_ROUTINE_FORM_DRAFT: RoutineFormDraft = {
  title: "",
  description: "",
  projectId: "",
  assigneeAgentId: "",
  responsibleUserId: "",
  responsibilityId: "",
  variables: [],
  env: null,
  schedule: null,
};

export type RoutineResponsibilityOption = {
  id: string;
  title: string;
  areaTitle?: string | null;
  /** Projects filed under it. A routine in one of them is already under this responsibility. */
  projectIds?: readonly string[];
};

export type RoutineEditDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode?: "edit" | "create";
  initial: RoutineFormDraft;
  agents: readonly RoutinePageAgent[];
  projects: readonly RoutinePageProject[];
  people: readonly RoutinePerson[];
  secrets: readonly CompanySecret[];
  /** Leave undefined while areas of responsibility are switched off; the field is then hidden. */
  responsibilities?: readonly RoutineResponsibilityOption[];
  mentions?: MentionOption[];
  /** False when this person may not reassign responsibility. */
  canChangeResponsibleUser?: boolean;
  saving?: boolean;
  /** Someone else saved this routine while the form was open. */
  saveConflict?: boolean;
  error?: string | null;
  onSave: (draft: RoutineFormDraft) => void;
  onReloadLatest?: () => void;
  onCreateSecret: (name: string, value: string) => Promise<CompanySecret>;
  /** Saved webhooks. They are created and changed right away, apart from the form's Save. */
  webhooks?: readonly RoutineTrigger[];
  /** Opens the webhook dialog; `null` starts a new webhook. Omit while creating a routine. */
  onOpenWebhook?: (trigger: RoutineTrigger | null) => void;
  onRemoveWebhook?: (trigger: RoutineTrigger) => void;
  /** Webhooks removed while this form is open, offered back with Undo. */
  removedWebhooks?: readonly RoutineTrigger[];
  onRestoreWebhook?: (trigger: RoutineTrigger) => void;
  /** The webhook dialog, rendered inside this one so both stay open together. */
  children?: ReactNode;
};

const SCHEDULE_TIMEZONES = ["America/Los_Angeles", "America/Chicago", "America/New_York", "Europe/London", "UTC"];

function localTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}

export function RoutineEditDialog({
  open,
  onOpenChange,
  mode = "edit",
  initial,
  agents,
  projects,
  people,
  secrets,
  responsibilities,
  mentions,
  canChangeResponsibleUser = true,
  saving = false,
  saveConflict = false,
  error = null,
  onSave,
  onReloadLatest,
  onCreateSecret,
  webhooks = [],
  onOpenWebhook,
  onRemoveWebhook,
  removedWebhooks = [],
  onRestoreWebhook,
  children,
}: RoutineEditDialogProps) {
  const [draft, setDraft] = useState(initial);
  const [secretsOpen, setSecretsOpen] = useState(() => Object.keys(initial.env ?? {}).length > 0);
  const [scheduleValid, setScheduleValid] = useState(true);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const editorRef = useRef<MarkdownEditorRef>(null);
  const secretsRef = useRef<EnvironmentVariablesEditorHandle>(null);
  /** Secrets rows being typed that the secrets editor has not promoted into the draft yet. */
  const [secretsDirty, setSecretsDirty] = useState(false);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    setDraft(initial);
    setSecretsOpen(Object.keys(initial.env ?? {}).length > 0);
    setConfirmingDiscard(false);
    setSecretsDirty(false);
  }, [initial, open]);

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(initial), [draft, initial]) || secretsDirty;
  const patch = (change: Partial<RoutineFormDraft>) => setDraft((current) => ({ ...current, ...change }));
  const agentById = useMemo(() => new Map(agents.map((agent) => [agent.id, agent])), [agents]);
  const projectById = useMemo(() => new Map(projects.map((project) => [project.id, project])), [projects]);
  const personById = useMemo(() => new Map(people.map((person) => [person.id, person])), [people]);
  const responsibilityById = useMemo(
    () => new Map((responsibilities ?? []).map((responsibility) => [responsibility.id, responsibility])),
    [responsibilities],
  );
  const throughProject = draft.projectId
    ? (responsibilities ?? []).find(
        (responsibility) => responsibility.id !== draft.responsibilityId && responsibility.projectIds?.includes(draft.projectId),
      ) ?? null
    : null;
  const canSave = draft.title.trim().length > 0 && scheduleValid && !saving && !saveConflict && (mode === "create" || dirty);

  /** Saves the draft, including secrets rows still being typed. */
  const submit = () => {
    if (!canSave) return;
    const flushed = secretsRef.current?.flushPendingDraft();
    if (flushed?.status === "blocked") return;
    onSave(
      flushed?.status === "flushed"
        ? { ...draft, env: Object.keys(flushed.value).length > 0 ? flushed.value : null }
        : draft,
    );
  };

  /** Escape, the close button and Cancel all come here. Nothing closes while a save is running, so a failed save keeps the draft and its error. */
  const requestClose = () => {
    if (saving) return;
    if (dirty) setConfirmingDiscard(true);
    else onOpenChange(false);
  };

  const personOption = (id: string) => {
    const person = personById.get(id);
    if (!person) return null;
    return (
      <>
        <Avatar size="xs" aria-hidden="true">
          {person.avatarUrl ? <AvatarImage src={person.avatarUrl} alt="" /> : null}
          <AvatarFallback>{deriveInitials(person.name)}</AvatarFallback>
        </Avatar>
        <span className="truncate">{person.name}</span>
      </>
    );
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : requestClose())}>
      <DialogContent className="flex max-h-(--sz-calc-18) flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="px-6 pb-4 pt-6">
          <DialogTitle>{mode === "create" ? i18nT("s.32809dc6de") : i18nT("s.6e36897bd2")}</DialogTitle>
          <DialogDescription className="sr-only">
            {mode === "create" ? i18nT("s.0439380260") : i18nT("s.b82ef48dbe")}
          </DialogDescription>
        </DialogHeader>

        <form
          id={`${titleId}-form`}
          className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 pb-6 [&>*]:shrink-0"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor={titleId}>{i18nT("s.768e0c1c69")}</Label>
            <Input
              id={titleId}
              value={draft.title}
              autoFocus={mode === "create"}
              placeholder={i18nT("s.f6d7db7d52")}
              onChange={(event) => patch({ title: event.target.value })}
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label>{i18nT("s.ed58f29743")}</Label>
            {/* The frame owns the border and the drag handle; the editor scrolls inside it. */}
            <div
              className="h-48 min-h-32 resize-y overflow-y-auto rounded-md border border-border px-3 py-2 focus-within:border-ring"
              onClick={(event) => {
                if (event.target === event.currentTarget) editorRef.current?.focus();
              }}
            >
            <MarkdownEditor
              ref={editorRef}
              bordered={false}
              ariaLabel="Instructions"
              value={draft.description}
              onChange={(description) => patch({ description })}
              placeholder="What should the agent do each time? Type / for skills and routines, @ to mention, {{name}} to ask for a value."
              contentClassName="text-sm leading-6"
              mentions={mentions}
              submitKey="mod-enter"
              onSubmit={submit}
            />
            </div>
          </div>

          <RoutineVariablesEditor
            title={draft.title}
            description={draft.description}
            value={draft.variables}
            onChange={(variables) => patch({ variables })}
            variant="compact"
          />

          <div className="flex flex-col gap-2">
            <Label>{i18nT("s.6ae5ee3e66")}</Label>
            {draft.schedule ? (
              <div className="flex flex-col gap-3">
                <ScheduleEditor
                  inline
                  value={draft.schedule.cronExpression}
                  onChange={(cronExpression) =>
                    setDraft((current) => (current.schedule ? { ...current, schedule: { ...current.schedule, cronExpression } } : current))
                  }
                  onValidityChange={setScheduleValid}
                  trailing={(
                    <Select
                      value={draft.schedule.timezone}
                      onValueChange={(timezone) =>
                        setDraft((current) => (current.schedule ? { ...current, schedule: { ...current.schedule, timezone } } : current))
                      }
                    >
                      <SelectTrigger className="w-48" aria-label={i18nT("s.eea79afd83")}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from(new Set([draft.schedule.timezone, localTimezone(), ...SCHEDULE_TIMEZONES])).map((zone) => (
                          <SelectItem key={zone} value={zone}>{zone}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="-mx-2 w-fit text-muted-foreground"
                  onClick={() => {
                    setScheduleValid(true);
                    patch({ schedule: null });
                  }}
                >{i18nT("s.ef0a8a1371")}</Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-fit"
                onClick={() => patch({ schedule: { cronExpression: "0 9 * * 1-5", timezone: localTimezone() } })}
              >
                <Plus className="h-3.5 w-3.5" />{i18nT("s.e956100784")}</Button>
            )}
          </div>

          {onOpenWebhook ? (
            <div className="flex flex-col gap-2">
              <Label>{i18nT("s.fdfe2da709")}</Label>
              {removedWebhooks.map((trigger) => (
                <p key={trigger.id} role="status" className="flex max-w-md items-center gap-2 text-sm text-muted-foreground">
                  <span className="min-w-0 flex-1 truncate">{webhookTitle(trigger)}{" "}{i18nT("s.61b70ddfa4")}</span>
                  <Button type="button" variant="ghost" size="xs" onClick={() => onRestoreWebhook?.(trigger)}>{i18nT("s.39fc721248")}</Button>
                </p>
              ))}
              {webhooks.length > 0 ? (
                <ul className="flex max-w-md flex-col">
                  {webhooks.map((trigger) => {
                    const health = webhookHealth(trigger);
                    const Icon = trigger.signingMode === "github_hmac" ? GitBranch : Webhook;
                    return (
                      <li key={trigger.id} className="group/webhook -mx-2 flex items-center rounded-md hover:bg-accent/50 focus-within:bg-accent/50">
                        <button
                          type="button"
                          aria-label={`Configure ${webhookTitle(trigger)}`}
                          className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-start text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          onClick={() => onOpenWebhook(trigger)}
                        >
                          <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                          <span className="min-w-0 flex-1 truncate font-medium">{webhookTitle(trigger)}</span>
                          <span className={cn("shrink-0 text-xs", health === "rejected" ? "text-destructive" : "text-muted-foreground")}>
                            {WEBHOOK_HEALTH_LABELS[health]}
                          </span>
                        </button>
                        {onRemoveWebhook ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Remove ${webhookTitle(trigger)}`}
                            className="me-1 text-muted-foreground opacity-0 hover:text-destructive focus-visible:opacity-100 group-hover/webhook:opacity-100 group-focus-within/webhook:opacity-100"
                            onClick={() => onRemoveWebhook(trigger)}
                          >
                            <X />
                          </Button>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              ) : null}
              <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => onOpenWebhook(null)}>
                <Plus className="h-3.5 w-3.5" />{i18nT("s.29e740a769")}</Button>
            </div>
          ) : null}

          <div className="flex max-w-xs flex-col gap-6">
            <div className="flex min-w-0 flex-col gap-2">
              <Label>{i18nT("s.2fbfec3f00")}</Label>
              <InlineEntitySelector
                value={draft.assigneeAgentId}
                options={agents.map((agent) => ({ id: agent.id, label: agent.name }))}
                placeholder={i18nT("s.faaaf2b469")}
                noneLabel="No default agent"
                searchPlaceholder={i18nT("s.97ce8aa50f")}
                emptyMessage={i18nT("s.6893bff650")}
                disablePortal
                className="h-9 w-full justify-start"
                onChange={(assigneeAgentId) => patch({ assigneeAgentId })}
                renderTriggerValue={(option) => {
                  const agent = option ? agentById.get(option.id) : null;
                  return agent ? (
                    <>
                      <AgentAvatar agent={agent} size={20} className="shrink-0" />
                      <span className="truncate">{agent.name}</span>
                    </>
                  ) : (
                    <span className="text-muted-foreground">{i18nT("s.faaaf2b469")}</span>
                  );
                }}
                renderOption={(option) => {
                  const agent = agentById.get(option.id);
                  return (
                    <>
                      {agent ? <AgentAvatar agent={agent} size={20} className="shrink-0" /> : null}
                      <span className="truncate">{option.label}</span>
                    </>
                  );
                }}
              />
            </div>

            <div className="flex min-w-0 flex-col gap-2">
              <Label>{i18nT("s.f6f4da8d93")}</Label>
              <InlineEntitySelector
                value={draft.projectId}
                options={projects.map((project) => ({ id: project.id, label: project.name }))}
                placeholder={i18nT("s.c326b75775")}
                noneLabel="No project"
                searchPlaceholder={i18nT("s.16f8bb8836")}
                emptyMessage={i18nT("s.ca7870e353")}
                disablePortal
                className="h-9 w-full justify-start"
                onChange={(projectId) => patch({ projectId })}
                renderTriggerValue={(option) => {
                  const project = option ? projectById.get(option.id) : null;
                  return project ? (
                    <>
                      <span className="h-3.5 w-3.5 shrink-0 rounded-sm" style={{ backgroundColor: project.color ?? "var(--project-none)" }} />
                      <span className="truncate">{project.name}</span>
                    </>
                  ) : (
                    <span className="text-muted-foreground">{i18nT("s.c326b75775")}</span>
                  );
                }}
                renderOption={(option) => {
                  const project = projectById.get(option.id);
                  return (
                    <>
                      {project ? (
                        <span className="h-3.5 w-3.5 shrink-0 rounded-sm" style={{ backgroundColor: project.color ?? "var(--project-none)" }} />
                      ) : null}
                      <span className="truncate">{option.label}</span>
                    </>
                  );
                }}
              />
            </div>

            {responsibilities ? (
              <div className="flex min-w-0 flex-col gap-2">
                <Label>{i18nT("s.2550b1dcad")}</Label>
                <InlineEntitySelector
                  value={draft.responsibilityId}
                  options={responsibilities.map((responsibility) => ({
                    id: responsibility.id,
                    label: responsibility.title,
                    searchText: responsibility.areaTitle ?? "",
                  }))}
                  placeholder={i18nT("s.ab20e63591")}
                  noneLabel="No responsibility"
                  searchPlaceholder={i18nT("s.793a179459")}
                  emptyMessage={i18nT("s.95a5b30733")}
                  disablePortal
                  className="h-9 w-full justify-start"
                  onChange={(responsibilityId) => patch({ responsibilityId })}
                  renderTriggerValue={(option) =>
                    option?.id ? <span className="truncate">{option.label}</span> : <span className="text-muted-foreground">{i18nT("s.ab20e63591")}</span>
                  }
                  renderOption={(option) => {
                    const areaTitle = responsibilityById.get(option.id)?.areaTitle;
                    return (
                      <>
                        <span className="min-w-0 flex-1 truncate">{option.label}</span>
                        {areaTitle ? <span className="shrink-0 text-xs text-muted-foreground">{areaTitle}</span> : null}
                      </>
                    );
                  }}
                />
                {throughProject ? (
                  <p className="text-xs text-muted-foreground">{i18nT("s.b8dd400cd6")}{" "}{throughProject.title}{" "}{i18nT("s.be6a563e76")}{" "}{projectById.get(draft.projectId)?.name ?? i18nT("s.baad22f016")}.
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="flex min-w-0 flex-col gap-2">
              <Label>{i18nT("s.55324b0376")}</Label>
              <InlineEntitySelector
                value={draft.responsibleUserId}
                options={people.map((person) => ({ id: person.id, label: person.name }))}
                placeholder={i18nT("s.2020072547")}
                noneLabel="No one"
                // A responsible user can be changed but not cleared; "No one" only shows while there is none.
                hideNone={Boolean(initial.responsibleUserId)}
                searchPlaceholder={i18nT("s.a85c4e26f7")}
                emptyMessage={i18nT("s.c173668e47")}
                disablePortal
                disabled={!canChangeResponsibleUser}
                className="h-9 w-full justify-start"
                onChange={(responsibleUserId) => patch({ responsibleUserId })}
                renderTriggerValue={(option) =>
                  (option && personOption(option.id)) || <span className="text-muted-foreground">{i18nT("s.2020072547")}</span>
                }
                renderOption={(option) => personOption(option.id) ?? <span className="truncate">{option.label}</span>}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label>{i18nT("s.1e3732aec4")}</Label>
            {secretsOpen ? (
              <EnvironmentVariablesEditor
                ref={secretsRef}
                onDirtyChange={setSecretsDirty}
                value={(draft.env ?? {}) as Record<string, EnvBinding>}
                secrets={secrets}
                onCreateSecret={onCreateSecret}
                onChange={(env) => patch({ env: env && Object.keys(env).length > 0 ? env : null })}
                footerHint={null}
                hideDraftActions
                startWithEmptyRow
                addLabel={i18nT("s.7b93276dbc")}
              />
            ) : (
              <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => setSecretsOpen(true)}>
                <Plus className="h-3.5 w-3.5" />{i18nT("s.7b93276dbc")}</Button>
            )}
          </div>
        </form>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-6 py-4">
          {confirmingDiscard ? (
            <>
              <p className="text-sm" role="alert">{i18nT("s.4cd0172b9f")}</p>
              <div className="flex items-center gap-2">
                <Button variant="ghost" onClick={() => setConfirmingDiscard(false)}>{i18nT("s.d4d9e382a9")}</Button>
                <Button variant="destructive" onClick={() => onOpenChange(false)}>{i18nT("s.36fff63ccb")}</Button>
              </div>
            </>
          ) : saveConflict ? (
            <>
              <p className="min-w-0 flex-1 text-sm" role="alert">{i18nT("s.7db980c165")}</p>
              <Button variant="outline" onClick={onReloadLatest}>{i18nT("s.33af4d0999")}</Button>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={requestClose} disabled={saving}>{i18nT("s.77dfd2135f")}</Button>
              <div className="flex min-w-0 items-center gap-3">
                {error ? <p className="min-w-0 text-sm text-destructive" role="alert">{error}</p> : null}
                <Button type="submit" form={`${titleId}-form`} disabled={!canSave}>
                  {saving ? i18nT("s.56a2285c5b") : mode === "create" ? i18nT("s.ff3a765b12") : i18nT("s.179359b39e")}
                </Button>
              </div>
            </>
          )}
        </footer>
        {children}
      </DialogContent>
    </Dialog>
  );
}
