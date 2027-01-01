import { index, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { ManagementMcpAccess } from "@paperclipai/shared";
import { authUsers } from "./auth.js";
import { companies } from "./companies.js";

/** A company's own address for the management MCP server. No row means the default address. */
export const managementMcpSettings = pgTable("management_mcp_settings", {
  companyId: uuid("company_id").primaryKey().references(() => companies.id, { onDelete: "cascade" }),
  path: text("path").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Bearer tokens accepted only by the management MCP endpoint. Each acts as the person who created it. */
export const managementMcpTokens = pgTable(
  "management_mcp_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => authUsers.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    access: text("access").$type<ManagementMcpAccess>().notNull(),
    tokenHash: text("token_hash").notNull(),
    hint: text("hint").notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("management_mcp_tokens_hash_idx").on(table.tokenHash),
    index("management_mcp_tokens_company_idx").on(table.companyId),
  ],
);
