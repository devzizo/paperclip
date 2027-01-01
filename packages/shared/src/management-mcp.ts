import { z } from "zod";

/** Default address of the management MCP server, relative to the instance origin. */
export const DEFAULT_MANAGEMENT_MCP_PATH = "/mng/mcp";
export const MANAGEMENT_MCP_TOKEN_PREFIX = "pcp_mng_";

/**
 * What a token may do. Each level includes the ones before it:
 * `read` reads, `work` also replies and edits tasks, `manage` also changes
 * agents, budgets and runs and decides approvals.
 */
export const MANAGEMENT_MCP_ACCESS_LEVELS = ["read", "work", "manage"] as const;
export type ManagementMcpAccess = (typeof MANAGEMENT_MCP_ACCESS_LEVELS)[number];

const PATH_PATTERN = /^\/(?:[a-z0-9][a-z0-9-]{0,39}\/){1,3}mcp$/;
/** First segments that other server routes already own. */
const RESERVED_ROOTS = new Set(["api", "mcp", "assets", "auth"]);

/** True when a URL path can be a management MCP address. Other traffic is never intercepted. */
export function isManagementMcpPath(path: string): boolean {
  return PATH_PATTERN.test(path) && !RESERVED_ROOTS.has(path.split("/")[1]!);
}

export const managementMcpPathSchema = z.string().trim().max(130)
  .transform((value) => `/${value.replace(/^\/+|\/+$/g, "")}`.toLowerCase())
  .refine(isManagementMcpPath, "Use lowercase letters, numbers and dashes, and end the address with /mcp, for example /mng/mcp.");

export const updateManagementMcpSettingsSchema = z.object({ path: managementMcpPathSchema }).strict();

export const createManagementMcpTokenSchema = z.object({
  name: z.string().trim().min(1).max(100),
  access: z.enum(MANAGEMENT_MCP_ACCESS_LEVELS),
  /** Null creates a token that works until someone revokes it. */
  expiresInDays: z.number().int().min(1).max(3650).nullable().default(null),
}).strict();

export const updateManagementMcpTokenSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  access: z.enum(MANAGEMENT_MCP_ACCESS_LEVELS).optional(),
}).strict().refine((value) => value.name !== undefined || value.access !== undefined, "Supply at least one change");

export interface ManagementMcpToken {
  id: string;
  name: string;
  access: ManagementMcpAccess;
  /** Last characters of the token, to tell tokens apart. The token itself is never stored. */
  hint: string;
  userId: string;
  userName: string | null;
  isOwn: boolean;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
}

export interface ManagementMcpSettings {
  path: string;
  canEditPath: boolean;
  tokens: ManagementMcpToken[];
  tools: Array<{ name: string; description: string; access: ManagementMcpAccess }>;
}

/** Returned once, when a token is created or replaced. */
export type ManagementMcpTokenSecret = ManagementMcpToken & { token: string };
