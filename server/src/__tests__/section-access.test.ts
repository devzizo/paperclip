import { randomUUID } from "node:crypto";
import express, { type Request } from "express";
import request from "supertest";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { agents, authUsers, companies, companyMemberships, createDb, issues } from "@paperclipai/db";
import { SECTION_ACCESS_DENIED_CODE, type MemberSection } from "@paperclipai/shared";
import { errorHandler } from "../middleware/index.js";
import { accessRoutes } from "../routes/access.js";
import { agentRoutes } from "../routes/agents.js";
import { dashboardRoutes } from "../routes/dashboard.js";
import { issueRoutes } from "../routes/issues.js";
import { boardAuthService } from "../services/board-auth.js";
import { grantsForHumanRole, resolveHumanInviteSections } from "../services/company-member-roles.js";
import { accessService } from "../services/access.js";
import { enforceSectionAccess, sectionRuleFor } from "../services/section-access.js";
import { createLocalDiskStorageProvider } from "../storage/local-disk-provider.js";
import { createStorageService } from "../storage/service.js";
import { getEmbeddedPostgresTestSupport, startEmbeddedPostgresTestDatabase } from "./helpers/embedded-postgres.js";

const support = await getEmbeddedPostgresTestSupport();

describe("section rules", () => {
  const id = randomUUID();
  it("keeps credentials and membership changes with unlimited members", () => {
    expect(sectionRuleFor("POST", `/companies/${id}/invites`)).toEqual([]);
    expect(sectionRuleFor("PATCH", `/companies/${id}/members/${id}`)).toEqual([]);
    expect(sectionRuleFor("POST", `/agents/${id}/keys`)).toEqual([]);
  });
  it("closes paths that no rule names", () => {
    expect(sectionRuleFor("GET", `/companies/${id}/something-new`)).toEqual([]);
    expect(sectionRuleFor("GET", `/Companies/${id}/issues`)).toEqual([]);
  });
  it("reads an invite's sections and ignores them for admins", () => {
    expect(resolveHumanInviteSections({ human: { role: "operator", sections: ["tasks"] } })).toEqual(["tasks"]);
    expect(resolveHumanInviteSections({ human: { role: "operator", sections: ["nope"] } })).toEqual([]);
    expect(resolveHumanInviteSections({ human: { role: "admin", sections: ["tasks"] } })).toBeNull();
    expect(resolveHumanInviteSections({ human: { role: "operator" } })).toBeNull();
  });
});

describe.skipIf(!support.supported)("section access", () => {
  let temp: Awaited<ReturnType<typeof startEmbeddedPostgresTestDatabase>>;
  let db: ReturnType<typeof createDb>;
  let app: express.Express;
  let signedIn: string;
  let companyId: string; let otherCompanyId: string;
  let owner: string; let member: string; let memberId: string;
  let task: string; let ownTask: string; let chat: string; let otherTask: string; let agentId: string;

  beforeAll(async () => {
    temp = await startEmbeddedPostgresTestDatabase("paperclip-section-access-");
    db = createDb(temp.connectionString);
    const auth = boardAuthService(db);
    app = express();
    app.use(express.json());
    app.use(async (req, _res, next) => {
      const access = await auth.resolveBoardAccess(signedIn);
      req.actor = { type: "board", source: "session", userId: signedIn, ...access } as Request["actor"];
      next();
    });
    const api = express.Router();
    api.use((req, _res, next) => { enforceSectionAccess(db, req, req.path).then(() => next(), next); });
    api.use(accessRoutes(db, { deploymentMode: "authenticated", deploymentExposure: "private", bindHost: "127.0.0.1", allowedHostnames: [] }));
    api.use(agentRoutes(db));
    api.use(dashboardRoutes(db));
    api.use(issueRoutes(db, createStorageService(createLocalDiskStorageProvider("/tmp/paperclip-section-access-unused"))));
    app.use("/api", api);
    app.use(errorHandler);
  }, 90_000);
  afterAll(async () => { await db?.$client.end({ timeout: 1 }); await temp?.cleanup(); });

  beforeEach(async () => {
    [companyId, otherCompanyId, memberId, task, ownTask, chat, otherTask, agentId] = Array.from({ length: 8 }, () => randomUUID()) as [string, string, string, string, string, string, string, string];
    [owner, member] = [`owner-${randomUUID()}`, `member-${randomUUID()}`];
    const now = new Date();
    await db.insert(companies).values([companyId, otherCompanyId].map((id) => ({ id, name: "Co", issuePrefix: `S${id.slice(0, 7).toUpperCase()}` })));
    await db.insert(authUsers).values([owner, member].map((id) => ({ id, name: id, email: `${id}@example.com`, emailVerified: true, createdAt: now, updatedAt: now })));
    await db.insert(companyMemberships).values([
      { companyId, principalType: "user", principalId: owner, status: "active", membershipRole: "owner" },
      { id: memberId, companyId, principalType: "user", principalId: member, status: "active", membershipRole: "operator" },
      { companyId: otherCompanyId, principalType: "user", principalId: member, status: "active", membershipRole: "operator" },
    ]);
    await db.insert(agents).values({ id: agentId, companyId, name: "Agent", role: "general", adapterType: "process", adapterConfig: { command: "private-command" } });
    await db.insert(issues).values([
      { id: task, companyId, title: "Someone's task", status: "todo", priority: "medium" },
      { id: ownTask, companyId, title: "Assigned to the member", status: "todo", priority: "medium", assigneeUserId: member },
      { id: chat, companyId, title: "Chat", status: "todo", priority: "medium", assigneeAgentId: agentId, conversationAgentId: agentId, conversationUserId: member, conversationState: "waiting" },
      { id: otherTask, companyId: otherCompanyId, title: "In the other company", status: "todo", priority: "medium" },
    ]);
    signedIn = member;
  });

  const limitTo = async (sections: MemberSection[] | null, role = "operator") => {
    await db.update(companyMemberships).set({ sections, membershipRole: role }).where(eq(companyMemberships.id, memberId));
  };
  const company = (path: string) => `/api/companies/${companyId}${path}`;
  const expectDenied = async (test: request.Test) => {
    const response = await test;
    expect(response.status, JSON.stringify(response.body)).toBe(403);
    expect(JSON.stringify(response.body)).toContain(SECTION_ACCESS_DENIED_CODE);
  };

  it("leaves members without a limit, and admins, as they were", async () => {
    for (const [sections, role] of [[null, "operator"], [[], "admin"]] as const) {
      await limitTo(sections && [...sections], role);
      await request(app).get(company("/issues")).expect(200);
      await request(app).get(company("/dashboard")).expect(200);
      await request(app).get(`/api/issues/${task}`).expect(200);
    }
  });

  it("opens only the chosen section", async () => {
    await limitTo(["tasks"]);
    await request(app).get(company("/issues")).expect(200);
    await request(app).get(`/api/issues/${task}`).expect(200);
    await expectDenied(request(app).get(`/api/issues/${chat}`));
    await expectDenied(request(app).get(company("/chats")));
    await expectDenied(request(app).get(company("/dashboard")));
    await expectDenied(request(app).post(company("/agents")).send({ name: "New" }));
    await expectDenied(request(app).get(company("/members")));
  });

  it("opens chats without opening tasks", async () => {
    await limitTo(["chats"]);
    await request(app).get(company("/chats")).expect(200);
    await request(app).get(`/api/issues/${chat}`).expect(200);
    await expectDenied(request(app).get(`/api/issues/${task}`));
    await expectDenied(request(app).get(company("/issues")));
    await expectDenied(request(app).get(company(`/issues/chat-bootstrap?ids=${chat},${task}`)));
  });

  it("opens only the member's own tasks from the inbox", async () => {
    await limitTo(["inbox"]);
    await request(app).get(company("/issues?touchedByUserId=me")).expect(200);
    await request(app).get(`/api/issues/${ownTask}`).expect(200);
    await expectDenied(request(app).get(`/api/issues/${task}`));
    await request(app).get(company(`/issues?descendantOf=${ownTask}`)).expect(200);
    await expectDenied(request(app).get(company(`/issues?descendantOf=${task}`)));
    await expectDenied(request(app).get(company("/issues")));
    await expectDenied(request(app).get(company("/issues?inboxArchivedByUserId=me")));
  });

  it("names agents everywhere but shows their configuration only with the agents section", async () => {
    await limitTo(["tasks"]);
    const names = await request(app).get(company("/agents")).expect(200);
    expect(names.body[0].name).toBe("Agent");
    expect(JSON.stringify(names.body)).not.toContain("private-command");
    await limitTo(["agents"]);
    const full = await request(app).get(company("/agents")).expect(200);
    expect(JSON.stringify(full.body)).toContain("private-command");
  });

  it("applies each company's own limit when the path names no company", async () => {
    await limitTo(["dashboard"]);
    await request(app).get(`/api/issues/${otherTask}`).expect(200);
    await expectDenied(request(app).get(`/api/issues/${task}`));
    await request(app).patch(`/api/agents/${agentId}`).send({ name: "Renamed" }).expect(404);
  });

  it("lets an owner set and clear a member's sections, and nobody limited do so", async () => {
    await accessService(db).setPrincipalGrants(companyId, "user", owner, grantsForHumanRole("owner"), null);
    signedIn = owner;
    const saved = await request(app).patch(company(`/members/${memberId}`)).send({ sections: ["tasks", "chats"] }).expect(200);
    expect(saved.body.sections).toEqual(["chats", "tasks"]);
    await request(app).patch(company(`/members/${memberId}`)).send({ sections: ["unknown"] }).expect(400);
    signedIn = member;
    await limitTo(["settings"]);
    await expectDenied(request(app).patch(company(`/members/${memberId}`)).send({ sections: null }));
    await expectDenied(request(app).post(company("/invites")).send({ allowedJoinTypes: "human", humanRole: "operator" }));
    signedIn = owner;
    const promoted = await request(app).patch(company(`/members/${memberId}`)).send({ membershipRole: "admin" }).expect(200);
    expect(promoted.body.sections).toBeNull();
  });

  it("applies invite sections on joining and never widens an active member", async () => {
    const access = accessService(db);
    const joined = await access.ensureMembership(companyId, "user", `new-${randomUUID()}`, "operator", "active", ["inbox"]);
    expect(joined!.sections).toEqual(["inbox"]);
    await limitTo(["tasks"]);
    const again = await access.ensureMembership(companyId, "user", member, "viewer", "active", null);
    expect(again!.sections).toEqual(["tasks"]);
  });
});
