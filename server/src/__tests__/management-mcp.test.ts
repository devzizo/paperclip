import { randomUUID } from "node:crypto";
import express, { type Request } from "express";
import request from "supertest";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  activityLog, agents, applyPendingMigrations, authUsers, companies, companyMemberships, createDb,
  instanceUserRoles, managementMcpTokens, principalPermissionGrants,
} from "@paperclipai/db";
import { managementMcpPathSchema, type ManagementMcpAccess } from "@paperclipai/shared";
import { boardMutationGuard } from "../middleware/board-mutation-guard.js";
import { errorHandler } from "../middleware/index.js";
import { agentRoutes } from "../routes/agents.js";
import { issueRoutes } from "../routes/issues.js";
import { managementMcpRoutes, managementMcpSettingsRoutes } from "../routes/management-mcp.js";
import { managementMcpAccessService } from "../services/management-mcp/access.js";
import { managementTools } from "../services/management-mcp/tools.js";
import { createMcpApiDispatch } from "../services/public-mcp/capabilities.js";
import { createLocalDiskStorageProvider } from "../storage/local-disk-provider.js";
import { createStorageService } from "../storage/service.js";
import { getEmbeddedPostgresTestSupport, startEmbeddedPostgresTestDatabase } from "./helpers/embedded-postgres.js";
import { resolveExternalTestDatabaseUrl } from "./helpers/external-test-database.js";

const externalUrl = resolveExternalTestDatabaseUrl("PAPERCLIP_MANAGEMENT_MCP_TEST_DATABASE_URL");
const support = externalUrl ? { supported: true, reason: undefined } : await getEmbeddedPostgresTestSupport();
if (!support.supported) console.warn(`Management MCP database checks unavailable: ${support.reason}`);

describe("management MCP address", () => {
  it("accepts short paths ending in /mcp and refuses paths the app already uses", () => {
    expect(managementMcpPathSchema.parse(" Ops/Mcp/ ")).toBe("/ops/mcp");
    for (const path of ["/mcp", "/api/mcp", "/mcp/mcp", "/assets/mcp", "/mng", "/a/b/c/d/mcp", "/../mcp", "/mng/mcp?x=1"]) {
      expect(managementMcpPathSchema.safeParse(path).success, path).toBe(false);
    }
  });
  it("gives every tool a unique name and a description", () => {
    expect(new Set(managementTools.map((tool) => tool.name)).size).toBe(managementTools.length);
    for (const tool of managementTools) expect(tool.description.length, tool.name).toBeGreaterThan(10);
  });
});

describe.skipIf(!support.supported)("management MCP", () => {
  let temp: Awaited<ReturnType<typeof startEmbeddedPostgresTestDatabase>> | undefined;
  let db: ReturnType<typeof createDb>;
  let app: express.Express;
  let companyId: string; let otherCompanyId: string;
  let owner: string; let member: string;
  // The signed-in person for settings requests. Tool calls carry only their token.
  let session: Request["actor"];

  beforeAll(async () => {
    if (externalUrl) await applyPendingMigrations(externalUrl);
    else temp = await startEmbeddedPostgresTestDatabase("paperclip-management-mcp-");
    db = createDb(externalUrl ?? temp!.connectionString);
    const api = express.Router();
    api.use(boardMutationGuard());
    api.use(managementMcpSettingsRoutes(db));
    api.use(issueRoutes(db, createStorageService(createLocalDiskStorageProvider("/tmp/paperclip-management-mcp-unused-storage"))));
    api.use(agentRoutes(db));
    app = express();
    app.use(express.json());
    app.use(managementMcpRoutes(db, createMcpApiDispatch(api, app.locals, { exposeErrors: true })));
    app.use("/api", (req, _res, next) => { req.actor = session; next(); }, api);
    app.use(errorHandler);
  }, 90_000);
  afterAll(async () => { await db?.$client.end({ timeout: 1 }); await temp?.cleanup(); });

  const signIn = (userId: string, role: "owner" | "member") => {
    session = { type: "board", source: "session", userId, companyIds: [companyId], isInstanceAdmin: false,
      memberships: [{ companyId, membershipRole: role, status: "active" }] };
  };

  beforeEach(async () => {
    [companyId, otherCompanyId, owner, member] = [randomUUID(), randomUUID(), `owner-${randomUUID()}`, `member-${randomUUID()}`];
    const now = new Date();
    await db.insert(companies).values([companyId, otherCompanyId].map((id) => ({
      id, name: "Co", issuePrefix: `M${id.replace(/[^a-z]/g, "").slice(0, 3).toUpperCase()}${id.slice(0, 4).toUpperCase()}`, requireBoardApprovalForNewAgents: false,
    })));
    await db.insert(authUsers).values([owner, member].map((id) => ({ id, name: id.split("-")[0]!, email: `${id}@example.com`, emailVerified: true, createdAt: now, updatedAt: now })));
    await db.insert(companyMemberships).values([
      { companyId, principalType: "user", principalId: owner, status: "active", membershipRole: "owner" },
      { companyId, principalType: "user", principalId: member, status: "active", membershipRole: "member" },
      { companyId: otherCompanyId, principalType: "user", principalId: owner, status: "active", membershipRole: "owner" },
    ]);
    signIn(owner, "owner");
  });

  const settings = () => `/api/companies/${companyId}/management-mcp`;
  const browser = (test: request.Test) => test.set("Host", "paperclip.example").set("Origin", "http://paperclip.example");
  const createToken = async (access: ManagementMcpAccess, input: Record<string, unknown> = {}) => {
    const response = await browser(request(app).post(`${settings()}/tokens`)).send({ name: "Claude", access, expiresInDays: 30, ...input });
    expect(response.status, response.text).toBe(201);
    return response.body as { id: string; token: string; hint: string };
  };
  const rpc = (token: string | null, method: string, params: unknown = {}, path = "/mng/mcp") => {
    const call = request(app).post(path).set("Accept", "application/json, text/event-stream");
    if (token) call.set("Authorization", `Bearer ${token}`);
    return call.send({ jsonrpc: "2.0", id: 1, method, params });
  };
  const callTool = async (token: string, name: string, args: unknown = {}) => {
    const { result } = (await rpc(token, "tools/call", { name, arguments: args })).body;
    const text = result.content[0].text as string;
    return { failed: result.isError === true, text, json: () => JSON.parse(text) };
  };
  const addAgent = async (company = companyId, values: Partial<typeof agents.$inferInsert> = {}) => {
    const [agent] = await db.insert(agents).values({
      companyId: company, name: "Ops", role: "general", adapterType: "claude_local", status: "paused",
      adapterConfig: { model: "claude-sonnet-5" }, runtimeConfig: { heartbeat: { enabled: false } }, ...values,
    }).returning();
    return agent!;
  };

  it("shows a token once and stores only its hash", async () => {
    const created = await createToken("read");
    expect(created.token).toMatch(/^pcp_mng_/);
    const [stored] = await db.select().from(managementMcpTokens).where(eq(managementMcpTokens.id, created.id));
    expect(JSON.stringify(stored)).not.toContain(created.token);
    const listed = await request(app).get(settings());
    expect(listed.body).toMatchObject({ path: "/mng/mcp", canEditPath: true, tokens: [{ id: created.id, hint: created.token.slice(-4), isOwn: true }] });
    expect(listed.text).not.toContain(created.token);
    const audit = await db.select().from(activityLog).where(and(eq(activityLog.companyId, companyId), eq(activityLog.action, "management_mcp.token_created")));
    expect(audit).toHaveLength(1);
    expect(JSON.stringify(audit)).not.toContain(created.token);
  });

  it("requires a valid token, and stops a replaced, deleted or expired one", async () => {
    expect((await rpc(null, "tools/list")).status).toBe(401);
    expect((await rpc("pcp_mng_wrong", "tools/list")).status).toBe(401);
    const first = await createToken("read");
    expect((await rpc(first.token, "tools/list")).status).toBe(200);
    const second = (await browser(request(app).post(`${settings()}/tokens/${first.id}/rotate`)).send({})).body;
    expect((await rpc(first.token, "tools/list")).status).toBe(401);
    expect((await rpc(second.token, "tools/list")).status).toBe(200);
    expect((await browser(request(app).delete(`${settings()}/tokens/${first.id}`))).status).toBe(200);
    expect((await rpc(second.token, "tools/list")).status).toBe(401);
    const expired = await createToken("read");
    await db.update(managementMcpTokens).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(managementMcpTokens.id, expired.id));
    expect((await rpc(expired.token, "tools/list")).status).toBe(401);
  });

  it("follows the creator's membership and never carries instance administration", async () => {
    await db.insert(instanceUserRoles).values({ userId: owner, role: "instance_admin" });
    const { token } = await createToken("manage");
    expect((await managementMcpAccessService(db).authenticate(token))?.actor)
      .toMatchObject({ isInstanceAdmin: false, ignoreInstanceAdmin: true, keyCompanyId: companyId, companyIds: [companyId] });
    await db.update(companyMemberships).set({ status: "inactive" }).where(and(eq(companyMemberships.companyId, companyId), eq(companyMemberships.principalId, owner)));
    expect((await rpc(token, "tools/list")).status).toBe(401);
  });

  it("limits tools by access level, and applies a changed level at once", async () => {
    const { id, token } = await createToken("read");
    const names = async () => ((await rpc(token, "tools/list")).body.result.tools as Array<{ name: string }>).map((tool) => tool.name);
    expect(await names()).not.toContain("paperclip_create_task");
    const input = { requestId: randomUUID(), title: "Check costs" };
    expect(await callTool(token, "paperclip_create_task", input)).toMatchObject({ failed: true, text: expect.stringContaining('needs "work"') });
    await browser(request(app).patch(`${settings()}/tokens/${id}`)).send({ access: "work" });
    expect(await names()).toContain("paperclip_create_task");
    expect(await names()).not.toContain("paperclip_set_agent_runtime");
    const task = await callTool(token, "paperclip_create_task", input);
    expect(task.failed, task.text).toBe(false);
    // The same request id never creates a second task.
    expect((await callTool(token, "paperclip_create_task", input)).json().id).toBe(task.json().id);
    const reply = await callTool(token, "paperclip_reply_to_task", { taskId: task.json().identifier, body: "On it", requestId: randomUUID() });
    expect(reply.failed, reply.text).toBe(false);
    expect((await callTool(token, "paperclip_list_comments", { taskId: task.json().id })).text).toContain("On it");
  });

  it("cannot reach another organization, even when its creator can", async () => {
    const { token } = await createToken("manage");
    const foreign = await addAgent(otherCompanyId);
    expect((await callTool(token, "paperclip_get_agent", { agentId: foreign.id })).failed).toBe(true);
    expect((await callTool(token, "paperclip_set_agent_identity", { agentId: foreign.id, name: "Taken" })).failed).toBe(true);
    expect((await db.select().from(agents).where(eq(agents.id, foreign.id)))[0]!.name).toBe("Ops");
  });

  it("changes an agent's identity, model and thinking effort, and keeps its other settings", async () => {
    const { token } = await createToken("manage");
    const agent = await addAgent();
    const stored = async () => (await db.select().from(agents).where(eq(agents.id, agent.id)))[0]!;
    // Full token access adds nothing to what its creator may do.
    expect(await callTool(token, "paperclip_set_agent_identity", { agentId: agent.id, name: "No" }))
      .toMatchObject({ failed: true, text: expect.stringContaining("agents:configure") });
    await db.insert(principalPermissionGrants).values({ companyId, principalType: "user", principalId: owner, permissionKey: "agents:configure" });
    const named = await callTool(token, "paperclip_set_agent_identity", { agentId: agent.id, name: "سارة", title: "Operations" });
    expect(named.failed, named.text).toBe(false);
    const changed = await callTool(token, "paperclip_set_agent_runtime", { agentId: agent.id, model: "claude-opus-5", reasoningEffort: "high" });
    expect(changed.failed, changed.text).toBe(false);
    expect(await stored()).toMatchObject({
      name: "سارة", title: "Operations", adapterConfig: { model: "claude-opus-5", effort: "high" }, runtimeConfig: { heartbeat: { enabled: false } },
    });
    expect(await callTool(token, "paperclip_set_agent_runtime", { agentId: agent.id, reasoningEffort: "enormous" }))
      .toMatchObject({ failed: true, text: expect.stringContaining("not available") });
    expect((await stored()).adapterConfig).toMatchObject({ effort: "high" });
  });

  it("moves the address, and lets only owners and admins move it", async () => {
    const { token } = await createToken("read");
    expect((await browser(request(app).patch(settings())).send({ path: "/api/mcp" })).status).toBe(400);
    expect((await browser(request(app).patch(settings())).send({ path: "/ops/mcp" })).body).toEqual({ path: "/ops/mcp" });
    expect((await rpc(token, "tools/list")).status).toBe(404);
    expect((await rpc(token, "tools/list", {}, "/ops/mcp")).status).toBe(200);
    signIn(member, "member");
    expect((await browser(request(app).patch(settings())).send({ path: "/mine/mcp" })).status).toBe(403);
  });

  it("keeps members to their own tokens and refuses other credentials in settings", async () => {
    const ownerToken = await createToken("read");
    signIn(member, "member");
    const own = await createToken("read", { name: "Mine" });
    expect((await request(app).get(settings())).body).toMatchObject({ canEditPath: false, tokens: [{ id: own.id }] });
    expect((await browser(request(app).delete(`${settings()}/tokens/${ownerToken.id}`))).status).toBe(404);
    session = { ...session, source: "board_key" };
    expect((await request(app).get(settings())).status).toBe(403);
    signIn(owner, "owner");
    expect((await request(app).get(settings())).body.tokens).toHaveLength(2);
    // An owner can end someone's token but never take it over.
    expect((await browser(request(app).post(`${settings()}/tokens/${own.id}/rotate`)).send({})).status).toBe(404);
    expect((await browser(request(app).delete(`${settings()}/tokens/${own.id}`))).status).toBe(200);
  });
});
