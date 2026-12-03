import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MEASURE_GROUPS, MEASURED_CHECKS } from "./methodology";
import { analyzePage } from "./analyze-page";
import { allFixCombos, demoPageHtml, DEMO, ROBOTS_AFTER, ROBOTS_BEFORE } from "../demo/example-pc";

/** Every check id the Page Analyzer can emit, read straight from the engine source. */
function engineIds(): Set<string> {
  const ids = new Set<string>();
  for (const f of ["analyze-page.ts", "copy.ts", "slug.ts", "geo.ts"]) {
    const src = readFileSync(join(__dirname, f), "utf8");
    for (const m of src.matchAll(/\bid: "([a-z0-9-]+)"/g)) ids.add(m[1]);
  }
  return ids;
}

const BAD_PAGE = `<html><head><title>CHEAP CHEAP GPU GPU STORE DEALS</title><title>x</title>
<meta name="description" content="a"><meta name="description" content="b"><meta name="robots" content="noindex, nosnippet"></head>
<body><h1></h1><h3>Skip</h3><img src="a.png"><a href="/x">click here</a><a href="https://other.example/"></a>
<p>Short text.</p></body></html>`;

describe("How we measure", () => {
  it("documents every check the engine emits, and nothing else", () => {
    const documented = new Set(MEASURED_CHECKS.map((c) => c.id));
    const engine = engineIds();
    expect([...engine].filter((id) => !documented.has(id)), "undocumented checks").toEqual([]);
    expect([...documented].filter((id) => !engine.has(id)), "documented checks the engine no longer has").toEqual([]);
    expect(documented.size, "duplicate ids").toBe(MEASURED_CHECKS.length);
  });

  it("uses the same weights as the engine", () => {
    const weights = new Map(MEASURED_CHECKS.map((c) => [c.id, c]));
    const reports = [
      analyzePage(BAD_PAGE, { url: "http://Example.com/Shop_Items/Index.php?id=123&ref=a b/9f86d081884c7d659a2feaa0c55ad015/the-best-of-the-cheap-and-fast-gpu-deals-here", keyword: "graphics card", robotsTxt: "" }),
      ...allFixCombos().map((c) => analyzePage(demoPageHtml(c, "2026-12-01"), { url: DEMO.url, keyword: DEMO.keyword, robotsTxt: c.includes("access") ? ROBOTS_AFTER : ROBOTS_BEFORE, llmsTxt: true })),
    ];
    const seen = new Set<string>();
    for (const r of reports) {
      for (const c of [...r.checks, ...r.geo!.checks]) {
        seen.add(c.id);
        // Info results of scored checks (e.g. robots.txt not checked) use a lower display weight.
        if (c.severity === "info" && weights.get(c.id)?.scoring === "scored") continue;
        expect(c.weight, c.id).toBe(weights.get(c.id)?.weight);
      }
    }
    // The fixtures exercise most checks, so a weight change can't slip through unnoticed.
    expect(seen.size).toBeGreaterThan(MEASURED_CHECKS.length * 0.85);
  });

  it("every group has an intro, and every check explains what passes and why", () => {
    for (const g of MEASURE_GROUPS) {
      expect(g.intro.length, g.id).toBeGreaterThan(20);
      for (const c of g.checks) {
        expect(c.measure.length, c.id).toBeGreaterThan(10);
        expect(c.why.length, c.id).toBeGreaterThan(10);
      }
    }
  });
});
