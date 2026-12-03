import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "./test-db";
import { getDb } from "./index";
import { user } from "./schema";
import { addProjectMember, createAudit, createProject } from "./repo";
import * as v from "./visibility-repo";
import { getWorkspace } from "./dashboard-repo";
import type { TrackedBrand } from "../seo/visibility";

const brands: TrackedBrand[] = [{ name: "Example PC", aliases: [], domains: ["example-pc.com"], own: true }];
const admin = { id: "u1", role: "admin" as const };

beforeEach(async () => {
  await createTestDb();
  await getDb().insert(user).values([
    { id: "u1", name: "U", email: "u@x.com", status: "active", role: "admin" },
    { id: "c1", name: "C", email: "c@x.com", status: "active", role: "client" },
  ]);
});

describe("getWorkspace", () => {
  it("summarizes SEO, GEO and AI visibility per project", async () => {
    const p = await createProject({ name: "Example PC", domain: "example-pc.com" }, "u1");
    await createAudit({ projectId: p.id, kind: "site", url: "https://example-pc.com/", score: 72, issueCount: 4, data: { audit: { avgGeoScore: 58 } } }, "u1");
    await createAudit({ projectId: p.id, kind: "page", url: "https://example-pc.com/gpu", score: 81, issueCount: 2, data: { report: { geo: { summary: { score: 64 } } } } }, "u1");
    await v.saveVisibilitySetup(p.id, { prompts: ["a", "b"], brands, schedule: "off" }, "u1");
    const run = await v.createRun({ projectId: p.id, prompts: ["a", "b"], brands, model: "m", trigger: "manual", estimatedCostMicros: 1 }, "u1");
    const r = (await v.claimNextResult(run.id))!;
    await v.completeResult(r.id, { answer: "x", citations: [], sources: [], model: "m", costMicros: 1,
      hits: [{ brand: "Example PC", own: true, mentioned: true, mentions: 1, rank: 1, cited: true, citedUrls: [], inSources: true }] });

    const ws = await getWorkspace(admin);
    expect(ws.totalProjects).toBe(1);
    expect(ws.cards[0]).toMatchObject({
      name: "Example PC", auditCount: 2, seoScore: 81, geoScore: 64, hasSiteAudit: true, visibilitySetUp: true,
    });
    expect(ws.cards[0].visibilityScore).toBeGreaterThan(0);
    expect(ws.recent.map((a) => a.score)).toEqual([81, 72]);
    expect(ws.recent[0].projectName).toBe("Example PC");
  });

  it("handles empty projects and reports saved before GEO existed", async () => {
    const empty = await createProject({ name: "Empty" }, "u1");
    const old = await createProject({ name: "Old" }, "u1");
    await createAudit({ projectId: old.id, kind: "page", url: "https://old.com/", score: 50, issueCount: 1, data: { report: {} } }, "u1");
    const ws = await getWorkspace(admin);
    const byName = Object.fromEntries(ws.cards.map((c) => [c.name, c]));
    expect(byName.Empty).toMatchObject({ id: empty.id, auditCount: 0, seoScore: null, geoScore: null, hasSiteAudit: false, visibilitySetUp: false, visibilityScore: null });
    expect(byName.Old).toMatchObject({ seoScore: 50, geoScore: null });
  });

  it("clients only see their own projects and audits", async () => {
    const mine = await createProject({ name: "Mine" }, "u1");
    const other = await createProject({ name: "Other" }, "u1");
    await createAudit({ projectId: other.id, kind: "page", url: "https://o.com/", score: 40, issueCount: 1, data: {} }, "u1");
    await addProjectMember(mine.id, "c1");
    const ws = await getWorkspace({ id: "c1", role: "client" });
    expect(ws.cards.map((c) => c.name)).toEqual(["Mine"]);
    expect(ws.recent).toEqual([]);
  });

  it("shows at most six cards but counts every project", async () => {
    for (let i = 0; i < 8; i++) await createProject({ name: `P${i}` }, "u1");
    const ws = await getWorkspace(admin);
    expect(ws.cards).toHaveLength(6);
    expect(ws.totalProjects).toBe(8);
  });
});
