// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ManagementMcpSettings } from "@paperclipai/shared";
import { ManagementMcpSettingsPage } from "./ManagementMcpSettings";

const mcpApi = vi.hoisted(() => ({
  settings: vi.fn(), setPath: vi.fn(), createToken: vi.fn(), updateToken: vi.fn(), rotateToken: vi.fn(), revokeToken: vi.fn(),
}));
vi.mock("@/api/management-mcp", () => ({ managementMcpApi: mcpApi }));
vi.mock("@/context/CompanyContext", () => ({
  useCompany: () => ({ selectedCompanyId: "company-1", selectedCompany: { id: "company-1", name: "Acme" } }),
}));
const breadcrumbs = vi.hoisted(() => ({ setBreadcrumbs: vi.fn() }));
vi.mock("@/context/BreadcrumbContext", () => ({ useBreadcrumbs: () => breadcrumbs }));
vi.mock("@/lib/router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const token = {
  id: "token-1", name: "Laptop", access: "read" as const, hint: "abcd", userId: "user-1", userName: "Sam", isOwn: true,
  createdAt: "2026-12-01T00:00:00.000Z", lastUsedAt: null, expiresAt: null,
};
const settings: ManagementMcpSettings = {
  path: "/mng/mcp", canEditPath: true, tokens: [],
  tools: [{ name: "paperclip_whoami", description: "Who am I", access: "read" }],
};

describe("ManagementMcpSettingsPage", () => {
  let container: HTMLDivElement;
  let root: Root;
  const flush = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  const button = (name: string) => [...document.querySelectorAll("button")].find((item) => item.textContent?.trim() === name);
  const click = async (name: string) => { await act(async () => button(name)!.click()); await flush(); };
  const type = (selector: string, value: string) => act(async () => {
    const input = container.querySelector<HTMLInputElement>(selector)!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  async function render(data: ManagementMcpSettings) {
    mcpApi.settings.mockResolvedValue(data);
    await act(async () => root.render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ManagementMcpSettingsPage /></QueryClientProvider>,
    ));
    await flush();
  }

  beforeEach(() => { container = document.body.appendChild(document.createElement("div")); root = createRoot(container); });
  afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.clearAllMocks(); });

  it("creates a token, shows it once and puts it in the commands", async () => {
    await render(settings);
    expect(container.textContent).toContain("Bearer YOUR_TOKEN");
    mcpApi.createToken.mockResolvedValue({ ...token, token: "pcp_mng_secret" });
    await type("form input", "Laptop");
    mcpApi.settings.mockResolvedValue({ ...settings, tokens: [token] });
    await click("Create token");
    expect(mcpApi.createToken).toHaveBeenCalledWith("company-1", { name: "Laptop", access: "work", expiresInDays: 90 });
    expect(container.textContent).toContain("Bearer pcp_mng_secret");
    await click("Done");
    expect(container.textContent).not.toContain("pcp_mng_secret");
  });

  it("blocks an invalid address and saves a valid one", async () => {
    await render(settings);
    await click("Change address");
    await type("input.font-mono", "/api/mcp");
    expect(button("Save address")!.disabled).toBe(true);
    await type("input.font-mono", "/ops/mcp");
    mcpApi.setPath.mockResolvedValue({ path: "/ops/mcp" });
    await click("Save address");
    expect(mcpApi.setPath).toHaveBeenCalledWith("company-1", "/ops/mcp");
  });

  it("asks before it deletes a token", async () => {
    await render({ ...settings, tokens: [token] });
    await click("Delete token");
    expect(mcpApi.revokeToken).not.toHaveBeenCalled();
    mcpApi.revokeToken.mockResolvedValue({ ok: true });
    await act(async () => document.querySelector<HTMLButtonElement>('[role="alertdialog"] [data-slot="alert-dialog-action"], [role="alertdialog"] button:last-of-type')!.click());
    await flush();
    expect(mcpApi.revokeToken).toHaveBeenCalledWith("company-1", "token-1");
  });

  it("lets other people's tokens be deleted only, and hides the address editor from members", async () => {
    await render({ ...settings, canEditPath: false, tokens: [{ ...token, isOwn: false }] });
    expect(button("Change address")).toBeUndefined();
    expect(button("Replace token")).toBeUndefined();
    expect(button("Delete token")).toBeDefined();
    expect(container.textContent).toContain("Created by Sam");
  });
});
