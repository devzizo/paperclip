export {};

import type { AgentApiKeyScope, ClientScopes, MemberSection } from "@paperclipai/shared";

declare global {
  namespace Express {
    interface Request {
      /** Set by the section access gate. Company checks refuse a limited member outside it. */
      sectionRequirement?: readonly MemberSection[];
      actor: {
        type: "board" | "agent" | "none";
        userId?: string;
        userName?: string | null;
        userEmail?: string | null;
        agentId?: string;
        companyId?: string;
        companyIds?: string[];
        sessionId?: string | null;
        memberships?: Array<{
          companyId: string;
          membershipRole?: string | null;
          status?: string;
          sections?: MemberSection[] | null;
        }>;
        onBehalfOfMemberships?: Array<{
          companyId: string;
          membershipRole?: string | null;
          status?: string;
        }>;
        isInstanceAdmin?: boolean;
        ignoreInstanceAdmin?: boolean;
        canManageExperimentalSettings?: boolean;
        keyId?: string;
        keyScope?: AgentApiKeyScope;
        keyCompanyId?: string | null;
        keyLockedProfile?: string | null;
        keyScopes?: ClientScopes | null;
        runId?: string;
        onBehalfOfUserId?: string | null;
        authorizingUserId?: string;
        identityContextId?: string | null;
        source?: "local_implicit" | "session" | "board_key" | "agent_key" | "agent_jwt" | "mcp_oauth" | "cloud_tenant" | "cloud_control" | "none";
      };
    }
  }
}
