import { describe, expect, it } from "vitest";
import { checkFacts } from "../seo/facts";
import { validateJsonLd } from "../seo/schema";
import { crawlerAccess } from "../seo/geo";
import { analyzeAnswer, summarizeRun } from "../seo/visibility";
import {
  AFTER_COPY, ALL_FIXES, allFixCombos, BEFORE_COPY, blocksToHtml, DEMO_ANSWERS, DEMO_BRANDS, demoPageHtml, demoSchemas,
  FIXES, fixKey, ROBOTS_AFTER, ROBOTS_BEFORE,
} from "./example-pc";
import { scoreAllDemoCombos, scoreDemoPage } from "./score";

const today = new Date().toISOString().slice(0, 10);
const sev = (checks: { id: string; severity: string }[], id: string) => checks.find((c) => c.id === id)?.severity;

describe("guided demo: Example PC", () => {
  it("keys fix sets in a stable order and lists all 16 combinations", () => {
    expect(fixKey([])).toBe("none");
    expect(fixKey(["schema", "access"])).toBe("access+schema");
    const combos = allFixCombos();
    expect(combos).toHaveLength(16);
    expect(new Set(combos.map(fixKey)).size).toBe(16);
  });

  it("the prepared rewrite keeps every fact and adds none", () => {
    const c = checkFacts(BEFORE_COPY, AFTER_COPY, { mode: "preserve" });
    expect(c).toMatchObject({ ok: true, inventedNumbers: [], inventedClaims: [], droppedNumbers: [] });
  });

  it("the before page has good-enough SEO but a weak GEO score", () => {
    const s = scoreDemoPage([], today);
    expect(s.geo.score).toBeLessThan(70);
    expect(s.seo.score).toBeGreaterThan(s.geo.score);
    expect(sev(s.geoChecks, "geo-ai-search-crawlers")).toBe("fail");
    expect(sev(s.geoChecks, "geo-question-headings")).toBe("warn");
  });

  it("every fix fixes the checks it targets and raises the GEO score on its own", () => {
    const before = scoreDemoPage([], today);
    const beforeChecks = [...before.checks, ...before.geoChecks];
    for (const fix of FIXES) {
      // A target must be something the before page actually gets wrong (or doesn't qualify for yet).
      for (const id of fix.targets) expect(sev(beforeChecks, id), `${fix.id} → ${id} before`).not.toBe("pass");
      const after = scoreDemoPage([fix.id], today);
      expect(after.geo.score, fix.id).toBeGreaterThan(before.geo.score);
      const all = scoreDemoPage(ALL_FIXES, today);
      for (const id of fix.targets) {
        const s = sev([...all.checks, ...all.geoChecks], id);
        expect(s, `${fix.id} → ${id}`).toBe("pass");
      }
    }
  });

  it("with every fix applied, GEO is an A and SEO doesn't drop", () => {
    const all = scoreAllDemoCombos(today);
    expect(all["access+rewrite+schema+trust"].geo.score).toBeGreaterThanOrEqual(90);
    expect(all["access+rewrite+schema+trust"].seo.score).toBeGreaterThanOrEqual(all.none.seo.score);
    const after = all["access+rewrite+schema+trust"];
    expect([...after.checks, ...after.geoChecks].filter((c) => c.severity === "fail" || (c.severity === "warn" && c.id !== "url-keyword"))).toEqual([]);
  });

  it("robots.txt: before blocks AI search bots, the AI access kit's output allows them all", () => {
    expect(crawlerAccess(ROBOTS_BEFORE).filter((c) => c.kind === "search" && !c.allowed).map((c) => c.token)).toContain("OAI-SearchBot");
    expect(crawlerAccess(ROBOTS_AFTER).filter((c) => c.kind === "search").every((c) => c.allowed)).toBe(true);
    expect(ROBOTS_AFTER).toContain("Disallow: /checkout");
  });

  it("schema validates with no failures, and FAQ markup only comes from Q&A on the page", () => {
    for (const d of demoSchemas(true)) expect(validateJsonLd(d).filter((c) => c.severity === "fail"), String(d["@type"])).toEqual([]);
    expect(demoSchemas(true).map((d) => d["@type"])).toEqual(["Product", "Organization", "FAQPage"]);
    expect(demoSchemas(false).map((d) => d["@type"])).toEqual(["Product", "Organization"]);
  });

  it("escapes text when rendering blocks as HTML", () => {
    expect(blocksToHtml([{ type: "paragraph", text: "<b>5 > 4</b> & \"x\"" }])).toBe("<p>&lt;b&gt;5 &gt; 4&lt;/b&gt; &amp; &quot;x&quot;</p>");
    expect(demoPageHtml(["trust"], today)).toContain(`datetime="${today}"`);
  });

  it("the prepared AI Visibility answers score with the real engine", () => {
    const results = DEMO_ANSWERS.map((a) => ({ hits: analyzeAnswer(a.answer, DEMO_BRANDS) }));
    const s = summarizeRun(results, DEMO_BRANDS);
    expect(s.own?.promptsMentioned).toBe(2);
    expect(s.own?.promptsCited).toBe(0);
    expect(s.score).toBe(24);
  });
});
