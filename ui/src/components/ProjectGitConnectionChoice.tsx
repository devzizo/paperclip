import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { projectsApi } from "@/api/projects";
import { NativeSelect } from "./ui/select";
import { Button } from "./ui/button";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { QueryErrorState, useQueryView } from "./QueryView";
import { t as i18nT } from "@/i18n";

export function ProjectGitConnectionChoice({ companyId, projectId, value, onChange, repositoryIds, disabled = false, onConnect }: {
  companyId: string; projectId?: string; value: string; onChange: (value: string) => void; repositoryIds?: string[]; disabled?: boolean; onConnect?: () => void;
}) {
  const options = useQuery({ queryKey: projectId ? ["project-git-authorization-options", companyId, projectId] : ["project-git-authorization-options", companyId],
    queryFn: () => projectId ? projectsApi.gitAuthorization(projectId).then(result => result.options) : projectsApi.gitAuthorizationOptions(companyId) });
  const optionsView = useQueryView(options);
  const indexed = useMemo(() => optionsView.data?.map(option => ({ option,
    repositories: new Set(option.repositoryIds) })), [optionsView.data]);
  const available = indexed?.filter(({ repositories }) => !repositoryIds?.length ||
    repositoryIds.every(id => repositories.has(id)));
  return <div className="space-y-2">
    <label className="block text-sm font-medium">{i18nT("s.de649978d4")}<NativeSelect aria-label={i18nT("s.e912c72134")} className={ANALYTICS_MASK_CLASS} value={value}
        disabled={disabled || available === undefined || optionsView.kind === "error"} onChange={event => onChange(event.target.value)}>
        <option value="">{optionsView.kind === "reconnecting" ? i18nT("s.8a8b956178") : optionsView.kind === "loading" ? i18nT("s.ceb18961ed") : i18nT("s.1e3a96a3f5")}</option>
        {available?.map(({ option }) => <option key={option.grantId} value={option.grantId}>{option.login} · {option.connectionName}</option>)}
      </NativeSelect>
    </label>
    <p className="text-xs text-muted-foreground">{i18nT("s.3f70c29776")}</p>
    {optionsView.kind === "error" && <QueryErrorState size="inline" error={optionsView.error} action="load your GitHub connections" onRetry={optionsView.retry} retrying={optionsView.isFetching} />}
    {available?.length === 0 && optionsView.kind !== "error" && <p role="status" className="text-sm text-muted-foreground">{i18nT("s.0e83ea0a3b")}</p>}
    {onConnect && <Button type="button" variant="link" disabled={disabled} onClick={onConnect}>{i18nT("s.ab6f5ed0e9")}</Button>}
  </div>;
}
