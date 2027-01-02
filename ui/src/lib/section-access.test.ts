import { describe, expect, it } from "vitest";
import { canOpenPath, firstOpenPath } from "./section-access";

describe("section access paths", () => {
  it("opens every page without a limit", () => {
    expect(canOpenPath(null, "/company/settings/members")).toBe(true);
  });
  it("opens only the pages of the given sections", () => {
    expect(canOpenPath(["routines"], "/routines/daily/runs?x=1")).toBe(true);
    for (const path of ["/issues", "/agents/all", "/apps", "/dashboard", "/chats", "/inbox/mine", "/company/settings"]) {
      expect(canOpenPath(["routines"], path), path).toBe(false);
    }
  });
  it("keeps the member's own profile open", () => {
    expect(canOpenPath([], "/company/settings/instance/profile")).toBe(true);
    expect(firstOpenPath([])).toBe("/company/settings/instance/profile");
  });
  it("leaves single tasks to the server", () => {
    expect(canOpenPath(["inbox"], "/issues/PAP-1")).toBe(true);
    expect(canOpenPath(["agents"], "/issues/PAP-1")).toBe(false);
  });
});
