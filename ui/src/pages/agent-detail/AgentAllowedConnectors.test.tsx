// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockToolsApi = vi.hoisted(() => ({
  getEffectiveProfilesForAgent: vi.fn(),
  listConnections: vi.fn(),
  listApplications: vi.fn(),
  listGallery: vi.fn(),
}));

vi.mock("@/api/tools", () => ({ toolsApi: mockToolsApi }));
vi.mock("@/components/agent-detail/AgentPanels", () => ({
  AgentPanel: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
}));
vi.mock("@/lib/app-brand-assets", () => ({
  loadLocalAppBrandAssets: vi.fn().mockResolvedValue(null),
}));

import { AgentAllowedConnectors } from "./AgentAllowedConnectors";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const COMPANY = "22222222-2222-4222-8222-222222222222";
const AGENT = "11111111-1111-4111-8111-111111111111";

describe("AgentAllowedConnectors", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mockToolsApi.getEffectiveProfilesForAgent.mockResolvedValue({
      allowedTools: [{ connectionId: "conn-github" }],
    });
    mockToolsApi.listConnections.mockResolvedValue({
      connections: [{ id: "conn-github", applicationId: "app-github" }],
    });
    mockToolsApi.listApplications.mockResolvedValue({
      applications: [{
        id: "app-github",
        name: "GitHub",
        applicationKey: "github-custom-key",
        metadata: { galleryKey: "github" },
      }],
    });
    mockToolsApi.listGallery.mockResolvedValue({
      apps: [{
        slug: "github",
        name: "GitHub",
        branding: { logoUrl: "https://logos.example.test/github.svg" },
      }],
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.clearAllMocks();
  });

  it("shows the catalog logo for an allowed connector instead of a letter tile", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <AgentAllowedConnectors agentId={AGENT} companyId={COMPANY} />
        </QueryClientProvider>,
      );
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const logo = container.querySelector('img[src="https://logos.example.test/github.svg"]');
    expect(logo).not.toBeNull();
  });
});
