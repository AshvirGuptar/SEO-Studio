import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseTourState, placeTip, TOUR_STEPS } from "./tour";
import { isPublicToolPath, isPremiumToolPath } from "./auth/enabled";

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? sources(p) : p.endsWith(".tsx") ? [readFileSync(p, "utf8")] : [];
  });
}

describe("tour", () => {
  const all = sources(join(__dirname, "..")).join("\n");
  it.each(TOUR_STEPS.map((s) => [s.target]))("target %s is marked with data-tour in the app", (target) => {
    expect(all).toContain(`data-tour="${target}"`);
  });
  it("only visits pages that exist for signed-in users", () => {
    for (const s of TOUR_STEPS) expect(isPublicToolPath(s.path) || isPremiumToolPath(s.path) || s.path === "/projects", s.path).toBe(true);
  });
  it("reads step state safely", () => {
    expect(parseTourState("2")).toBe(2);
    expect(parseTourState(null)).toBeNull();
    expect(parseTourState("99")).toBeNull();
    expect(parseTourState("-1")).toBeNull();
    expect(parseTourState("x")).toBeNull();
  });
  it("puts the tip below a box when there's room, otherwise above, inside the screen", () => {
    const vp = { width: 1200, height: 800 };
    expect(placeTip({ top: 100, bottom: 160, left: 300, width: 400 }, vp)).toMatchObject({ side: "below", top: 172 });
    expect(placeTip({ top: 600, bottom: 700, left: 1000, width: 300 }, vp)).toMatchObject({ side: "above" });
    expect(placeTip({ top: 600, bottom: 700, left: 1000, width: 300 }, vp).left).toBeLessThanOrEqual(1200 - 360 - 12);
  });
});
