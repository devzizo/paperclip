import type { MemberSection } from "@paperclipai/shared";

// The first part of a board path, and the sections that open it. Paths with no
// entry belong to no section, such as the person's own profile.
const SECTIONS_BY_PAGE: Record<string, readonly MemberSection[]> = {
  ...pages(["dashboard", "responsibilities", "activity", "costs", "timeline", "audit", "runs", "budgets", "status", "status-cards"], ["dashboard"]),
  ...pages(["inbox", "decisions", "approvals"], ["inbox"]),
  ...pages(["chats", "board-chat"], ["chats"]),
  ...pages(["issues", "tasks", "search", "projects", "goals", "cases", "artifacts", "workspaces", "execution-workspaces"], ["tasks"]),
  ...pages(["routines"], ["routines"]),
  ...pages(["agents", "skills", "org", "teams"], ["agents"]),
  ...pages(["apps", "tools"], ["plugins"]),
  ...pages(["plugins"], ["plugins", "settings"]),
  ...pages(["company", "settings", "instance"], ["settings"]),
};

function pages(names: string[], sections: readonly MemberSection[]) {
  return Object.fromEntries(names.map((name) => [name, sections]));
}

const PROFILE_PATH = "/company/settings/instance/profile";

/** The sections that open a company-relative path. Null when every member may open it. */
export function sectionsForPath(path: string): readonly MemberSection[] | null {
  const pathname = path.split(/[?#]/)[0]!.replace(/\/+$/, "");
  if (pathname === PROFILE_PATH) return null;
  const [page = "", item] = pathname.split("/").filter(Boolean);
  // Inbox, chats, routines and the dashboard all link to single tasks. The
  // server decides whether this one is theirs.
  if (page === "issues" && item) return ["tasks", "inbox", "chats", "routines", "dashboard"];
  return Object.hasOwn(SECTIONS_BY_PAGE, page) ? SECTIONS_BY_PAGE[page]! : null;
}

/** `limit` is null for people who reach every section. */
export function canOpenPath(limit: readonly MemberSection[] | null, path: string) {
  const sections = limit ? sectionsForPath(path) : null;
  return !sections || sections.some((section) => limit!.includes(section));
}

const SECTION_HOMES: Array<[MemberSection, string]> = [
  ["dashboard", "/dashboard"],
  ["inbox", "/inbox"],
  ["chats", "/chats"],
  ["tasks", "/issues"],
  ["routines", "/routines"],
  ["agents", "/agents"],
  ["plugins", "/apps"],
  ["settings", "/company/settings"],
];

/** Where a limited member lands. */
export function firstOpenPath(limit: readonly MemberSection[]) {
  return SECTION_HOMES.find(([section]) => limit.includes(section))?.[1] ?? PROFILE_PATH;
}
