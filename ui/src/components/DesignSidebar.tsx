import type { Issue } from "@paperclipai/shared";
import { Boxes, CircleCheck, CirclePlus, FolderOpen, History, LayoutDashboard, MessageCircle, Package, Repeat, Search, Unplug, Users } from "lucide-react";
import { useCompany } from "@/context/CompanyContext";
import { SidebarAccountMenu } from "./SidebarAccountMenu";
import { SidebarConnectApps } from "./SidebarConnectApps";
import { SidebarCompanyMenu } from "./SidebarCompanyMenu";
import { SidebarNavItem } from "./SidebarNavItem";
import { SidebarSection } from "./SidebarSection";
import { RecentTaskNavItem, recentTaskPathRef } from "./RecentTaskNavItem";
import { TruncatedTextMarqueeProvider } from "./TruncatedText";
import { Button } from "./ui/button";
import { FlyoutAppearanceProvider } from "./ui/flyout";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";
import { useScrollbarWhileScrolling } from "./side-panel/use-scrollbar-while-scrolling";
import { PaperclipMark } from "./PaperclipLockup";
import { t as i18nT } from "@/i18n";

export type DesignSidebarRecentTask = Pick<Issue, "id" | "companyId" | "identifier" | "title">;

/** Shared staged sidebar. The caller supplies company-scoped recent tasks and actions. */
export function DesignSidebar({ onNewTask, recentTasks = [], open = true }: { onNewTask: () => void; recentTasks?: readonly DesignSidebarRecentTask[]; open?: boolean }) {
  const { selectedCompany } = useCompany();
  const root = `/${selectedCompany?.issuePrefix ?? "PAP"}`;
  const companyRecentTasks = recentTasks.filter(task => task.companyId === selectedCompany?.id);
  const handleRecentScroll = useScrollbarWhileScrolling();
  return (
    <FlyoutAppearanceProvider><TruncatedTextMarqueeProvider>
      <div className="design-sidebar">
        <div className="design-sidebar-brand">
          <PaperclipMark decorative className="design-sidebar-logo size-7 shrink-0 text-primary" />
          <SidebarCompanyMenu showChevron={false} />
          <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon-sm" className="design-sidebar-search" aria-label={i18nT("s.a2b8a1663d")} onClick={() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true, cancelable: true }))}><Search aria-hidden /></Button></TooltipTrigger><TooltipContent side="right">{i18nT("s.d21c471729")}</TooltipContent></Tooltip>
        </div>
        <nav className="design-sidebar-navigation" aria-label={i18nT("s.efd197f3fc")}>
          <div className="design-sidebar-primary">
            <Button variant="ghost" className="design-sidebar-new-task" onClick={onNewTask}><CirclePlus aria-hidden />{i18nT("s.cc3dbd47e1")}</Button>
            <SidebarNavItem className="design-sidebar-item" to={`${root}/dashboard`} label={i18nT("s.d87f47b47e")} icon={LayoutDashboard} />
            <SidebarNavItem className="design-sidebar-item" to={`${root}/chats`} label={i18nT("s.2ced57f125")} icon={MessageCircle} />
          </div>
          <SidebarSection label={i18nT("s.00040bab8a")}>
            <SidebarNavItem className="design-sidebar-item" to={`${root}/issues`} label={i18nT("s.090ec5f560")} icon={CircleCheck} />
            <SidebarNavItem className="design-sidebar-item" to={`${root}/projects`} label={i18nT("s.53e890d5f0")} icon={FolderOpen} />
            <SidebarNavItem className="design-sidebar-item" to={`${root}/routines`} label={i18nT("s.a445e5ad1f")} icon={Repeat} />
            <SidebarNavItem className="design-sidebar-item" to={`${root}/artifacts`} label={i18nT("s.a5b79f5961")} icon={Package} />
          </SidebarSection>
          <SidebarSection label={i18nT("s.972f71cfcc")}>
            <SidebarNavItem className="design-sidebar-item" to={`${root}/agents`} label={i18nT("s.64acf7e2a7")} icon={Users} />
            <SidebarNavItem className="design-sidebar-item" to={`${root}/skills`} label={i18nT("s.e09212c7d3")} icon={Boxes} />
            <SidebarNavItem className="design-sidebar-item" to={`${root}/apps`} label={i18nT("s.ab2e26dd8b")} icon={Unplug} />
            <SidebarNavItem className="design-sidebar-item" to={`${root}/activity`} label={i18nT("s.fa1703dd78")} icon={History} />
          </SidebarSection>
          {companyRecentTasks.length > 0 ? <div className="design-sidebar-recents">
            <SidebarSection label={i18nT("s.b91b9398f9")}>
              <div onScroll={handleRecentScroll} className="design-sidebar-recent-list scrollbar-while-scrolling" role="region" aria-label={i18nT("s.21bcad1428")} tabIndex={0}>
              {companyRecentTasks.map(issue => <RecentTaskNavItem key={issue.id} task={issue} className="design-sidebar-item" to={`${root}/issues/${recentTaskPathRef(issue)}`} label={issue.title} />)}
              </div>
            </SidebarSection>
          </div> : null}
        </nav>
        <SidebarConnectApps paused={!open} />
        <div className="design-sidebar-account"><SidebarAccountMenu /></div>
      </div>
    </TruncatedTextMarqueeProvider></FlyoutAppearanceProvider>
  );
}
