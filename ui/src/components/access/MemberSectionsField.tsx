import { useId } from "react";
import { MEMBER_SECTIONS, roleHasEverySection, type MemberSection } from "@paperclipai/shared";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { useTranslation } from "@/i18n";

interface MemberSectionsFieldProps {
  role: string | null;
  /** Null means every section. */
  value: readonly MemberSection[] | null;
  onChange: (value: MemberSection[] | null) => void;
}

/** Picks the sections a member can reach: one switch for all of them, or a short list. */
export function MemberSectionsField({ role, value, onChange }: MemberSectionsFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const roleHasAll = roleHasEverySection(role);
  const limited = roleHasAll ? null : value;
  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">{t("memberSections.title")}</legend>
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1 text-sm">
          <Label htmlFor={`${id}-all`}>{t("memberSections.all")}</Label>
          <p className="text-muted-foreground">{t(roleHasAll ? "memberSections.everythingForRole" : "memberSections.hint")}</p>
        </div>
        <ToggleSwitch id={`${id}-all`} checked={!limited} disabled={roleHasAll}
          onCheckedChange={(all) => onChange(all ? null : [])} />
      </div>
      {limited ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {MEMBER_SECTIONS.map((section) => (
            <div key={section} className="flex items-center gap-2">
              <Checkbox id={`${id}-${section}`} checked={limited.includes(section)}
                onCheckedChange={(checked) => onChange(MEMBER_SECTIONS.filter((item) =>
                  item === section ? checked === true : limited.includes(item)))} />
              <Label htmlFor={`${id}-${section}`} className="font-normal">{t(`memberSections.names.${section}`)}</Label>
            </div>
          ))}
        </div>
      ) : null}
    </fieldset>
  );
}

/** One line for the members table. */
export function MemberSectionsSummary({ role, value }: Pick<MemberSectionsFieldProps, "role" | "value">) {
  const { t } = useTranslation();
  if (!value || roleHasEverySection(role)) return <>{t("memberSections.all")}</>;
  if (value.length === 0) return <>{t("memberSections.none")}</>;
  const names = value.map((section) => t(`memberSections.names.${section}`)).join(t("memberSections.separator"));
  return <span title={names}>{value.length <= 2 ? names : t("memberSections.count", { count: value.length, total: MEMBER_SECTIONS.length })}</span>;
}
