/**
 * Scores the guided demo's Example PC page for every combination of fixes with the real Page Analyzer
 * engine. Server-only (extract.ts uses Node's Buffer); the client gets the plain results.
 */
import { analyzePage } from "../seo/analyze-page";
import type { Check, ScoreSummary } from "../seo/types";
import { allFixCombos, demoPageHtml, DEMO, fixKey, ROBOTS_AFTER, ROBOTS_BEFORE, type FixId } from "./example-pc";

export interface DemoScore {
  seo: ScoreSummary;
  geo: ScoreSummary;
  checks: Check[];
  geoChecks: Check[];
}

export function scoreDemoPage(applied: FixId[], updated: string): DemoScore {
  const r = analyzePage(demoPageHtml(applied, updated), {
    url: DEMO.url,
    keyword: DEMO.keyword,
    robotsTxt: applied.includes("access") ? ROBOTS_AFTER : ROBOTS_BEFORE,
  });
  return { seo: r.summary, geo: r.geo!.summary, checks: r.checks, geoChecks: r.geo!.checks };
}

/** All 16 combinations, keyed by fixKey(). */
export function scoreAllDemoCombos(updated: string): Record<string, DemoScore> {
  return Object.fromEntries(allFixCombos().map((combo) => [fixKey(combo), scoreDemoPage(combo, updated)]));
}
