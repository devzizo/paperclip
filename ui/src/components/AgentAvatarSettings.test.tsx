// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentDetail as AgentDetailRecord } from "@paperclipai/shared";

const mockAgentsApi = vi.hoisted(() => ({ setAvatar: vi.fn() }));

vi.mock("@/api/agents", () => ({ agentsApi: mockAgentsApi }));
vi.mock("@/components/AgentCharacter", () => ({
  AgentCharacter: () => <span data-testid="agent-character" />,
}));

import { AgentAvatarSettings } from "./AgentAvatarSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function agent(overrides: Partial<AgentDetailRecord> = {}): AgentDetailRecord {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    companyId: "22222222-2222-4222-8222-222222222222",
    appearance: { schemaVersion: 1, characterVersion: "cap-v1", paletteId: "bubblegum-sky" },
    ...overrides,
  } as unknown as AgentDetailRecord;
}

describe("AgentAvatarSettings", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mockAgentsApi.setAvatar.mockReset().mockResolvedValue({});
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  function render(record: AgentDetailRecord) {
    const client = new QueryClient();
    act(() => {
      root.render(
        <QueryClientProvider client={client}>
          <AgentAvatarSettings agent={record} />
        </QueryClientProvider>,
      );
    });
  }

  it("offers upload but no removal when the agent uses a generated character", () => {
    render(agent());
    const text = container.textContent ?? "";
    expect(text).toContain("تغيير الصورة");
    expect(text).not.toContain("إزالة الصورة المخصصة");
  });

  it("offers removal when the agent has a custom image", () => {
    render(agent({
      appearance: {
        schemaVersion: 1,
        characterVersion: "cap-v1",
        paletteId: "bubblegum-sky",
        customAvatarAssetId: "33333333-3333-4333-8333-333333333333",
      },
    } as Partial<AgentDetailRecord>));
    expect(container.querySelector('button[aria-label="إزالة الصورة المخصصة"]')).not.toBeNull();
  });

  it("reverts to the generated character by sending a null avatar", async () => {
    render(agent({
      appearance: {
        schemaVersion: 1,
        characterVersion: "cap-v1",
        paletteId: "bubblegum-sky",
        customAvatarAssetId: "33333333-3333-4333-8333-333333333333",
      },
    } as Partial<AgentDetailRecord>));
    const remove = Array.from(container.querySelectorAll("button"))
      .find((button) => button.getAttribute("aria-label") === "إزالة الصورة المخصصة");
    expect(remove).toBeDefined();
    await act(async () => {
      remove!.click();
    });
    expect(mockAgentsApi.setAvatar).toHaveBeenCalledWith(
      "22222222-2222-4222-8222-222222222222",
      "11111111-1111-4111-8111-111111111111",
      null,
    );
  });
});
