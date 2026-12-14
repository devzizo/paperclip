import { ToolbarSearch } from "@/components/ToolbarSearch";
import { CatalogSourceFilters, type CatalogSource } from "./CatalogSourceFilters";
import { t as i18nT } from "@/i18n";

/** Shared catalog search and source filters; data and scope changes stay in Browse. */
export function ConnectorsToolbar({ query, onQueryChange, source, onSourceChange, hideSources = false }: {
  query: string;
  onQueryChange: (value: string) => void;
  source: CatalogSource;
  onSourceChange: (value: CatalogSource) => void;
  /** A category page searches inside one category, so the source tabs do not apply. */
  hideSources?: boolean;
}) {
  return <header data-canonical-toolbar="connectors" role="toolbar" aria-label={i18nT("s.350cc1ee40")} className="flex flex-wrap items-center gap-3">
    {hideSources ? null : <CatalogSourceFilters source={source} onChange={onSourceChange} />}
    <div className="ms-auto w-full sm:w-80 [&_.design-task-search]:w-full!">
      <ToolbarSearch query={query} onQueryChange={onQueryChange} label={i18nT("s.5393de62e5")} placeholder={i18nT("s.f8a18a8e0e")} inputType="search" />
    </div>
  </header>;
}
