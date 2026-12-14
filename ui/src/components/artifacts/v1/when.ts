import { dateLocale } from "@/lib/utils";
import { t as i18nT } from "@/i18n";
const DAY = 86_400_000;

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** The Artifacts page's form: "4:05 PM" · "Yesterday" · "Monday" · "Sep 12". */
export function updatedLabel(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY);
  if (days <= 0) return date.toLocaleTimeString(dateLocale(), { hour: "numeric", minute: "2-digit" });
  if (days === 1) return i18nT("s.da24830f1f");
  if (days < 7) return date.toLocaleDateString(dateLocale(), { weekday: "long" });
  return date.toLocaleDateString(dateLocale(), { month: "short", day: "numeric" });
}

/** The panel row's form: "Today" · "Yesterday" · "2D ago" · "July 23". */
export function panelDateLabel(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY);
  if (days <= 0) return i18nT("s.24345a1437");
  if (days === 1) return i18nT("s.da24830f1f");
  if (days < 7) return i18nT("s.f88399fb9b", { days: days });
  return date.toLocaleDateString(dateLocale(), { month: "long", day: "numeric" });
}

export const countLabel = (count: number) => `${count} ${count === 1 ? "Artifact" : "Artifacts"}`;

export function sizeLabel(bytes: number | null | undefined): string | null {
  if (bytes == null) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
