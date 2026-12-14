import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CompanyMcpSkill } from "@paperclipai/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { mcpSkillsApi } from "../../api/mcpSkills";
import { useToastActions } from "../../context/ToastContext";
import { formatBytes } from "../../lib/issue-output";
import { queryKeys } from "../../lib/queryKeys";
import { describeError } from "@/api/errors";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { cn } from "@/lib/utils";
import { t as i18nT } from "@/i18n";

const STATUS_LABEL: Record<CompanyMcpSkill["status"], string> = {
  get pending_review() { return i18nT("s.33a506cf6e"); },
  get approved() { return i18nT("s.41b81eb8db"); },
  get declined() { return i18nT("s.ff59b80fe4"); },
  get unavailable() { return i18nT("s.d1a17af19f"); },
};

/** Plain-language reason for a skill's state, or null when the status says enough. */
export function connectedAppSkillNote(skill: CompanyMcpSkill): string | null {
  switch (skill.statusReason) {
    case "changed":
      return i18nT("s.ee51816e52", { appName: skill.appName });
    case "dynamic":
      return i18nT("s.674fbd6f32");
    case "too_large":
      return i18nT("s.d48bab45f6");
    case "invalid":
      return i18nT("s.bcf4df5640");
    case "verification_failed":
      return i18nT("s.b097469e04", { appName: skill.appName });
    case "removed":
      return i18nT("s.5d0a9d0d1c", { appName: skill.appName });
    default:
      return null;
  }
}

export interface ConnectedAppSkillsListProps {
  skills: CompanyMcpSkill[];
  pendingSkillId?: string | null;
  /** `manifestDigest` is the version the shown text was verified against. */
  preview?: { skillId: string; manifestDigest?: string; markdown?: string; loading?: boolean; error?: string } | null;
  onPreview?: (skill: CompanyMcpSkill) => void;
  onApprove?: (skill: CompanyMcpSkill, allowTools: boolean) => void;
  onDecline?: (skill: CompanyMcpSkill) => void;
}

/** The connected-app skills section: review state and actions for each skill. */
export function ConnectedAppSkillsList({ skills, pendingSkillId, preview, onPreview, onApprove, onDecline }: ConnectedAppSkillsListProps) {
  const [allowTools, setAllowTools] = useState<Record<string, boolean>>({});
  if (!skills.length) return null;
  const waiting = skills.filter((skill) => skill.status === "pending_review").length;
  return (
    <section aria-labelledby="connected-app-skills-heading" className="mx-4 mt-4 rounded-lg border border-border">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-4 py-3">
        <h2 id="connected-app-skills-heading" className="text-sm font-semibold">{i18nT("s.c7a4960ca5")}</h2>
        <p className="text-xs text-muted-foreground">
          {waiting ? i18nT("s.9754a62fdb", { waiting: waiting }) : ""}{i18nT("s.a538ada79d")}</p>
      </div>
      <ul className="divide-y divide-border">
        {skills.map((skill) => {
          const note = connectedAppSkillNote(skill);
          const reviewable = skill.status === "pending_review" || skill.status === "declined";
          const busy = pendingSkillId === skill.id;
          const showing = preview?.skillId === skill.id;
          // Text for an older version is never shown as this one, and the
          // board cannot approve while it reads something else.
          const previewCurrent = !showing || (Boolean(preview?.markdown) && preview?.manifestDigest === skill.manifestDigest);
          return (
            <li key={skill.id} className="flex flex-col gap-2 px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{skill.name}</span>
                <span className="text-xs text-muted-foreground">{i18nT("s.0b1e95cfd9")}{" "}{skill.appName}</span>
                <Badge variant={skill.status === "pending_review" ? "default" : "outline"}>{STATUS_LABEL[skill.status]}</Badge>
              </div>
              <p className="line-clamp-2 text-sm text-muted-foreground">{skill.description}</p>
              {skill.fileCount !== null && skill.totalBytes !== null ? (
                <p className="text-xs text-muted-foreground">
                  {skill.fileCount === 1 ? i18nT("s.9ef2ca5ab2") : `${skill.fileCount} files`} · {formatBytes(skill.totalBytes)}
                </p>
              ) : null}
              {note ? <p className="text-sm">{note}</p> : null}
              {skill.nameCollision ? (
                <p className="text-xs text-muted-foreground">{i18nT("s.61921db13d")}{" "}{skill.appName}{i18nT("s.3ff67291f5")}</p>
              ) : null}
              {skill.requestedTools.length ? (
                reviewable ? (
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={allowTools[skill.id] === true}
                      onCheckedChange={(checked) => setAllowTools((current) => ({ ...current, [skill.id]: checked === true }))}
                    />{i18nT("s.946935c3a5")}{" "}{skill.requestedTools.join(", ")}
                  </label>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {skill.allowedToolsApproved ? i18nT("s.8928d835e7") : i18nT("s.8cc334171b")}: {skill.requestedTools.join(", ")}
                  </p>
                )
              ) : null}
              {skill.status !== "unavailable" ? (
                <div className="flex flex-wrap items-center gap-2">
                  {onPreview ? (
                    <Button size="xs" variant="ghost" onClick={() => onPreview(skill)} aria-expanded={showing}>
                      {showing ? i18nT("s.6ed27e84c7") : i18nT("s.1b4f6403ea")}
                    </Button>
                  ) : null}
                  {reviewable && onApprove ? (
                    <Button size="xs" disabled={busy || !previewCurrent} onClick={() => onApprove(skill, allowTools[skill.id] === true)}>{i18nT("s.7b2c7f146a")}</Button>
                  ) : null}
                  {skill.status !== "declined" && onDecline ? (
                    <Button size="xs" variant="outline" disabled={busy} onClick={() => onDecline(skill)}>
                      {skill.status === "approved" ? i18nT("s.8807c2b3fd") : i18nT("s.b59cf9ed55")}
                    </Button>
                  ) : null}
                </div>
              ) : null}
              {reviewable ? (
                <p className="text-xs text-muted-foreground">{i18nT("s.809f3eb61a")}{" "}{skill.appName}{" "}{i18nT("s.086e6d8570")}</p>
              ) : null}
              {showing ? (
                preview?.error ? <p className="text-sm text-destructive">{preview.error}</p>
                  : preview?.loading || !previewCurrent ? <p className="text-sm text-muted-foreground">{i18nT("s.59fb6a854f")}</p>
                    // Shown as text: the content comes from the app and is never rendered as a page.
                    : <pre className={cn("max-h-96 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 font-mono text-xs", ANALYTICS_MASK_CLASS)}>{preview?.markdown}</pre>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Loads a company's connected-app skills and wires review actions. Renders nothing when there are none. */
export function ConnectedAppSkills({ companyId }: { companyId: string | null | undefined }) {
  const queryClient = useQueryClient();
  const { pushToast } = useToastActions();
  const [previewId, setPreviewId] = useState<string | null>(null);
  const listQuery = useQuery({
    queryKey: queryKeys.mcpSkills.list(companyId ?? ""),
    queryFn: () => mcpSkillsApi.list(companyId!),
    enabled: Boolean(companyId),
  });
  const previewSkill = listQuery.data?.find((skill) => skill.id === previewId) ?? null;
  const contentQuery = useQuery({
    queryKey: queryKeys.mcpSkills.content(companyId ?? "", previewId ?? "", previewSkill?.manifestDigest ?? ""),
    queryFn: () => mcpSkillsApi.content(companyId!, previewId!),
    enabled: Boolean(companyId && previewSkill?.manifestDigest),
  });
  const reportError = (title: string) => (error: unknown) => {
    pushToast({ tone: "error", title, body: describeError(error).body });
    void queryClient.invalidateQueries({ queryKey: queryKeys.mcpSkills.list(companyId ?? "") });
  };
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.mcpSkills.list(companyId ?? "") });
  const approve = useMutation({
    mutationFn: ({ skill, allowTools }: { skill: CompanyMcpSkill; allowTools: boolean }) =>
      mcpSkillsApi.approve(companyId!, skill.id, { manifestDigest: skill.manifestDigest!, allowTools }),
    onSuccess: refresh,
    onError: reportError("Couldn't approve the skill"),
  });
  const decline = useMutation({
    mutationFn: (skill: CompanyMcpSkill) => mcpSkillsApi.decline(companyId!, skill.id),
    onSuccess: refresh,
    onError: reportError("Couldn't update the skill"),
  });
  if (listQuery.error) {
    return (
      <p role="alert" className="mx-4 mt-4 text-sm text-destructive">{i18nT("s.019750b6e5")}{" "}{describeError(listQuery.error).body}
      </p>
    );
  }
  const pendingSkillId = approve.isPending ? approve.variables?.skill.id : decline.isPending ? decline.variables?.id : null;
  return (
    <ConnectedAppSkillsList
      skills={listQuery.data ?? []}
      pendingSkillId={pendingSkillId ?? null}
      preview={previewId ? {
        skillId: previewId,
        manifestDigest: contentQuery.data?.manifestDigest,
        markdown: contentQuery.data?.markdown,
        loading: contentQuery.isLoading,
        error: contentQuery.error ? describeError(contentQuery.error).body : undefined,
      } : null}
      onPreview={(skill) => setPreviewId((current) => (current === skill.id ? null : skill.id))}
      onApprove={(skill, allowTools) => approve.mutate({ skill, allowTools })}
      onDecline={(skill) => decline.mutate(skill)}
    />
  );
}
