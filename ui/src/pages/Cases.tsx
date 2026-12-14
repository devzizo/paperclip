import { companyProjectsQuery } from "@/lib/company-projects-query";
import { useQueryView } from "@/components/QueryView";
import { useEffect, useLayoutEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { FolderOpen, Search } from "lucide-react";
import { casesApi, CASE_STATUSES, type ListCasesParams } from "@/api/cases";
import { CaseListRow } from "@/components/cases/CaseListRow";
import { CaseListControls } from "@/components/cases/CaseListControls";
import { CollectionToolbar } from "@/components/CollectionToolbar";
import { IssueGroupHeader } from "@/components/IssueGroupHeader";
import { CASE_STATUS_LABELS } from "@/components/cases/CaseStatus";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectPopover } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { useCompany } from "@/context/CompanyContext";
import { queryKeys } from "@/lib/queryKeys";
import { useSearchParams } from "@/lib/router";
import { caseListView, DEFAULT_CASE_COLUMNS } from "@/lib/case-list-view";
import { t as i18nT } from "@/i18n";

const PAGE_SIZE = 50;
const ALL = "all";

type FilterOption = { value: string; label: string };

function CaseFilter({ label, value, options, onChange, disabled }: {
  label: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return <div className="space-y-1">
    <span className="text-xs text-muted-foreground">{label}</span>
    <SelectPopover aria-label={i18nT("s.93d68927f2", { v0: label.toLowerCase() })} value={value}
      options={options} onValueChange={onChange} disabled={disabled} className="text-sm data-[size=default]:h-9" />
  </div>;
}

export function Cases() {
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const [params, setParams] = useSearchParams();
  const latestParams = useRef(params);
  useLayoutEffect(() => { latestParams.current = params; }, [params]);
  const query = params.get("q") ?? "";
  const view = caseListView(params);
  const requestedStatus = params.get("status") ?? ALL;
  const status = CASE_STATUSES.includes(requestedStatus as typeof CASE_STATUSES[number]) ? requestedStatus : ALL;
  const type = params.get("type") || ALL;
  const project = params.get("project") || ALL;
  const requestedPage = Number(params.get("page") ?? 1);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 2_001 ? requestedPage : 1;
  const offset = (page - 1) * PAGE_SIZE;
  const hasFilters = query !== "" || status !== ALL || type !== ALL || project !== ALL;
  const activeFilterCount = [status, type, project].filter(value => value !== ALL).length;
  const filters: ListCasesParams = {
    q: query.trim() || undefined,
    status: status === ALL ? undefined : status,
    type: type === ALL ? undefined : type,
    projectId: project === ALL || project === "none" ? undefined : project,
    includeNoProject: project === "none" || undefined,
    limit: PAGE_SIZE + 1,
    offset,
    ...(view.sortField !== "updated" ? { sortField: view.sortField } : {}),
    ...(view.sortDir !== "desc" ? { sortDir: view.sortDir } : {}),
    ...(view.groupBy !== "none" ? { groupBy: view.groupBy } : {}),
  };

  useEffect(() => setBreadcrumbs([{ get label() { return i18nT("s.eccd8c22c7"); } }]), [setBreadcrumbs]);

  const casesQuery = useQuery({
    queryKey: [...queryKeys.cases.list(selectedCompanyId ?? ""), filters],
    queryFn: () => casesApi.list(selectedCompanyId!, filters),
    enabled: !!selectedCompanyId,
    placeholderData: (previous, previousQuery) => previousQuery?.queryKey[1] === selectedCompanyId ? previous : undefined,
  });
  const casesQueryView = useQueryView(casesQuery);
  const casesWaiting = ["loading", "reconnecting"].includes(casesQueryView.kind);
  const typesQuery = useQuery({
    queryKey: [...queryKeys.cases.list(selectedCompanyId ?? ""), "types"],
    queryFn: () => casesApi.listTypes(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });
  const typesQueryView = useQueryView(typesQuery);
  const projectsQuery = useQuery({
    ...companyProjectsQuery(selectedCompanyId ?? "", { includeArchived: true }),
    enabled: !!selectedCompanyId,
  });
  const projectsQueryView = useQueryView(projectsQuery);
  const records = (casesQuery.data ?? []).slice(0, PAGE_SIZE);
  const hasNext = (casesQuery.data?.length ?? 0) > PAGE_SIZE;
  const projectNames = new Map((projectsQuery.data ?? []).map(item => [item.id, item.name]));
  const typeOptions = [...new Set([...(typesQuery.data ?? []), ...(type !== ALL ? [type] : [])])].sort();
  const groups = new Map<string, { label: string; records: typeof records }>();
  for (const record of records) {
    const key = view.groupBy === "status" ? record.status : view.groupBy === "type" ? record.caseType
      : view.groupBy === "project" ? record.projectId ?? "none" : ALL;
    const label = view.groupBy === "status" ? CASE_STATUS_LABELS[record.status]
      : view.groupBy === "project" ? record.projectId ? projectNames.get(record.projectId) ?? i18nT("s.c4e10bae35") : i18nT("s.c326b75775") : key;
    if (!groups.has(key)) groups.set(key, { label, records: [] });
    groups.get(key)!.records.push(record);
  }

  const updateParams = (update: (next: URLSearchParams) => void, replace = false) => {
    // Router callbacks each receive the last rendered URL, rather than queued
    // updates. Compose rapid controls against the latest requested URL instead.
    const next = new URLSearchParams(latestParams.current);
    update(next);
    latestParams.current = next;
    setParams(next, { replace });
  };
  const setFilter = (key: string, value: string) => {
    updateParams(next => {
      if (!value || (key !== "q" && value === ALL)) next.delete(key);
      else next.set(key, value);
      next.delete("page");
    }, true);
  };
  const setPage = (nextPage: number) => {
    updateParams(next => {
      if (nextPage === 1) next.delete("page");
      else next.set("page", String(nextPage));
    });
  };
  const setView = (values: Record<string, string>, resetPage = true) => {
    updateParams(next => {
      for (const [key, value] of Object.entries(values)) {
        if (!value) next.delete(key);
        else next.set(key, value);
      }
      if (resetPage) next.delete("page");
    }, true);
  };
  const clearFilters = () => setView({ q: "", status: "", type: "", project: "" });

  if (!selectedCompanyId) return <EmptyState icon={FolderOpen} message={i18nT("s.b2a8e3f940")} />;

  return (
    <div className="mx-auto max-w-6xl space-y-4" data-testid="case-pages">
      <CollectionToolbar ariaLabel="Case controls" search={<div className="flex min-w-0 items-center gap-3">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search aria-hidden className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label={i18nT("s.ea819d21f1")} placeholder={i18nT("s.280bb54ecb")} value={query}
            data-page-search-target="true" onChange={event => setFilter("q", event.target.value)} className="h-8 ps-8" />
        </div>
        <p role="status" className="whitespace-nowrap text-xs text-muted-foreground">
          {casesWaiting ? i18nT("s.9853574443") : casesQuery.isFetching ? i18nT("s.33dc2a309b")
            : (casesQueryView.kind === "error") ? ""
              : page > 1 && records.length > 0 ? i18nT("s.b5d25bfd57", { v0: offset + 1, v1: offset + records.length })
                : `${records.length}${hasNext ? "+" : ""} ${records.length === 1 && !hasNext ? "case" : "cases"}`}
        </p>
      </div>} controls={<CaseListControls activeFilterCount={activeFilterCount} columns={view.columns}
        onColumnsChange={columns => setView({ columns: columns.join(",") === DEFAULT_CASE_COLUMNS.join(",") ? "" : columns.join(",") || "none" }, false)}
        sortField={view.sortField} sortDir={view.sortDir}
        onSortChange={(field, dir) => setView({ sort: field === "updated" ? "" : field, dir: dir === "desc" ? "" : dir })}
        groupBy={view.groupBy} onGroupChange={group => setView({ group: group === "none" ? "" : group })}
        filters={<>
        <CaseFilter label={i18nT("s.bae7d5be70")} value={status} onChange={value => setFilter("status", value)} options={[
          { value: ALL, get label() { return i18nT("s.6405179d24"); } },
          ...CASE_STATUSES.map(value => ({ value, label: CASE_STATUS_LABELS[value] })),
        ]} />
        <CaseFilter label={i18nT("s.3deb745651")} value={type} disabled={typesQuery.isPending || (typesQueryView.kind === "error")}
          onChange={value => setFilter("type", value)} options={[
            { value: ALL, get label() { return i18nT("s.30c8a0fc9c"); } },
            ...typeOptions.map(value => ({ value, label: value })),
          ]} />
        <CaseFilter label={i18nT("s.f6f4da8d93")} value={project} disabled={projectsQuery.isPending || (projectsQueryView.kind === "error")}
          onChange={value => setFilter("project", value)} options={[
            { value: ALL, get label() { return i18nT("s.403b21693e"); } },
            { value: "none", get label() { return i18nT("s.c326b75775"); } },
            ...(projectsQuery.data ?? []).map(item => ({ value: item.id, label: item.name })),
            ...(project !== ALL && project !== "none" && !projectNames.has(project)
              ? [{ value: project, get label() { return i18nT("s.c87b097828"); } }] : []),
          ]} />
        </>} />}
        feedback={hasFilters ? <Button variant="ghost" size="sm" onClick={clearFilters}>{i18nT("s.412226715c")}</Button> : undefined} />

      {(typesQueryView.kind === "error") || (projectsQueryView.kind === "error") ? <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
        <p>{i18nT("s.b917a5910b")}</p>
        <Button variant="ghost" size="sm" onClick={() => {
          if ((typesQueryView.kind === "error")) void typesQuery.refetch();
          if ((projectsQueryView.kind === "error")) void projectsQuery.refetch();
        }}>{i18nT("s.fa85cd3561")}</Button>
      </div> : null}

      {casesWaiting ? <div aria-hidden="true" className="space-y-2">
        {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-16 w-full rounded-none" />)}
      </div> : (casesQueryView.kind === "error") ? <div role="alert" className="flex flex-wrap items-center gap-3 py-6 text-sm">
        <p>{i18nT("s.f7949760cf")}</p>
        <Button variant="outline" size="sm" onClick={() => void casesQuery.refetch()}>{i18nT("s.042c862e44")}</Button>
      </div> : records.length === 0 ? (
        <EmptyState icon={hasFilters ? Search : FolderOpen}
          message={page > 1 ? i18nT("s.644f6d397f") : hasFilters ? i18nT("s.9922ed8240") : i18nT("s.057a7aef20")}
          action={page > 1 ? "First page" : hasFilters ? "Clear filters" : undefined} hideActionIcon
          onAction={() => page > 1 ? setPage(1) : clearFilters()} />
      ) : <section aria-label={i18nT("s.327be7dd8d")} aria-busy={casesQuery.isFetching} inert={casesQuery.isPlaceholderData} className="border-t border-border">
        {[...groups].map(([key, group]) => <div key={key}>
          {view.groupBy !== "none" && <IssueGroupHeader label={group.label} className="border-b border-border px-3 pt-4" />}
          {group.records.map(record => <CaseListRow key={record.id} caseData={record} columns={view.columns}
            projectName={record.projectId ? projectNames.get(record.projectId) : undefined}
            search={params.size ? `?${params}` : ""} />)}
        </div>)}
      </section>}

      {page > 1 || hasNext ? <nav aria-label={i18nT("s.d4df52be68")} className="flex items-center justify-end gap-2">
        <Button variant="outline" size="sm" disabled={page === 1 || casesQuery.isFetching} onClick={() => setPage(page - 1)}>{i18nT("s.50f94286ba")}</Button>
        <Button variant="outline" size="sm" disabled={!hasNext || casesQuery.isFetching} onClick={() => setPage(page + 1)}>{i18nT("s.bc981983e7")}</Button>
      </nav> : null}
    </div>
  );
}
