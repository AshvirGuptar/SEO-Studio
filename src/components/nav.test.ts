import { describe, expect, it } from "vitest";
import { activeHelpHref, HELP_LINKS } from "./nav";
import { isPublicToolPath } from "@/lib/auth/enabled";

describe("help links", () => {
  it("highlights only the most specific help link", () => {
    expect(activeHelpHref("/guide")).toBe("/guide");
    expect(activeHelpHref("/guide/demo")).toBe("/guide/demo");
    expect(activeHelpHref("/guide/how-we-measure")).toBe("/guide/how-we-measure");
    expect(activeHelpHref("/guidebook")).toBeUndefined();
    expect(activeHelpHref("/analyzer")).toBeUndefined();
  });

  it("every help page is public, so signed-out visitors can take the demo", () => {
    for (const l of HELP_LINKS) expect(isPublicToolPath(l.href), l.href).toBe(true);
  });
});
