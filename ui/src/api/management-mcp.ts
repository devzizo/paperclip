import type { ManagementMcpAccess, ManagementMcpSettings, ManagementMcpToken, ManagementMcpTokenSecret } from "@paperclipai/shared";
import { api } from "./client";

const base = (companyId: string) => `/companies/${companyId}/management-mcp`;

export const managementMcpApi = {
  settings: (companyId: string) => api.get<ManagementMcpSettings>(base(companyId)),
  setPath: (companyId: string, path: string) => api.patch<{ path: string }>(base(companyId), { path }),
  createToken: (companyId: string, input: { name: string; access: ManagementMcpAccess; expiresInDays: number | null }) =>
    api.post<ManagementMcpTokenSecret>(`${base(companyId)}/tokens`, input),
  updateToken: (companyId: string, tokenId: string, input: { name?: string; access?: ManagementMcpAccess }) =>
    api.patch<ManagementMcpToken>(`${base(companyId)}/tokens/${tokenId}`, input),
  rotateToken: (companyId: string, tokenId: string) =>
    api.post<ManagementMcpTokenSecret>(`${base(companyId)}/tokens/${tokenId}/rotate`, {}),
  revokeToken: (companyId: string, tokenId: string) => api.delete<{ ok: true }>(`${base(companyId)}/tokens/${tokenId}`),
};
