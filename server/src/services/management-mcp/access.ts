import { randomBytes } from "node:crypto";
import type { Request } from "express";
import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import { authUsers, companies, managementMcpSettings, managementMcpTokens, type Db } from "@paperclipai/db";
import {
  DEFAULT_MANAGEMENT_MCP_PATH,
  MANAGEMENT_MCP_TOKEN_PREFIX,
  type ManagementMcpAccess,
  type ManagementMcpToken,
  type ManagementMcpTokenSecret,
} from "@paperclipai/shared";
import { logActivity } from "../activity-log.js";
import { boardAuthService, hashBearerToken } from "../board-auth.js";
import { forbidden, notFound } from "../../errors.js";

const TOUCH_INTERVAL_MS = 60_000;

export interface ManagementMcpPrincipal {
  tokenId: string;
  access: ManagementMcpAccess;
  path: string;
  company: { id: string; name: string; issuePrefix: string };
  actor: Request["actor"];
}

type TokenRow = typeof managementMcpTokens.$inferSelect;

const active = () => and(
  isNull(managementMcpTokens.revokedAt),
  or(isNull(managementMcpTokens.expiresAt), gt(managementMcpTokens.expiresAt, new Date())),
);

function newSecret() {
  const token = MANAGEMENT_MCP_TOKEN_PREFIX + randomBytes(24).toString("hex");
  return { token, tokenHash: hashBearerToken(token), hint: token.slice(-4) };
}

function view(row: TokenRow, userName: string | null, viewerId: string): ManagementMcpToken {
  return {
    id: row.id, name: row.name, access: row.access, hint: row.hint,
    userId: row.userId, userName, isOwn: row.userId === viewerId,
    createdAt: row.createdAt.toISOString(),
    lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
    expiresAt: row.expiresAt?.toISOString() ?? null,
  };
}

export function managementMcpAccessService(db: Db) {
  const boardAuth = boardAuthService(db);

  async function getPath(companyId: string) {
    const [row] = await db.select({ path: managementMcpSettings.path }).from(managementMcpSettings)
      .where(eq(managementMcpSettings.companyId, companyId));
    return row?.path ?? DEFAULT_MANAGEMENT_MCP_PATH;
  }

  const audit = (companyId: string, userId: string, action: string, entityId: string, details: Record<string, unknown>) =>
    logActivity(db, { companyId, actorType: "user", actorId: userId, action, entityType: "management_mcp", entityId, details });

  /** An active token of this company. `ownerId` limits the match to one person's tokens. */
  async function findToken(companyId: string, tokenId: string, ownerId: string | null) {
    const [row] = await db.select().from(managementMcpTokens).where(and(
      eq(managementMcpTokens.id, tokenId), eq(managementMcpTokens.companyId, companyId), active(),
      ...(ownerId ? [eq(managementMcpTokens.userId, ownerId)] : []),
    ));
    if (!row) throw notFound("Token not found");
    return row;
  }

  return {
    getPath,

    async setPath(companyId: string, userId: string, path: string) {
      const previous = await getPath(companyId);
      await db.insert(managementMcpSettings).values({ companyId, path })
        .onConflictDoUpdate({ target: managementMcpSettings.companyId, set: { path, updatedAt: new Date() } });
      await audit(companyId, userId, "management_mcp.address_changed", companyId, { previous, path });
      return path;
    },

    async listTokens(companyId: string, viewerId: string, includeEveryone: boolean) {
      const rows = await db.select({ token: managementMcpTokens, userName: authUsers.name }).from(managementMcpTokens)
        .leftJoin(authUsers, eq(authUsers.id, managementMcpTokens.userId))
        .where(and(eq(managementMcpTokens.companyId, companyId), active(),
          ...(includeEveryone ? [] : [eq(managementMcpTokens.userId, viewerId)])))
        .orderBy(desc(managementMcpTokens.createdAt));
      return rows.map((row) => view(row.token, row.userName, viewerId));
    },

    async createToken(companyId: string, userId: string, input: { name: string; access: ManagementMcpAccess; expiresInDays: number | null }): Promise<ManagementMcpTokenSecret> {
      const boardAccess = await boardAuth.resolveBoardAccess(userId);
      if (!boardAccess.user || !boardAccess.companyIds.includes(companyId)) {
        throw forbidden("Only an active member of this organization can create a token");
      }
      const { token, ...stored } = newSecret();
      const [row] = await db.insert(managementMcpTokens).values({
        companyId, userId, name: input.name, access: input.access, ...stored,
        expiresAt: input.expiresInDays === null ? null : new Date(Date.now() + input.expiresInDays * 86_400_000),
      }).returning();
      await audit(companyId, userId, "management_mcp.token_created", row!.id, { name: input.name, access: input.access });
      return { ...view(row!, boardAccess.user.name, userId), token };
    },

    async updateToken(companyId: string, userId: string, tokenId: string, input: { name?: string; access?: ManagementMcpAccess }) {
      const existing = await findToken(companyId, tokenId, userId);
      const [row] = await db.update(managementMcpTokens).set(input).where(and(eq(managementMcpTokens.id, existing.id), active())).returning();
      if (!row) throw notFound("Token not found");
      await audit(companyId, userId, "management_mcp.token_updated", row.id, { ...input });
      return view(row, null, userId);
    },

    /** Replaces the secret in place. The old value stops working at once. */
    async rotateToken(companyId: string, userId: string, tokenId: string): Promise<ManagementMcpTokenSecret> {
      const existing = await findToken(companyId, tokenId, userId);
      const { token, ...stored } = newSecret();
      const [row] = await db.update(managementMcpTokens).set({ ...stored, lastUsedAt: null })
        .where(and(eq(managementMcpTokens.id, existing.id), active())).returning();
      if (!row) throw notFound("Token not found");
      await audit(companyId, userId, "management_mcp.token_rotated", row.id, { name: row.name });
      return { ...view(row, null, userId), token };
    },

    async revokeToken(companyId: string, userId: string, tokenId: string, canManageEveryone: boolean) {
      const existing = await findToken(companyId, tokenId, canManageEveryone ? null : userId);
      await db.update(managementMcpTokens).set({ revokedAt: new Date() }).where(eq(managementMcpTokens.id, existing.id));
      await audit(companyId, userId, "management_mcp.token_revoked", existing.id, { name: existing.name, ownerUserId: existing.userId });
    },

    /** Resolves a bearer to its creator's current access in the token's company, or null. */
    async authenticate(token: string): Promise<ManagementMcpPrincipal | null> {
      if (!token.startsWith(MANAGEMENT_MCP_TOKEN_PREFIX)) return null;
      const [row] = await db.select({
        token: managementMcpTokens,
        company: { id: companies.id, name: companies.name, issuePrefix: companies.issuePrefix, status: companies.status },
      }).from(managementMcpTokens).innerJoin(companies, eq(companies.id, managementMcpTokens.companyId))
        .where(and(eq(managementMcpTokens.tokenHash, hashBearerToken(token)), active()));
      if (!row || row.company.status === "archived") return null;
      const boardAccess = await boardAuth.resolveBoardAccess(row.token.userId);
      const membership = boardAccess.memberships.find((item) => item.companyId === row.company.id);
      if (!boardAccess.user || !membership) return null;
      if (!row.token.lastUsedAt || row.token.lastUsedAt.getTime() < Date.now() - TOUCH_INTERVAL_MS) {
        await db.update(managementMcpTokens).set({ lastUsedAt: new Date() }).where(eq(managementMcpTokens.id, row.token.id));
      }
      const { status: _status, ...company } = row.company;
      return {
        tokenId: row.token.id, access: row.token.access, path: await getPath(company.id), company,
        // The same authority as a board API key bound to this one company.
        // Instance administration is never carried over.
        actor: {
          type: "board", source: "board_key", userId: row.token.userId,
          userName: boardAccess.user.name, userEmail: boardAccess.user.email,
          companyIds: [company.id], memberships: [membership], keyCompanyId: company.id,
          isInstanceAdmin: false, ignoreInstanceAdmin: true,
        },
      };
    },
  };
}
export type ManagementMcpAccessService = ReturnType<typeof managementMcpAccessService>;
