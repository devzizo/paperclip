import type { ArtifactGroupBy, ArtifactKindFilter } from "@/api/artifacts";
import { TabFilters, type TabBarItem } from "@/components/TabBar";
import { t as i18nT } from "@/i18n";

/**
 * The Artifacts page's one row of views (mock node 2129:133457): Tasks —
 * one tile per task, the default — then every file flat, by type. Grouping
 * and the kind filter are still two URL parameters; a view maps onto both.
 */
export type ArtifactsV1View = "tasks" | Exclude<ArtifactKindFilter, never>;

export const ARTIFACTS_V1_VIEWS: TabBarItem<ArtifactsV1View>[] = [
  { value: "tasks", get label() { return i18nT("s.090ec5f560"); } },
  { value: "all", get label() { return i18nT("s.f7857dcc71"); } },
  { value: "image", get label() { return i18nT("s.09e871c98f"); } },
  { value: "video", get label() { return i18nT("s.56b71e89fb"); } },
  { value: "document", get label() { return i18nT("s.687c82861c"); } },
  { value: "text", get label() { return i18nT("s.c3328c39b0"); } },
  { value: "file", get label() { return i18nT("s.6ce6c512ea"); } },
];

/** Any grouping reads as the Tasks view; flat views are named by their kind. */
export const artifactsV1View = (groupBy: ArtifactGroupBy, kind: ArtifactKindFilter): ArtifactsV1View => (groupBy !== "none" ? "tasks" : kind);

export function ArtifactsV1Filters({ view, onViewChange }: { view: ArtifactsV1View; onViewChange: (view: ArtifactsV1View) => void }) {
  return <TabFilters items={ARTIFACTS_V1_VIEWS} value={view} onValueChange={onViewChange} size="standard" label={i18nT("s.005588d5d3")} />;
}
