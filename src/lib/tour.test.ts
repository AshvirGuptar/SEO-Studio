import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { nextPageName, parseTourState, placeTip, TOUR_STEPS } from "./tour";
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
    // Plain `data-tour="x"` or a conditional `data-tour={cond ? "x" : undefined}`.
    expect(new RegExp(`data-tour=(\\{[^}]*)?"${target}"`).test(all)).toBe(true);
  });
  it("only visits pages that exist for signed-in users", () => {
    for (const s of TOUR_STEPS) expect(isPublicToolPath(s.path) || isPremiumToolPath(s.path) || s.path === "/projects", s.path).toBe(true);
  });
  it("says when Next opens another page, and never on the same page", () => {
    const setup = TOUR_STEPS.findIndex((s) => s.target === "visibility-setup");
    expect(TOUR_STEPS[setup + 1].target).toBe("visibility-run");
    expect(nextPageName(setup)).toBeNull(); // setup → run stays on AI Visibility
    expect(nextPageName(setup + 1)).toBe("Projects & History");
    expect(nextPageName(0)).toBe("Projects & History");
    expect(nextPageName(TOUR_STEPS.length - 1)).toBeNull();
    for (let i = 0; i < TOUR_STEPS.length - 1; i++) if (nextPageName(i)) expect(nextPageName(i)).not.toMatch(/^\//); // a name, not a path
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

  it("puts the tip beside a tall target, never on top of it", () => {
    const vp = { width: 1440, height: 900 };
    // A whole form in the left column (like AI Rewrite's panel + fields): no room above or below.
    const side = placeTip({ top: 40, bottom: 860, left: 300, width: 690 }, vp, { width: 360, height: 280 });
    expect(side).toMatchObject({ side: "right", left: 1002 });
    expect(side.top + 280).toBeLessThanOrEqual(900);
    // Right-hand target: goes on its left.
    expect(placeTip({ top: 40, bottom: 860, left: 700, width: 700 }, vp, { width: 360, height: 280 })).toMatchObject({ side: "left", left: 328 });
    // Full-width target with no room anywhere: bottom-right corner.
    expect(placeTip({ top: 20, bottom: 880, left: 20, width: 1400 }, vp, { width: 360, height: 280 })).toMatchObject({ side: "corner", top: 608, left: 1068 });
  });
});
