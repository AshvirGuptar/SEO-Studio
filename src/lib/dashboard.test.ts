import { describe, expect, it } from "vitest";
import { DASHBOARD_LIMITS, nextAction, projectToolLinks, type ProjectCardData } from "./dashboard";

const now = new Date("2026-12-03T12:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);

function card(over: Partial<ProjectCardData> = {}): ProjectCardData {
  return {
    id: "p1", name: "Example PC", domain: "example-pc.com",
    auditCount: 3, lastAuditAt: daysAgo(2), seoScore: 85, geoScore: 82, hasSiteAudit: true,
    visibilitySetUp: true, visibilityScore: 40, lastVisibilityAt: daysAgo(3),
    ...over,
  };
}
const act = (over: Partial<ProjectCardData> = {}, canEdit = true) => nextAction(card(over), { canEdit, now });

describe("projectToolLinks", () => {
  it("passes the project and site address to each tool", () => {
    const l = projectToolLinks({ id: "p1", domain: "example-pc.com" });
    expect(l.audit).toBe("/audit?project=p1&url=https%3A%2F%2Fexample-pc.com%2F");
    expect(l.geo).toBe("/geo-optimization?project=p1&url=https%3A%2F%2Fexample-pc.com%2F");
    expect(l.visibility).toBe("/ai-visibility?project=p1");
    expect(l.project).toBe("/projects/p1");
  });
  it("leaves the url out when the project has no domain", () => {
    expect(projectToolLinks({ id: "p1", domain: null }).analyzer).toBe("/analyzer?project=p1");
  });
});

describe("nextAction", () => {
  it("read-only clients only get View project", () => {
    expect(act({ auditCount: 0 }, false)).toMatchObject({ label: "View project", href: "/projects/p1" });
  });
  it("asks for a baseline site audit first", () => {
    expect(act({ auditCount: 0, lastAuditAt: null, seoScore: null, geoScore: null, hasSiteAudit: false }).label).toBe("Run a Site Audit");
    expect(act({ hasSiteAudit: false }).why).toMatch(/Only single pages/);
  });
  it("asks for a re-audit when the last one is stale", () => {
    expect(act({ lastAuditAt: daysAgo(DASHBOARD_LIMITS.staleAuditDays + 1) }).label).toBe("Re-audit the site");
  });
  it("sends a low GEO score to GEO Optimization", () => {
    expect(act({ geoScore: 55 })).toMatchObject({ label: "Fix GEO with GEO Optimization", href: "/geo-optimization?project=p1&url=https%3A%2F%2Fexample-pc.com%2F" });
  });
  it("fixes whichever score is lower when both are low", () => {
    expect(act({ geoScore: 60, seoScore: 40 }).label).toBe("Fix top SEO issues");
    expect(act({ geoScore: 40, seoScore: 60 }).label).toBe("Fix GEO with GEO Optimization");
  });
  it("sends a low SEO score to the Page Analyzer", () => {
    expect(act({ seoScore: 50 }).href).toBe("/analyzer?project=p1&url=https%3A%2F%2Fexample-pc.com%2F");
  });
  it("then asks to set up and run AI Visibility", () => {
    expect(act({ visibilitySetUp: false, visibilityScore: null, lastVisibilityAt: null }).label).toBe("Set up AI Visibility");
    expect(act({ visibilityScore: null, lastVisibilityAt: null }).label).toBe("Run AI Visibility");
    expect(act({ lastVisibilityAt: daysAgo(DASHBOARD_LIMITS.staleVisibilityDays + 1) }).label).toBe("Run AI Visibility");
  });
  it("suggests a re-audit when everything is healthy and fresh", () => {
    expect(act().label).toBe("Re-audit to track progress");
  });
  it("treats a missing GEO score (older saved reports) as unknown, not low", () => {
    expect(act({ geoScore: null }).label).toBe("Re-audit to track progress");
  });
});
