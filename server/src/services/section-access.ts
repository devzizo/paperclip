import type { Request } from "express";
import { and, eq } from "drizzle-orm";
import { issues, type Db } from "@paperclipai/db";
import { limitedSections, SECTION_ACCESS_DENIED_CODE, type MemberSection } from "@paperclipai/shared";
import { forbidden } from "../errors.js";
import { touchedByUserCondition } from "./issue-participation.js";
import { isPersonalDashboardConversation } from "./responsibility-privacy.js";

/**
 * Which sections open a request: "open" for data every signed-in member needs
 * (names, own account), a list when any one of them is enough, and an empty
 * list when only members without a limit may make it.
 */
export type SectionRule = "open" | readonly MemberSection[];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UNLIMITED_ONLY: SectionRule = [];
const WORK: SectionRule = ["tasks", "chats", "inbox", "routines"];

type RuleRow = [path: RegExp, rule: SectionRule, reads?: SectionRule];

// Matched in order against the path below /api. `/C` stands for
// `/companies/<company id>`. The third value replaces the rule for reads.
// A path with no row stays closed to limited members, so a new route has to
// be placed here before they can use it.
const RULES: RuleRow[] = [
  // Membership and credentials that would outlive or escape the limit.
  [/^\/C\/(?:invites|join-requests|openclaw)(?:\/|$)/, UNLIMITED_ONLY],
  [/^\/C\/members(?:\/|$)/, UNLIMITED_ONLY, ["settings"]],
  [/^\/invites\/[^/]+\/revoke$/, UNLIMITED_ONLY],
  [/^\/agents\/[^/]+\/(?:keys|claude-login)(?:\/|$)/, UNLIMITED_ONLY, ["agents"]],

  // The person's own account, and names and icons used on every page.
  [/^\/(?:invites|cli-auth|board-api-keys|board-claim|bootstrap|announcements|sidebar-preferences|workspace-preferences|whoami|openapi\.json|health|dev-server|mcp|cloud|stacks|onboarding|llms|agent-avatars)(?:\/|$)/, "open"],
  [/^\/C\/(?:me|sidebar-preferences|workspace-preferences|resource-memberships|link-previews?)(?:\/|$)/, "open"],
  [/^\/companies(?:\/(?:stats|resolve-default))?$/, UNLIMITED_ONLY, "open"],
  [/^\/C$/, ["settings"], "open"],
  [/^\/C\/(?:user-directory|sidebar-badges|tool-icons|org\.(?:svg|png))$/, UNLIMITED_ONLY, "open"],
  [/^\/C\/cloud-inference(?:\/|$)/, ["settings"], "open"],
  [/^\/C\/agents$/, ["agents"], "open"],
  [/^\/C\/primary-agent\/me$/, "open"],
  [/^\/C\/primary-agent$/, ["agents"], "open"],
  [/^\/instance\/settings(?:\/|$)/, ["settings"], "open"],
  [/^\/plugins\/ui-contributions$/, ["plugins", "settings"], "open"],
  [/^\/adapters(?:\/|$)/, ["settings"], "open"],
  [/^\/assets(?:\/|$)/, UNLIMITED_ONLY, "open"],
  [/^\/C\/assets(?:\/|$)/, ["tasks", "chats", "inbox", "routines", "agents", "settings"]],

  // Shared by several sections.
  [/^\/C\/email\/tasks\/[^/]+$/, WORK],
  [/^\/C\/labels(?:\/|$)/, ["tasks"], ["tasks", "chats", "inbox", "routines"]],
  [/^\/C\/projects$/, ["tasks"], ["tasks", "chats", "inbox", "routines", "agents", "dashboard", "plugins"]],
  [/^\/C\/live-runs$/, ["agents"], ["dashboard", "agents", "tasks", "chats", "inbox", "routines"]],
  [/^\/C\/heartbeat-runs(?:\/|$)/, ["agents"], ["agents", "dashboard", "inbox"]],
  [/^\/(?:heartbeat-runs|workspace-operations)(?:\/|$)/, ["agents", ...WORK], ["agents", "dashboard", ...WORK]],
  [/^\/(?:attachments|work-products)(?:\/|$)/, WORK],
  [/^\/C\/(?:approvals|attention)(?:\/|$)/, ["inbox"], ["inbox", "dashboard"]],
  [/^\/C\/folders(?:\/|$)/, ["tasks", "routines", "agents"]],
  [/^\/C\/(?:activity|budgets|costs)(?:\/|$)/, ["dashboard"], ["dashboard", "agents"]],
  [/^\/C\/skills(?:\/|$)/, ["agents"], ["agents", "tasks", "chats", "routines"]],
  [/^\/C\/environments(?:\/|$)/, ["settings"], ["settings", "agents", "tasks"]],
  [/^\/C\/ai-connections(?:\/|$)/, ["settings", "plugins"], ["settings", "plugins", "agents"]],
  [/^\/C\/secrets(?:\/|$)/, ["settings"], ["settings", "agents", "plugins", "routines"]],
  [/^\/C\/user-secret-definitions(?:\/|$)/, ["settings"], ["settings", "agents"]],
  [/^\/C\/mcp-skills(?:\/|$)/, ["plugins"], ["plugins", "agents"]],

  [/^\/C\/observability$/, ["settings"], ["settings", "dashboard"]],
  [/^\/C\/recent-tasks\/me$/, WORK, ["tasks"]],

  // Inbox
  [/^\/C\/(?:decisions|decision-[a-z-]+)(?:\/|$)/, ["inbox"]],
  // The Tasks page carries the person's own inbox views when the two are combined.
  [/^\/(?:C|companies\/by-prefix\/[^/]+)\/(?:inbox|inbox-dismissals)(?:\/|$)/, ["inbox", "tasks"]],
  [/^\/(?:approvals|decisions|decision-training)(?:\/|$)/, ["inbox"]],

  // Chats
  [/^\/C\/(?:chats|fast-response|voice-[a-z]+)(?:\/|$)/, ["chats"]],
  [/^\/board\/chat(?:\/|$)/, ["chats"]],
  [/^\/agents\/[^/]+\/chat-messages(?:\/|$)/, ["chats"]],

  // Routines
  [/^\/(?:C\/)?(?:routines|routine-triggers|schedules)(?:\/|$)/, ["routines"]],

  // Agents
  [/^\/agents\/[^/]+$/, ["agents"], ["agents", "dashboard", ...WORK]],
  [/^\/agents\/[^/]+\/skills$/, ["agents"], ["agents", "tasks", "chats"]],
  [/^\/agents(?:\/|$)/, ["agents"]],
  [/^\/C\/adapters(?:\/|$)/, ["agents"], ["agents", "tasks", "chats", "routines"]],
  [/^\/C\/(?:agents|agent-[a-z-]+|org|built-in-agents|assigned-work-invariant|provider-traces|managed-agent-profiles|remote-agent-profiles|skill-[a-z-]+|teams|claude-oauth-token-status|setup-token-login-sessions)(?:\/|$)/, ["agents"]],
  [/^\/(?:skills|teams|agent-setup-progress)(?:\/|$)/, ["agents"]],

  // Dashboard
  [/^\/C\/(?:dashboard|accounting|cost-events|finance-events|budget-incidents|timeline|audit|recovery-observability|status-cards|summary-slots|responsibilities|responsibility-[a-z-]+)(?:\/|$)/, ["dashboard"]],
  [/^\/(?:status-cards|responsibilities|responsibility-[a-z-]+)(?:\/|$)/, ["dashboard"]],

  // Tasks
  [/^\/C\/(?:issues|issue-documents|projects|project-[a-z-]+|goals|cases|case-handoffs|artifacts|execution-workspaces|workspace-overview|search|recent-tasks|tasks|workflows|feedback-traces)(?:\/|$)/, ["tasks"]],
  [/^\/(?:projects|goals|cases|execution-workspaces|labels|workflows|feedback-traces|issues)(?:\/|$)/, ["tasks"]],

  // Plugins
  [/^\/C\/(?:tools|chat-endpoints|chat-slack|slack|email|grok-invitations|browser-use-cloud|tailscale-connections|prompt-injection-prevention)(?:\/|$)/, ["plugins"]],
  [/^\/(?:tool-[a-z-]+|tools|chat-endpoints|chat-slack|chat-identity-links|connection-intents|slack|email)(?:\/|$)/, ["plugins"]],
  [/^\/plugins(?:\/|$)/, ["plugins", "settings"]],

  // Settings
  [/^\/C\/(?:archive|branding|logo|secret-[a-z-]+|skill-policy|management-mcp|workload-identity|ai-connection-pools|exports?|users)(?:\/|$)/, ["settings"]],
  [/^\/(?:secrets|secret-provider-configs|environments|environment-[a-z-]+|instance)(?:\/|$)/, ["settings"]],
];

const isRead = (method: string) => ["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase());

/** Splits `/companies/<id>/x` into its company and the `/C/x` form the rules use. */
function normalizePath(path: string) {
  const match = /^\/companies\/([^/]+)(\/.*)?$/.exec(path);
  return match && UUID.test(match[1]!)
    ? { companyId: match[1]!.toLowerCase(), path: `/C${match[2] ?? ""}` }
    : { companyId: null, path };
}

export function sectionRuleFor(method: string, rawPath: string): SectionRule {
  const { path } = normalizePath(rawPath);
  const row = RULES.find(([pattern]) => pattern.test(path));
  if (!row) return UNLIMITED_ONLY;
  return isRead(method) && row[2] ? row[2] : row[1];
}

function membershipsFor(req: Request) {
  const { actor } = req;
  if (actor.type !== "board" || actor.source === "local_implicit" || actor.isInstanceAdmin) return [];
  return actor.memberships ?? [];
}

/** The sections this person is limited to in the company, or null when there is no limit. */
export function actorSectionLimit(req: Request, companyId: string) {
  return limitedSections(membershipsFor(req).find((item) => item.companyId === companyId));
}

/** Whether the person has the section. True for anyone who is not limited. */
export function actorHasSection(req: Request, companyId: string, section: MemberSection) {
  const limit = actorSectionLimit(req, companyId);
  return !limit || limit.includes(section);
}

function denied() {
  return forbidden("Your access does not include this section", { code: SECTION_ACCESS_DENIED_CODE });
}

/** Refuses a limited member whose sections do not open the current request. */
export function assertSectionRequirement(req: Request, companyId: string) {
  if (!sectionRequirementMet(req, companyId)) throw denied();
}

export function sectionRequirementMet(req: Request, companyId: string) {
  const required = req.sectionRequirement;
  const limit = required ? actorSectionLimit(req, companyId) : null;
  return !limit || required!.some((section) => limit.includes(section));
}

const taskFields = {
  id: issues.id,
  companyId: issues.companyId,
  originKind: issues.originKind,
  conversationAgentId: issues.conversationAgentId,
};
type TaskRow = { id: string; companyId: string; originKind: string; conversationAgentId: string | null };

/** A task opens from the section it belongs to, and from Inbox when the person takes part in it. */
async function canOpenTask(db: Db, req: Request, task: TaskRow) {
  const limit = actorSectionLimit(req, task.companyId);
  if (!limit) return true;
  const isChat = task.conversationAgentId !== null || isPersonalDashboardConversation(task.originKind);
  if (limit.includes(isChat ? "chats" : "tasks")) return true;
  if (task.originKind.startsWith("responsibility_") && limit.includes("dashboard")) return true;
  if (!isChat && task.originKind === "routine_execution" && limit.includes("routines")) return true;
  if (isChat || !limit.includes("inbox") || !req.actor.userId) return false;
  const rows = await db.select({ id: issues.id }).from(issues).where(and(
    eq(issues.id, task.id),
    touchedByUserCondition(task.companyId, req.actor.userId, undefined, { scopedIssueIds: [task.id] }),
  )).limit(1);
  return rows.length > 0;
}

async function findTask(db: Db, companyIds: string[], ref: string): Promise<TaskRow | null> {
  const match = UUID.test(ref) ? eq(issues.id, ref) : eq(issues.identifier, ref.toUpperCase());
  const rows = await db.select(taskFields).from(issues).where(match);
  return rows.find((row) => companyIds.includes(row.companyId)) ?? null;
}

/** The task refs named by a request, or null when it does not address specific tasks. */
function taskRefs(path: string, query: Request["query"]): string[] | null {
  if (path === "/C/issues/chat-bootstrap") {
    return typeof query.ids === "string" ? query.ids.split(",").map((id) => id.trim()).filter(Boolean) : [];
  }
  const match = /^\/(?:C\/)?issues\/([^/]+)/.exec(path);
  if (!match) return null;
  let ref: string;
  try { ref = decodeURIComponent(match[1]!); } catch { return null; }
  return UUID.test(ref) || /^[a-z][a-z0-9]*-\d+$/i.test(ref) ? [ref] : null;
}

/** Sections whose pages read a narrow part of the task list: the person's own tasks, or one routine's runs. */
function taskListSections(req: Request, path: string): MemberSection[] {
  if (path !== "/C/issues" || !isRead(req.method)) return [];
  const { touchedByUserId, assigneeUserId, originKind, originId } = req.query;
  const isSelf = (value: unknown) => value === "me" || (typeof value === "string" && value === req.actor.userId);
  return [
    ...(isSelf(touchedByUserId) || isSelf(assigneeUserId) ? ["inbox" as const] : []),
    ...(originKind === "routine_execution" && typeof originId === "string" ? ["routines" as const] : []),
  ];
}

/**
 * The one check behind every API route. A member without a limit passes
 * untouched and costs no query.
 */
export async function enforceSectionAccess(db: Db, req: Request, rawPath: string) {
  const memberships = membershipsFor(req);
  if (!memberships.some((item) => limitedSections(item))) return;
  const { companyId, path } = normalizePath(rawPath.length > 1 ? rawPath.replace(/\/+$/, "") : rawPath);

  const refs = taskRefs(path, req.query);
  if (refs) {
    const companyIds = companyId ? [companyId] : memberships.map((item) => item.companyId);
    for (const ref of refs) {
      const task = await findTask(db, companyIds, ref);
      // A missing task falls through to the route's own not-found answer.
      if (task && !(await canOpenTask(db, req, task))) throw denied();
    }
    return;
  }

  // The tasks created from a task open with it.
  const parentId = path === "/C/issues" && isRead(req.method)
    ? [req.query.descendantOf, req.query.createdFromIssueId].find((value) => typeof value === "string") : undefined;
  if (companyId && typeof parentId === "string") {
    const parent = await findTask(db, [companyId], parentId);
    if (parent && await canOpenTask(db, req, parent)) return;
  }

  const rule = sectionRuleFor(req.method, rawPath);
  if (rule === "open") return;
  const required = [...rule, ...taskListSections(req, path)];
  req.sectionRequirement = required;
  if (companyId) return assertSectionRequirement(req, companyId);
  // Without a company in the path, stop here only when no membership could
  // pass. The route's company check then decides for the actual company.
  if (!memberships.some((item) => sectionRequirementMet(req, item.companyId))) throw denied();
}
