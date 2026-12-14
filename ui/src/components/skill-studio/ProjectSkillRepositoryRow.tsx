import type { ProjectSkillRepository } from '@paperclipai/shared';
import { GithubIcon } from '@/components/icons/github-icon';
import { Button } from '@/components/ui/button';
import { LoaderCircle } from 'lucide-react';
import { t as i18nT } from "@/i18n";

export function ProjectSkillRepositoryRow({ repository, pending, backgroundPending, disabled, onImport }: {
  repository: ProjectSkillRepository;
  pending?: boolean;
  backgroundPending?: boolean;
  disabled?: boolean;
  onImport: () => void;
}) {
  const actionPending = pending || repository.status === 'pending';
  const importing = actionPending || backgroundPending;
  return <section className="flex flex-col gap-2 py-3" aria-label={i18nT("s.53598cd812", { projectName: repository.projectName })} aria-busy={Boolean(importing)}>
    <div className="flex items-center gap-3">
      <GithubIcon className="size-5 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <a href={repository.repositoryUrl} target="_blank" rel="noreferrer" className="block truncate text-sm font-medium hover:underline">
          {repository.repositoryUrl.replace('https://github.com/', '')}
        </a>
        <p className="truncate text-xs text-muted-foreground">{repository.projectName} · {repository.trackingRef === 'HEAD' ? i18nT("s.80f8aa6ac7") : repository.trackingRef}{repository.projectVisibility === 'private' ? i18nT("s.56c352bcf1") : ''}</p>
      </div>
      <Button size="sm" variant="outline" disabled={actionPending || disabled} onClick={onImport}>
        {importing && <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" />}
        {actionPending ? i18nT("s.820599da89") : repository.status === 'error' ? i18nT("s.85689e0b9f") : backgroundPending ? i18nT("s.790760beb8") : i18nT("s.a4ad3a2b4b")}
      </Button>
    </div>
    {importing && <p role="status" className="ms-8 text-xs text-muted-foreground">{pending ? i18nT("s.acc42ba05d") : repository.importState === 'importing'
      ? i18nT("s.351e0f363e") : i18nT("s.d92d1f2c79")}</p>}
    {repository.lastError && <p role="alert" className="text-sm text-destructive">{repository.lastError}</p>}
  </section>;
}
