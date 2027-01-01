import { z } from "zod";
import {
  AGENT_ICON_NAMES, AGENT_ROLES, ISSUE_PRIORITIES, ISSUE_STATUSES, MANAGEMENT_MCP_ACCESS_LEVELS,
  aiRuntimeConnectionBindingSchema, resolveBudgetIncidentSchema, respondIssueThreadInteractionSchema,
  setAgentAvatarSchema, upsertAgentInstructionsFileSchema, upsertBudgetPolicySchema,
  type ManagementMcpAccess,
} from "@paperclipai/shared";
import { object, rows } from "../public-mcp/contracts.js";
import { agentEffortSettings, readAgentEffort } from "./agent-runtime.js";

/** A company-bound call into the normal REST API, with its authorization, validation and audit. */
export type ManagementApi = (method: "GET" | "POST" | "PATCH" | "PUT", path: string, body?: unknown) => Promise<unknown>;

export interface ManagementToolContext {
  company: { id: string; name: string; issuePrefix: string };
  user: { id: string; name: string | null };
  access: ManagementMcpAccess;
  api: ManagementApi;
}

export interface ManagementTool {
  name: string;
  description: string;
  access: ManagementMcpAccess;
  schema: z.ZodObject;
  destructive?: boolean;
  run: (context: ManagementToolContext, args: never) => Promise<unknown>;
}

/** Keeps each tool's arguments typed by its own schema. */
function tool<Shape extends z.ZodRawShape>(definition: Omit<ManagementTool, "schema" | "run"> & {
  input: Shape;
  run: (context: ManagementToolContext, args: z.infer<z.ZodObject<Shape>>) => Promise<unknown>;
}): ManagementTool {
  const { input, ...rest } = definition;
  return { ...rest, schema: z.object(input).strict() } as ManagementTool;
}

// Path parts are limited to characters that cannot change which route is called.
const reference = z.string().regex(/^[A-Za-z0-9_-]{1,120}$/);
const agentId = z.uuid().describe("Agent id from paperclip_list_agents.");
const taskId = reference.describe("Task id or identifier such as ABC-12, from paperclip_list_tasks or paperclip_inbox.");
const runId = z.uuid().describe("Run id from paperclip_list_runs or paperclip_get_task.");
const limit = (fallback: number, max = 200) => z.number().int().min(1).max(max).default(fallback);
const offset = z.number().int().min(0).default(0);
const isoDate = z.iso.datetime({ offset: true }).or(z.iso.date());

function query(values: Record<string, unknown>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== undefined) params.set(key, String(value));
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** Keeps text whole and only drops empty fields. */
const FULL_TEXT = Number.POSITIVE_INFINITY;

/** Shortens list output so one call cannot fill the caller's context. Detail tools return full text. */
export function compact(value: unknown, maxText = 400): unknown {
  if (typeof value === "string") return value.length > maxText ? `${value.slice(0, maxText)}… [${value.length} characters]` : value;
  if (Array.isArray(value)) return value.map((item) => compact(item, maxText));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== null && item !== undefined)
      .map(([key, item]) => [key, compact(item, maxText)]));
  }
  return value;
}

/** One unavailable section must not hide the rest of a combined read. */
async function section(read: Promise<unknown>) {
  try { return await read; } catch (error) { return { unavailable: error instanceof Error ? error.message : "Could not load" }; }
}

async function sections(reads: Record<string, Promise<unknown>>) {
  const entries = await Promise.all(Object.entries(reads).map(async ([key, read]) => [key, await section(read)] as const));
  return Object.fromEntries(entries);
}

const COST_REPORTS = {
  summary: "summary", by_agent: "by-agent", by_agent_model: "by-agent-model", by_provider: "by-provider", by_biller: "by-biller",
  by_project: "by-project", by_user: "by-user", window_spend: "window-spend", quota_windows: "quota-windows", subscriptions: "subscriptions",
} as const;
const COST_REPORT_NAMES = Object.keys(COST_REPORTS) as [keyof typeof COST_REPORTS, ...(keyof typeof COST_REPORTS)[]];

const overview: ManagementTool[] = [
  tool({
    name: "paperclip_whoami", access: "read", input: {},
    description: "Show the connected organization, the person this token acts as, and the token's access level. Call this first.",
    run: async (c) => ({ organization: c.company, actingAs: c.user, access: c.access, accessLevels: MANAGEMENT_MCP_ACCESS_LEVELS }),
  }),
  tool({
    name: "paperclip_dashboard", access: "read", input: {},
    description: "Get the organization overview: agents, tasks, spend, budget use and pending approvals.",
    run: async (c) => c.api("GET", `/companies/${c.company.id}/dashboard`),
  }),
  tool({
    name: "paperclip_list_people", access: "read", input: {},
    description: "List the people in the organization. Use a userId to assign a task to a person.",
    run: async (c) => compact(await c.api("GET", `/companies/${c.company.id}/user-directory`)),
  }),
  tool({
    name: "paperclip_list_projects", access: "read", input: {},
    description: "List projects with their ids and status.",
    run: async (c) => rows(await c.api("GET", `/companies/${c.company.id}/projects`)).map((value) => {
      const project = object(value);
      return compact({ id: project.id, name: project.name, description: project.description, status: project.status, leadAgentId: project.leadAgentId });
    }),
  }),
  tool({
    name: "paperclip_list_activity", access: "read",
    description: "Review the activity log: who changed what and when. Filter by agent or by one entity.",
    input: { agentId: agentId.optional(), entityType: reference.optional(), entityId: reference.optional(), limit: limit(50) },
    run: async (c, a) => compact(await c.api("GET", `/companies/${c.company.id}/activity${query(a)}`)),
  }),
];

const TASK_LIST_FIELDS = ["id", "identifier", "title", "status", "priority", "assigneeAgentId", "assigneeUserId", "projectId", "parentId",
  "isUnreadForMe", "lastActivityAt", "createdAt", "updatedAt", "completedAt"];
const taskRow = (value: unknown) => {
  const task = object(value);
  return compact(Object.fromEntries(TASK_LIST_FIELDS.map((key) => [key, task[key]])));
};
const RUN_LIST_FIELDS = ["id", "agentId", "agentName", "issueId", "status", "invocationSource", "triggerDetail", "startedAt", "finishedAt", "createdAt",
  "error", "errorCode", "usageJson", "livenessState", "livenessReason", "continuationAttempt", "retryOfRunId"];
const runRow = (value: unknown) => {
  const run = object(value);
  return compact({ ...Object.fromEntries(RUN_LIST_FIELDS.map((key) => [key, run[key]])), taskId: run.issueId ?? object(run.contextSnapshot).issueId });
};

const tasks: ManagementTool[] = [
  tool({
    name: "paperclip_list_tasks", access: "read",
    description: "List or search tasks and read their current status. Filter by status, agent, person, project or parent.",
    input: {
      query: z.string().max(300).optional(),
      status: z.array(z.enum(ISSUE_STATUSES)).min(1).optional(),
      assigneeAgentId: agentId.optional(), assigneeUserId: z.string().min(1).max(200).optional(),
      projectId: z.uuid().optional(), parentId: z.uuid().optional(), limit: limit(50), offset,
    },
    run: async (c, { query: q, status, ...filters }) => rows(await c.api("GET",
      `/companies/${c.company.id}/issues${query({ ...filters, q, status: status?.join(",") })}`)).map(taskRow),
  }),
  tool({
    name: "paperclip_get_task", access: "read", input: { taskId },
    description: "Read one task in full: description, recent comments, questions waiting for an answer, documents, recent runs and cost.",
    run: async (c, { taskId: id }) => {
      const task = compact(await c.api("GET", `/issues/${id}`), FULL_TEXT);
      return { task, ...await sections({
        recentComments: c.api("GET", `/issues/${id}/comments?order=desc&limit=20`).then((value) => compact(value, FULL_TEXT)),
        interactions: c.api("GET", `/issues/${id}/interactions`).then((value) => compact(value, FULL_TEXT)),
        documents: c.api("GET", `/issues/${id}/documents`).then((value) => compact(value)),
        recentRuns: c.api("GET", `/issues/${id}/runs`).then((value) => rows(value).slice(0, 10).map(runRow)),
        cost: c.api("GET", `/issues/${id}/cost-summary`),
      }) };
    },
  }),
  tool({
    name: "paperclip_list_comments", access: "read",
    description: "Read a task's or chat's comments. Pass the last comment id you saw as `after` to follow new replies.",
    input: { taskId, after: z.uuid().optional(), order: z.enum(["asc", "desc"]).default("desc"), limit: limit(30) },
    run: async (c, { taskId: id, ...rest }) => compact(await c.api("GET", `/issues/${id}/comments${query(rest)}`), FULL_TEXT),
  }),
  tool({
    name: "paperclip_get_document", access: "read",
    description: "Read a task document, such as plan or report, by its key.",
    input: { taskId, key: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,99}$/) },
    run: async (c, a) => c.api("GET", `/issues/${a.taskId}/documents/${a.key}`),
  }),
  tool({
    name: "paperclip_create_task", access: "work",
    description: "Create a task. Assigning it to an agent can start a run that spends the agent's budget. Reuse the same requestId if you retry.",
    input: {
      requestId: z.uuid().describe("A new UUID for this task. A retry with the same UUID does not create a second task."),
      title: z.string().trim().min(1).max(240), description: z.string().max(100_000).optional(),
      assigneeAgentId: agentId.optional(), assigneeUserId: z.string().min(1).max(200).optional(),
      projectId: z.uuid().optional(), parentId: z.uuid().optional(),
      priority: z.enum(ISSUE_PRIORITIES).optional(), status: z.enum(ISSUE_STATUSES).default("todo"),
    },
    run: async (c, { requestId, ...task }) => taskRow(await c.api("POST", `/companies/${c.company.id}/issues`,
      { ...task, idempotencyKey: `management-mcp:${c.user.id}:${requestId}` })),
  }),
  tool({
    name: "paperclip_update_task", access: "work", destructive: true,
    description: "Change a task's title, description, status, priority, assignee, project or parent. Reassigning can start a run. Use null to clear a field.",
    input: {
      taskId, title: z.string().trim().min(1).max(240).optional(), description: z.string().max(100_000).nullable().optional(),
      status: z.enum(ISSUE_STATUSES).optional(), priority: z.enum(ISSUE_PRIORITIES).optional(),
      assigneeAgentId: agentId.nullable().optional(), assigneeUserId: z.string().min(1).max(200).nullable().optional(),
      projectId: z.uuid().nullable().optional(), parentId: z.uuid().nullable().optional(),
      comment: z.string().min(1).max(50_000).optional().describe("A comment to add with the change."),
    },
    run: async (c, { taskId: id, ...changes }) => taskRow(await c.api("PATCH", `/issues/${id}`, changes)),
  }),
  tool({
    name: "paperclip_reply_to_task", access: "work",
    description: "Add a comment to a task as the connected person. It can wake the assigned agent. Set interrupt to stop the current run first, or reopen to restart a finished task.",
    input: { taskId, body: z.string().trim().min(1).max(50_000), interrupt: z.boolean().optional(), reopen: z.boolean().optional(),
      requestId: z.uuid().describe("A new UUID for this comment. Reuse it when you retry, so the comment is not added twice.") },
    run: async (c, { taskId: id, requestId, ...comment }) => c.api("POST", `/issues/${id}/comments`, { ...comment, clientRequestId: requestId }),
  }),
  tool({
    name: "paperclip_answer_interaction", access: "work", destructive: true,
    description: "Answer a question or confirmation an agent is waiting on. Read it with paperclip_get_task first. Use `answer` for questions, `accept` or `reject` for confirmations and suggested tasks.",
    input: {
      taskId, interactionId: z.uuid(), action: z.enum(["answer", "accept", "reject"]),
      answers: respondIssueThreadInteractionSchema.shape.answers.optional().describe("Required for `answer`: one entry per question."),
      selectedOptionIds: z.array(z.string().min(1).max(120)).max(200).optional().describe("For `accept` on a checkbox confirmation."),
      selectedClientKeys: z.array(z.string().min(1).max(120)).min(1).max(50).optional().describe("For `accept` on suggested tasks: which ones to create."),
      reason: z.string().trim().max(4000).optional().describe("For `reject`."),
    },
    run: async (c, a) => {
      const base = `/issues/${a.taskId}/interactions/${a.interactionId}`;
      if (a.action === "answer") return c.api("POST", `${base}/respond`, { answers: a.answers ?? [] });
      if (a.action === "reject") return c.api("POST", `${base}/reject`, { reason: a.reason });
      return c.api("POST", `${base}/accept`, { selectedOptionIds: a.selectedOptionIds, selectedClientKeys: a.selectedClientKeys });
    },
  }),
  tool({
    name: "paperclip_retry_task", access: "work",
    description: "Retry a stuck or failed task. The same checks apply as the Retry button in Paperclip.",
    input: { taskId, requestId: z.uuid().describe("A new UUID for this retry. Reuse it if you repeat the call."),
      lastRunId: runId.nullable().describe("The task's latest run, from paperclip_get_task. Null if it never ran.") },
    run: async (c, a) => c.api("POST", `/issues/${a.taskId}/retry`, { idempotencyKey: a.requestId, observedRunId: a.lastRunId }),
  }),
];

const inbox: ManagementTool[] = [
  tool({
    name: "paperclip_inbox", access: "read", input: {},
    description: "Read the connected person's inbox: tasks that involve them, unread state, failed runs and pending approvals.",
    run: async (c) => sections({
      mine: c.api("GET", `/companies/${c.company.id}/inbox/mine`).then((value) => {
        const snapshot = object(value);
        return { tasks: rows(snapshot.issues).map(taskRow), failedRuns: rows(snapshot.failureRuns).map(runRow),
          ...(snapshot.failureError ? { failureError: snapshot.failureError } : {}) };
      }),
      pendingApprovals: c.api("GET", `/companies/${c.company.id}/approvals?status=pending`).then((value) => compact(value)),
    }),
  }),
  tool({
    name: "paperclip_needs_attention", access: "read",
    description: "List what needs a decision from the connected person: questions, reviews, blockers, approvals and alerts.",
    input: { limit: limit(30, 100), cursor: z.string().max(500).optional() },
    run: async (c, a) => compact(await c.api("GET", `/companies/${c.company.id}/attention${query(a)}`)),
  }),
  tool({
    name: "paperclip_update_inbox", access: "work",
    description: "Mark a task as read, or archive it from the connected person's inbox. This does not change the task itself.",
    input: { taskId, action: z.enum(["mark_read", "archive"]) },
    run: async (c, a) => c.api("POST", `/issues/${a.taskId}/${a.action === "archive" ? "inbox-archive" : "read"}`, {}),
  }),
  tool({
    name: "paperclip_list_chats", access: "read", input: {},
    description: "List the connected person's chats with agents.",
    run: async (c) => rows(await c.api("GET", `/companies/${c.company.id}/chats`)).map((value) => {
      const chat = object(value);
      return { ...object(taskRow(chat)), agentId: chat.conversationAgentId, state: chat.conversationState };
    }),
  }),
  tool({
    name: "paperclip_read_chat", access: "read", input: { agentId, limit: limit(30) },
    description: "Read the latest messages in the connected person's chat with one agent.",
    run: async (c, a) => {
      const chat = await c.api("GET", `/companies/${c.company.id}/chats/${a.agentId}`);
      if (!chat) return { chat: null, messages: [] };
      return { chat: taskRow(chat), messages: compact(await c.api("GET", `/issues/${object(chat).id}/comments?order=desc&limit=${a.limit}`), FULL_TEXT) };
    },
  }),
  tool({
    name: "paperclip_send_chat_message", access: "work",
    description: "Send a message to an agent in chat, as the connected person. Opens the chat if there is none. The agent replies later; use paperclip_read_chat to see it.",
    input: { agentId, body: z.string().trim().min(1).max(50_000), requestId: z.uuid().describe("A new UUID for this message. Reuse it when you retry, so the message is not sent twice.") },
    run: async (c, a) => {
      const chat = object(await c.api("POST", `/companies/${c.company.id}/chats/${a.agentId}`, {}));
      return { chatId: chat.id, message: await c.api("POST", `/issues/${chat.id}/comments`, { body: a.body, clientRequestId: a.requestId }) };
    },
  }),
  tool({
    name: "paperclip_get_approval", access: "read", input: { approvalId: z.uuid() },
    description: "Read one approval request with its details and comments.",
    run: async (c, a) => ({ approval: await c.api("GET", `/approvals/${a.approvalId}`), ...await sections({ comments: c.api("GET", `/approvals/${a.approvalId}/comments`) }) }),
  }),
  tool({
    name: "paperclip_decide_approval", access: "manage", destructive: true,
    description: "Approve, reject or ask for changes on an approval request as the connected person. Only do this when that person told you which decision to make.",
    input: { approvalId: z.uuid(), decision: z.enum(["approve", "reject", "request_revision"]), note: z.string().max(4000).optional() },
    run: async (c, a) => c.api("POST", `/approvals/${a.approvalId}/${a.decision.replace("_", "-")}`, { decisionNote: a.note }),
  }),
];

const runs: ManagementTool[] = [
  tool({
    name: "paperclip_list_runs", access: "read",
    description: "List agent runs, newest first, with status, errors and usage. Set live to see only queued and running ones.",
    input: { agentId: agentId.optional(), live: z.boolean().default(false), limit: limit(30), offset },
    run: async (c, a) => {
      const found = a.live
        ? rows(await c.api("GET", `/companies/${c.company.id}/live-runs`)).filter((run) => !a.agentId || object(run).agentId === a.agentId)
        : rows(await c.api("GET", `/companies/${c.company.id}/heartbeat-runs${query({ agentId: a.agentId, limit: a.limit, offset: a.offset, summary: true })}`));
      return found.map(runRow);
    },
  }),
  tool({
    name: "paperclip_get_run", access: "read", input: { runId },
    description: "Read one run in full: status, error, model, usage, result and the tasks it worked on.",
    run: async (c, { runId: id }) => ({ run: compact(await c.api("GET", `/heartbeat-runs/${id}`), 8000),
      ...await sections({ tasks: c.api("GET", `/heartbeat-runs/${id}/issues`).then((value) => rows(value).map(taskRow)) }) }),
  }),
  tool({
    name: "paperclip_get_run_events", access: "read",
    description: "Read a run's events step by step. Pass the last seq you saw as afterSeq to follow a live run.",
    input: { runId, afterSeq: z.number().int().min(0).default(0), limit: limit(100, 500) },
    run: async (c, { runId: id, ...rest }) => compact(await c.api("GET", `/heartbeat-runs/${id}/events${query(rest)}`), 1500),
  }),
  tool({
    name: "paperclip_get_run_log", access: "read",
    description: "Read part of a run's raw log. Continue from the returned offset to read more.",
    input: { runId, offset, limitBytes: z.number().int().min(1000).max(64_000).default(32_000) },
    run: async (c, { runId: id, ...rest }) => c.api("GET", `/heartbeat-runs/${id}/log${query(rest)}`),
  }),
  tool({
    name: "paperclip_cancel_run", access: "manage", destructive: true, input: { runId },
    description: "Stop a queued or running run.",
    run: async (c, { runId: id }) => runRow(await c.api("POST", `/heartbeat-runs/${id}/cancel`, {})),
  }),
  tool({
    name: "paperclip_list_routines", access: "read", input: {},
    description: "List scheduled routines with their agent and schedule.",
    run: async (c) => compact(await c.api("GET", `/companies/${c.company.id}/routines`)),
  }),
  tool({
    name: "paperclip_run_routine", access: "manage", input: { routineId: z.uuid(), requestId: z.uuid().describe("Reuse the same UUID when you retry, so the routine runs once.") },
    description: "Run a routine now.",
    run: async (c, a) => compact(await c.api("POST", `/routines/${a.routineId}/run`, { source: "api", idempotencyKey: a.requestId })),
  }),
];

const money: ManagementTool[] = [
  tool({
    name: "paperclip_get_costs", access: "read",
    description: "Read spend and usage. Amounts ending in Cents are US cents. Without dates, the report covers its default period.",
    input: { report: z.enum(COST_REPORT_NAMES).default("summary"), from: isoDate.optional(), to: isoDate.optional() },
    run: async (c, { report, ...range }) => c.api("GET", `/companies/${c.company.id}/costs/${COST_REPORTS[report]}${query(range)}`),
  }),
  tool({
    name: "paperclip_get_budgets", access: "read", input: {},
    description: "Read all budget limits, how much is used, and open budget incidents that paused work.",
    run: async (c) => c.api("GET", `/companies/${c.company.id}/budgets/overview`),
  }),
  tool({
    name: "paperclip_set_budget", access: "manage", destructive: true,
    description: "Set a monthly budget for the organization, an agent or a project. The amount is in US cents. Zero with isActive false removes the limit.",
    input: {
      scope: z.enum(["company", "agent", "project"]), scopeId: z.uuid().optional().describe("Agent or project id. Omit for the organization."),
      amountCents: upsertBudgetPolicySchema.shape.amount.unwrap(),
      isActive: z.boolean().optional(), hardStopEnabled: z.boolean().optional(), warnPercent: z.number().int().min(1).max(99).optional(),
    },
    run: async (c, { scope, scopeId, amountCents, isActive, ...policy }) => {
      if (scope !== "company" && !scopeId) throw new ManagementToolError("scopeId is required for an agent or project budget.");
      // These routes also keep the limit shown on the agent and organization pages in step.
      if (isActive === undefined && Object.keys(policy).length === 0 && scope !== "project") {
        const path = scope === "company" ? `/companies/${c.company.id}/budgets` : `/agents/${scopeId}/budgets`;
        await c.api("PATCH", path, { budgetMonthlyCents: amountCents });
        return c.api("GET", `/companies/${c.company.id}/budgets/overview`);
      }
      return c.api("POST", `/companies/${c.company.id}/budgets/policies`, {
        scopeType: scope, scopeId: scope === "company" ? c.company.id : scopeId, amount: amountCents, isActive: isActive ?? amountCents > 0, ...policy,
      });
    },
  }),
  tool({
    name: "paperclip_resolve_budget_incident", access: "manage", destructive: true,
    description: "Resolve a budget incident: raise the limit and resume the paused work, or keep it paused.",
    input: { incidentId: z.uuid(), action: resolveBudgetIncidentSchema.shape.action, amountCents: z.number().int().nonnegative().optional(), note: z.string().max(4000).optional() },
    run: async (c, a) => c.api("POST", `/companies/${c.company.id}/budget-incidents/${a.incidentId}/resolve`, { action: a.action, amount: a.amountCents, decisionNote: a.note }),
  }),
];

function agentView(value: unknown) {
  const agent = object(value);
  const config = object(agent.adapterConfig);
  const adapterType = String(agent.adapterType);
  const effort = readAgentEffort(adapterType, config);
  return compact({
    id: agent.id, name: agent.name, title: agent.title, role: agent.role, icon: agent.icon, status: agent.status,
    capabilities: agent.capabilities, reportsTo: agent.reportsTo,
    runtime: {
      adapterType, provider: config.provider, acpxAgent: config.acpxAgent, model: config.model,
      reasoningEffort: effort.current, supportedReasoningEfforts: effort.supported,
      aiConnection: object(agent.runtimeConfig).aiConnection, environmentId: agent.defaultEnvironmentId,
    },
    budgetMonthlyCents: agent.budgetMonthlyCents, spentMonthlyCents: agent.spentMonthlyCents,
    pauseReason: agent.pauseReason, lastHeartbeatAt: agent.lastHeartbeatAt, configurationRevision: agent.configurationRevision,
  }, 4000);
}

const agents: ManagementTool[] = [
  tool({
    name: "paperclip_list_agents", access: "read", input: {},
    description: "List agents with their status, model, tool and budget.",
    run: async (c) => rows(await c.api("GET", `/companies/${c.company.id}/agents`)).map(agentView),
  }),
  tool({
    name: "paperclip_get_agent", access: "read", input: { agentId },
    description: "Read one agent: identity, tool, model, thinking effort, connection, environment, live state and recent configuration changes.",
    run: async (c, { agentId: id }) => {
      const [profile, configuration] = await Promise.all([c.api("GET", `/agents/${id}`), c.api("GET", `/agents/${id}/configuration`)]);
      return { agent: agentView({ ...object(profile), ...object(configuration) }), ...await sections({
        runtimeState: c.api("GET", `/agents/${id}/runtime-state`).then((value) => compact(value)),
        configurationHistory: c.api("GET", `/agents/${id}/config-revisions`).then((value) => rows(value).slice(0, 10).map((item) => {
          const revision = object(item);
          return { id: revision.id, source: revision.source, changedKeys: revision.changedKeys, createdAt: revision.createdAt };
        })),
      }) };
    },
  }),
  tool({
    name: "paperclip_list_runtime_options", access: "read",
    description: "List the tools agents can run with, AI connections with their ids, and environments. Pass adapterType to also list its models. Use this before paperclip_set_agent_runtime.",
    input: { adapterType: reference.optional(), provider: reference.optional(), acpxAgent: reference.optional() },
    run: async (c, a) => sections({
      adapters: c.api("GET", "/adapters").then((value) => compact(value, 200)),
      aiConnections: c.api("GET", `/companies/${c.company.id}/ai-connections`).then((value) => compact(value)),
      environments: c.api("GET", `/companies/${c.company.id}/environments`).then((value) => rows(value).map((item) => {
        const environment = object(item);
        return { id: environment.id, name: environment.name, driver: environment.driver, status: environment.status };
      })),
      ...(a.adapterType ? { models: c.api("GET", `/companies/${c.company.id}/adapters/${a.adapterType}/models${query({ provider: a.provider, acpxAgent: a.acpxAgent })}`) } : {}),
    }),
  }),
  tool({
    name: "paperclip_set_agent_identity", access: "manage", destructive: true,
    description: "Change an agent's identity: name, title, role, icon, capabilities, manager or profile image. Use null to clear a field.",
    input: {
      agentId, name: z.string().trim().min(1).max(200).optional(), title: z.string().trim().max(200).nullable().optional(),
      role: z.enum(AGENT_ROLES).optional(), icon: z.enum(AGENT_ICON_NAMES).nullable().optional(),
      capabilities: z.string().max(20_000).nullable().optional(), reportsTo: agentId.nullable().optional(),
      avatarImageBase64: setAgentAvatarSchema.shape.imageBase64.optional().describe("PNG, JPEG or WebP image as base64. Null removes the image."),
    },
    run: async (c, { agentId: id, avatarImageBase64, ...changes }) => {
      if (Object.keys(changes).length === 0 && avatarImageBase64 === undefined) throw new ManagementToolError("Supply at least one change.");
      if (Object.keys(changes).length > 0) await c.api("PATCH", `/agents/${id}`, changes);
      if (avatarImageBase64 !== undefined) await c.api("PUT", `/companies/${c.company.id}/agents/${id}/avatar`, { imageBase64: avatarImageBase64 });
      return agentView(await c.api("GET", `/agents/${id}`));
    },
  }),
  tool({
    name: "paperclip_set_agent_runtime", access: "manage", destructive: true,
    description: "Change how an agent runs: tool (adapterType), model, thinking effort, AI connection or environment. Only the fields you pass change. Applies from the next run.",
    input: {
      agentId, adapterType: reference.optional().describe("From paperclip_list_runtime_options. Changing it usually needs a new model and aiConnection too."),
      provider: reference.optional().describe("For adapterType paperclip_runner: codex, opencode or acpx."),
      acpxAgent: reference.optional().describe("For provider acpx: for example claude or grok."),
      model: z.string().trim().min(1).max(256).optional(),
      reasoningEffort: z.string().trim().min(1).max(32).nullable().optional().describe("A value from supportedReasoningEfforts in paperclip_get_agent. Null uses the default."),
      aiConnection: aiRuntimeConnectionBindingSchema.optional().describe("Which AI account the agent uses. Take the ids from paperclip_list_runtime_options."),
      environmentId: z.uuid().nullable().optional(),
    },
    run: async (c, a) => {
      const current = object(await c.api("GET", `/agents/${a.agentId}/configuration`));
      const adapterType = a.adapterType ?? String(current.adapterType);
      const changingAdapter = adapterType !== current.adapterType;
      const config: Record<string, unknown> = {
        ...(a.provider ? { provider: a.provider } : {}), ...(a.acpxAgent ? { acpxAgent: a.acpxAgent } : {}), ...(a.model ? { model: a.model } : {}),
      };
      const next = { ...(changingAdapter ? {} : object(current.adapterConfig)), ...config };
      const { field, supported } = agentEffortSettings(adapterType, next);
      // A kept effort must still be valid for a newly chosen model.
      const effort = a.reasoningEffort !== undefined ? a.reasoningEffort
        : a.model && !changingAdapter ? readAgentEffort(adapterType, next).current : undefined;
      if (effort && (!field || (supported && !supported.includes(effort)))) {
        throw new ManagementToolError(`Thinking effort "${effort}" is not available for this tool and model. Available: ${supported?.join(", ") || "none"}. Pass reasoningEffort, or null for the default.`);
      }
      if (a.reasoningEffort !== undefined && field) config[field] = a.reasoningEffort ?? "";
      const changes = {
        ...(changingAdapter ? { adapterType } : {}),
        ...(Object.keys(config).length > 0 ? { adapterConfig: config } : {}),
        // This field is replaced as a whole, so keep the agent's other runtime settings.
        ...(a.aiConnection ? { runtimeConfig: { ...object(current.runtimeConfig), aiConnection: a.aiConnection } } : {}),
        ...(a.environmentId !== undefined ? { defaultEnvironmentId: a.environmentId } : {}),
      };
      if (Object.keys(changes).length === 0) throw new ManagementToolError("Supply at least one change.");
      // The revision refuses the change if someone edited the agent after this read.
      await c.api("PATCH", `/agents/${a.agentId}`, { ...changes, expectedConfigurationRevision: current.configurationRevision });
      return agentView(await c.api("GET", `/agents/${a.agentId}/configuration`));
    },
  }),
  tool({
    name: "paperclip_rollback_agent_config", access: "manage", destructive: true, input: { agentId, revisionId: z.uuid() },
    description: "Restore an agent's earlier configuration, using a revision id from paperclip_get_agent.",
    run: async (c, a) => agentView(await c.api("POST", `/agents/${a.agentId}/config-revisions/${a.revisionId}/rollback`, {})),
  }),
  tool({
    name: "paperclip_set_agent_state", access: "manage", destructive: true,
    description: "Pause or resume an agent, clear its error state, or wake it now.",
    input: { agentId, action: z.enum(["pause", "resume", "clear_error", "wake"]), reason: z.string().max(1000).optional().describe("For wake.") },
    run: async (c, a) => a.action === "wake"
      ? compact(await c.api("POST", `/agents/${a.agentId}/wakeup`, { source: "on_demand", triggerDetail: "manual", reason: a.reason }))
      : agentView(await c.api("POST", `/agents/${a.agentId}/${a.action.replace("_", "-")}`, {})),
  }),
  tool({
    name: "paperclip_read_agent_instructions", access: "read", input: { agentId, path: z.string().min(1).max(512).default("AGENTS.md") },
    description: "Read an agent's instruction file with its revision, which an update needs.",
    run: async (c, a) => c.api("GET", `/agents/${a.agentId}/instructions-bundle/file${query({ path: a.path })}`),
  }),
  tool({
    name: "paperclip_write_agent_instructions", access: "manage", destructive: true,
    description: "Replace an agent's instruction file. Read it first and pass its revision.id as baseRevisionId, or its contentHash as baseHash, so a newer edit is not lost. Use a null baseRevisionId for a new file.",
    input: { agentId, path: z.string().min(1).max(512).default("AGENTS.md"), content: upsertAgentInstructionsFileSchema.shape.content,
      baseRevisionId: z.uuid().nullable().optional(), baseHash: z.string().regex(/^[a-f0-9]{64}$/).optional() },
    run: async (c, { agentId: id, ...file }) => {
      if (file.baseRevisionId === undefined && file.baseHash === undefined) throw new ManagementToolError("Read the file first and pass its baseRevisionId or baseHash.");
      return compact(await c.api("PUT", `/agents/${id}/instructions-bundle/file`, file));
    },
  }),
  tool({
    name: "paperclip_set_default_ai_connection", access: "manage", destructive: true, input: { grantId: z.uuid() },
    description: "Choose which of the connected person's own AI accounts agents use by default when they work for that person.",
    run: async (c, a) => c.api("PUT", `/companies/${c.company.id}/ai-connections/default`, a),
  }),
];

/** A problem the caller can fix, safe to return as written. */
export class ManagementToolError extends Error {}

export const managementTools: ManagementTool[] = [...overview, ...tasks, ...inbox, ...runs, ...money, ...agents];

export function toolsForAccess(access: ManagementMcpAccess) {
  const level = MANAGEMENT_MCP_ACCESS_LEVELS.indexOf(access);
  return managementTools.filter((item) => MANAGEMENT_MCP_ACCESS_LEVELS.indexOf(item.access) <= level);
}
