import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Project } from "@paperclipai/shared";
import { projectsApi } from "@/api/projects";
import { Button } from "./ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { cn } from "@/lib/utils";
import { useProjectRepositoryOptions } from "./ProjectRepositoryInput";
import { t as i18nT } from "@/i18n";

function repositoryUrlKey(url: string) {
  return url.toLowerCase().replace(/\/$/, "").replace(/\.git$/, "");
}

export function ProjectGitAuthorization({ project }: { project: Project }) {
  const repositories = useProjectRepositoryOptions(project.companyId).data?.repositories;
  const visibilityByUrl = useMemo(
    () => new Map(repositories?.map((repo) => [repositoryUrlKey(repo.url), repo.private])),
    [repositories],
  );
  const hasPrivateRepo = project.workspaces.some(({ repoUrl, metadata }) => {
    if (!repoUrl) return false;
    const url = repositoryUrlKey(repoUrl);
    return visibilityByUrl.get(url) ?? (
      metadata?.githubRepositoryPrivate === true &&
      typeof metadata.githubRepositoryUrl === "string" &&
      repositoryUrlKey(metadata.githubRepositoryUrl) === url
    );
  });
  return hasPrivateRepo ? <GitAuthorizationForm project={project} /> : null;
}

function GitAuthorizationForm({ project }: { project: Project }) {
  const client = useQueryClient();
  const key = ["project-git-authorization", project.companyId, project.id];
  const authorization = useQuery({
    queryKey: key,
    queryFn: () => projectsApi.gitAuthorization(project.id),
  });
  const [selected, setSelected] = useState<string>("");
  const save = useMutation({
    mutationFn: (grantId: string | null) => projectsApi.setGitAuthorization(project.id, grantId),
    onSuccess: (data) => {
      client.setQueryData(key, data);
      setSelected("");
    },
  });
  const data = authorization.data;
  return (
    <section aria-label={i18nT("s.63a23d8a61")} className="flex flex-col gap-3 py-4">
      <h3 className="text-sm font-medium">{i18nT("s.63a23d8a61")}</h3>
      <p className="text-sm text-muted-foreground">{i18nT("s.61f3de6126")}</p>
      {data?.grantId && (
        <p role="status" className={cn("text-sm", ANALYTICS_MASK_CLASS)}>{i18nT("s.58ea1d6d4a")}{" "}
          {data.options.find((option) => option.grantId === data.grantId)?.login ??
            i18nT("s.4c65c5485e")}
        </p>
      )}
      {data && (
        <div className="flex flex-wrap gap-2">
          <Select value={selected} onValueChange={setSelected} disabled={save.isPending}>
            <SelectTrigger aria-label={i18nT("s.35ad27cd81")} className={ANALYTICS_MASK_CLASS}>
              <SelectValue placeholder={i18nT("s.c6c454b8bc")} />
            </SelectTrigger>
            <SelectContent>
              {data.options.map((option) => (
                <SelectItem key={option.grantId} value={option.grantId} className={ANALYTICS_MASK_CLASS}>
                  {option.login} · {option.connectionName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button disabled={!selected || save.isPending} onClick={() => save.mutate(selected)}>{i18nT("s.5de1783585")}</Button>
          {data.grantId && (
            <Button variant="outline" disabled={save.isPending} onClick={() => save.mutate(null)}>{i18nT("s.a23f3deb93")}</Button>
          )}
        </div>
      )}
      {data && !data.options.length && (
        <p className="text-sm text-muted-foreground">{i18nT("s.1256e807a7")}</p>
      )}
      {(authorization.error || save.error) && (
        <p role="alert" className="text-sm text-destructive">
          {(authorization.error || save.error)?.message}
        </p>
      )}
    </section>
  );
}
