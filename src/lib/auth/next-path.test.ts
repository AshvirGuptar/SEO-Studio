import { describe, expect, it } from "vitest";
import { safeNextPath } from "./next-path";

describe("safeNextPath", () => {
  it("keeps paths on this site", () => {
    expect(safeNextPath("/ai-visibility")).toBe("/ai-visibility");
    expect(safeNextPath("/projects/abc?page=2#x")).toBe("/projects/abc?page=2#x");
    expect(safeNextPath(["/content"])).toBe("/content");
  });
  it.each(["//evil.com", "/\\evil.com", "/%09/evil.com", "/%5cevil.com", "https://evil.com", "javascript:alert(1)", "/\tevil", "", undefined, 42])(
    "sends %s home", (bad) => expect(safeNextPath(bad)).toBe("/"),
  );
});
