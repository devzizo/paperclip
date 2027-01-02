import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { limitedSections, type MemberSection } from "@paperclipai/shared";
import { accessApi, type CurrentBoardAccess } from "@/api/access";
import { useCompany } from "@/context/CompanyContext";
import { queryKeys } from "@/lib/queryKeys";
import { canOpenPath } from "@/lib/section-access";

interface SectionAccess {
  /** The sections a limited member has. Null for everyone else. */
  limit: readonly MemberSection[] | null;
  loaded: boolean;
  has: (section: MemberSection) => boolean;
  canOpen: (path: string) => boolean;
  /** Like `has`, but false until the limit is known. For deciding whether to fetch. */
  canFetch: (section: MemberSection) => boolean;
}

const SectionAccessContext = createContext<SectionAccess>({
  limit: null, loaded: true, has: () => true, canOpen: () => true, canFetch: () => true,
});

export function sectionLimit(companyId: string | null | undefined, access: CurrentBoardAccess | undefined) {
  if (!access || access.source === "local_implicit" || access.isInstanceAdmin) return null;
  return limitedSections(access.memberships?.find((item) => item.companyId === companyId));
}

/**
 * Shares the signed-in person's section limit with the shell. The server
 * enforces it; this only keeps closed sections out of the way.
 */
export function SectionAccessProvider({ children }: { children: ReactNode }) {
  const { selectedCompanyId } = useCompany();
  const { data, isPending } = useQuery({
    queryKey: queryKeys.access.currentBoardAccess,
    queryFn: () => accessApi.getCurrentBoardAccess(),
    staleTime: 30_000,
  });
  const limit = sectionLimit(selectedCompanyId, data);
  const value = useMemo<SectionAccess>(() => ({
    limit,
    loaded: !isPending,
    has: (section) => !limit || limit.includes(section),
    canOpen: (path) => canOpenPath(limit, path),
    canFetch: (section) => !isPending && (!limit || limit.includes(section)),
  }), [limit, isPending]);
  return <SectionAccessContext.Provider value={value}>{children}</SectionAccessContext.Provider>;
}

export function useSectionAccess() {
  return useContext(SectionAccessContext);
}
