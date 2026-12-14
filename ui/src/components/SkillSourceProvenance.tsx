import type { CompanySkill } from '@paperclipai/shared';
import { Link } from '@/lib/router';
import { t as i18nT } from "@/i18n";
export function SkillSourceProvenance({ skill }: { skill: CompanySkill }) {
  const id = skill.metadata?.skillSourceId ?? skill.metadata?.legacySkillSourceId;
  if (typeof id !== 'string') return null;
  const state = skill.metadata?.skillSourceState;
  const label = !skill.metadata?.skillSourceId ? i18nT("s.30298349a3") : state === 'removed' ? i18nT("s.3af654f44c")
    : state === 'not_syncing' ? i18nT("s.df9ad11a85")
    : state === 'update_failed' ? i18nT("s.ab42b097bc") : i18nT("s.f0736c3abd");
  return <div className="flex flex-col gap-1 py-3 text-xs text-muted-foreground">
    <span>{label}</span>
    <span className="break-all font-mono">{String(skill.metadata?.skillSourcePath ?? '')}{skill.sourceRef ? ` · ${skill.sourceRef.slice(0, 8)}` : ''}</span>
    <Link to={`/skills/sources/${id}`} className="text-foreground underline">{i18nT("s.2e526caa9c")}</Link>
  </div>;
}
