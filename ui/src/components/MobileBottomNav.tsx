import { useSectionAccess } from "@/context/SectionAccessContext";
import { useCoordinatorWorkspaceEnabled } from "@/hooks/useCoordinatorWorkspaceEnabled";
import { useMemo } from "react";
import { useCoordinatorAttentionCount } from "@/hooks/useCoordinatorAttentionCount";
import { NavLink, useLocation } from "@/lib/router";
import {
  House,
  CircleCheck,
  SquarePen,
  Users,
  MessageCircle,
  Inbox,
} from "lucide-react";
import { useCompany } from "../context/CompanyContext";
import { useDialogActions } from "../context/DialogContext";
import { SIDEBAR_SCROLL_RESET_STATE } from "../lib/navigation-scroll";
import { cn } from "../lib/utils";
import { useInboxBadge } from "../hooks/useInboxBadge";
import { useAgentChatEnabled } from "@/hooks/useAgentChatEnabled";
import { useCombinedInboxTasksEnabled } from "@/hooks/useCombinedInboxTasksEnabled";
import { useCachedUnreadChatCount } from "@/hooks/useCachedUnreadChatCount";
import { useCompanyHomePath } from "@/hooks/useCompanyHomePath";
import { useResponsibilitiesEnabled } from "@/hooks/useResponsibilitiesEnabled";
import { Badge } from "@/components/ui/badge";
import { t as i18nT, enOnly } from "@/i18n";

interface MobileBottomNavProps {
  visible: boolean;
}

interface MobileNavLinkItem {
  type: "link";
  to: string;
  label: string;
  icon: typeof House;
  badge?: number;
  ariaLabel?: string;
}

interface MobileNavActionItem {
  type: "action";
  label: string;
  icon: typeof SquarePen;
  onClick: () => void;
}

type MobileNavItem = MobileNavLinkItem | MobileNavActionItem;

function chatTab(unread: number): MobileNavLinkItem {
  return {
    type: "link", to: "/chats", get label() { return i18nT("s.2ced57f125"); }, icon: MessageCircle, badge: unread,
    ariaLabel: unread > 0 ? `Chat, ${unread} unread conversation${enOnly(unread === 1 ? "" : "s")}` : undefined,
  };
}

export function MobileBottomNav({ visible }: MobileBottomNavProps) {
  const location = useLocation();
  const { selectedCompanyId } = useCompany();
  const { openNewIssue } = useDialogActions();
  const { enabled: agentChatEnabled } = useAgentChatEnabled();
  const { enabled: coordinatorWorkspaceEnabled } = useCoordinatorWorkspaceEnabled();
  const unreadChats = useCachedUnreadChatCount(selectedCompanyId);
  const inboxBadge = useInboxBadge(coordinatorWorkspaceEnabled ? null : selectedCompanyId);
  const { enabled: combinedInboxTasksEnabled } = useCombinedInboxTasksEnabled();
  const attentionCount = useCoordinatorAttentionCount(selectedCompanyId, coordinatorWorkspaceEnabled);
  // Home is the company home (Responsibilities when that experiment is on).
  // Coordinator has no Home tab; it gains one only while Responsibilities is home.
  const { path: homePath } = useCompanyHomePath();
  const { enabled: responsibilitiesHome } = useResponsibilitiesEnabled();
  const { has: hasSection, canOpen } = useSectionAccess();

  // PAP-670: with both flags off the bar is the original Home · Tasks · + ·
  // Agents · Inbox. Agent Chat adds Chat in the second slot (Home · Chat · + ·
  // Tasks · Agents). Combined Inbox + Task List drops Inbox as a destination —
  // it is a view inside Tasks, so its unread badge rides on Tasks. The grid
  // tracks the live count, so the bar stays evenly divided in every mix.
  const visibleItems = (all: MobileNavItem[]) =>
    all.filter((item) => item.type === "link" ? canOpen(item.to) : hasSection("tasks"));
  const items = useMemo<MobileNavItem[]>(
    () => visibleItems(coordinatorWorkspaceEnabled ? [
      ...(responsibilitiesHome
        ? [{ type: "link", to: homePath, get label() { return i18nT("s.70f8bb9a8a"); }, icon: House } as MobileNavItem]
        : []),
      chatTab(unreadChats),
      { type: "link", to: "/issues", get label() { return i18nT("s.090ec5f560"); }, icon: CircleCheck },
      { type: "link", to: "/decisions", get label() { return i18nT("s.44caf74675"); }, icon: Inbox, badge: attentionCount },
      { type: "action", get label() { return i18nT("s.17b2b838c5"); }, icon: SquarePen, onClick: () => openNewIssue() },
    ] : !agentChatEnabled && !combinedInboxTasksEnabled ? [
      { type: "link", to: homePath, get label() { return i18nT("s.70f8bb9a8a"); }, icon: House },
      { type: "link", to: "/issues", get label() { return i18nT("s.090ec5f560"); }, icon: CircleCheck },
      { type: "action", get label() { return i18nT("s.cc3dbd47e1"); }, icon: SquarePen, onClick: () => openNewIssue() },
      { type: "link", to: "/agents/all", get label() { return i18nT("s.64acf7e2a7"); }, icon: Users },
      {
        type: "link",
        to: "/inbox",
        get label() { return i18nT("s.44caf74675"); },
        icon: Inbox,
        badge: inboxBadge.inbox,
      },
    ] : [
      { type: "link", to: homePath, get label() { return i18nT("s.70f8bb9a8a"); }, icon: House },
      ...(agentChatEnabled ? [chatTab(unreadChats)] : []),
      { type: "action", get label() { return i18nT("s.cc3dbd47e1"); }, icon: SquarePen, onClick: () => openNewIssue() },
      {
        type: "link",
        to: "/issues",
        get label() { return i18nT("s.090ec5f560"); },
        icon: CircleCheck,
        badge: combinedInboxTasksEnabled ? inboxBadge.inbox : undefined,
      },
      { type: "link", to: "/agents/all", get label() { return i18nT("s.64acf7e2a7"); }, icon: Users },
      ...(!combinedInboxTasksEnabled
        ? [{ type: "link", to: "/inbox", get label() { return i18nT("s.44caf74675"); }, icon: Inbox, badge: inboxBadge.inbox } as MobileNavItem]
        : []),
    ]),
    [hasSection, canOpen, unreadChats, openNewIssue, inboxBadge.inbox, agentChatEnabled, combinedInboxTasksEnabled, coordinatorWorkspaceEnabled, attentionCount, homePath, responsibilitiesHome],
  );

  return (
    <nav
      className={cn(
        "mobile-bottom-nav fixed bottom-0 start-0 end-0 z-30 bg-muted md:hidden pb-(--sz-safe-bottom)",
      )}
      data-visible={visible}
      inert={!visible}
      aria-label={i18nT("s.058f36b25e")}
    >
      <div
        className="grid h-16 px-1"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          if (item.type === "action") {
            const Icon = item.icon;
            const active = /\/issues\/new(?:\/|$)/.test(location.pathname);
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className={cn(
                  "relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-md text-(length:--text-nano) font-medium transition-colors",
                  active
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="h-(--sz-18px) w-(--sz-18px)" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          }

          const Icon = item.icon;
          return (
            <NavLink
              key={item.label}
              to={item.to}
              aria-label={item.ariaLabel}
              state={SIDEBAR_SCROLL_RESET_STATE}
              className={({ isActive }) =>
                cn(
                  "relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-md text-(length:--text-nano) font-medium transition-colors",
                  isActive
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className="relative inline-flex items-center justify-center">
                    <Icon className={cn("h-(--sz-18px) w-(--sz-18px)", isActive && "stroke-(length:--sw-2_3)")} />
                    {item.badge != null && item.badge > 0 && (
                      <Badge
                        variant="ghost"
                        data-slot="mobile-nav-badge"
                        className="pointer-events-none absolute -top-1.5 start-3 min-w-4 bg-primary px-1 py-0.5 text-(length:--text-nano) leading-none tabular-nums text-primary-foreground"
                      >
                        {item.badge > 99 ? "99+" : item.badge}
                      </Badge>
                    )}
                  </span>
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
