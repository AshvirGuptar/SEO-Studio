/**
 * Workspace dashboard logic (pure: no React, no database). The home page shows one card per project
 * with SEO / GEO / AI-visibility tiles and the single most useful next step.
 */

/** Thresholds behind the "next recommended action". */
export const DASHBOARD_LIMITS = {
  /** Below this the GEO tile asks for GEO Optimization. */
  geoTarget: 70,
  /** Below this the SEO tile asks for the Page Analyzer. */
  seoTarget: 70,
  /** Audits older than this are stale and should be re-run. */
  staleAuditDays: 30,
  /** AI Visibility runs older than this should be re-run (the cron runs weekly). */
  staleVisibilityDays: 14,
  /** Projects shown on the home page; the rest are one click away on /projects. */
  maxCards: 6,
  recentAudits: 5,
} as const;

export interface ProjectCardData {
  id: string;
  name: string;
  domain: string | null;
  auditCount: number;
  /** Latest saved audit of any kind. */
  lastAuditAt: Date | null;
  /** SEO score of the latest saved audit (page score or site health). */
  seoScore: number | null;
  /** GEO score of the latest saved audit that has one. Older saved reports have none. */
  geoScore: number | null;
  hasSiteAudit: boolean;
  /** Whether AI Visibility prompts and brands are set up for this project. */
  visibilitySetUp: boolean;
  /** 0–100 from the latest AI Visibility run with answers; null when there's none. */
  visibilityScore: number | null;
  lastVisibilityAt: Date | null;
}

export interface NextAction {
  label: string;
  why: string;
  href: string;
}

const DAY = 24 * 60 * 60 * 1000;
const olderThan = (d: Date | null, days: number, now: Date) => !d || now.getTime() - d.getTime() > days * DAY;

/** Where each tool opens for a project: the site's address and project are passed along. */
export function projectToolLinks(p: Pick<ProjectCardData, "id" | "domain">) {
  const q = new URLSearchParams({ project: p.id });
  const withUrl = new URLSearchParams(q);
  if (p.domain) withUrl.set("url", `https://${p.domain}/`);
  return {
    project: `/projects/${p.id}`,
    analyzer: `/analyzer?${withUrl}`,
    audit: `/audit?${withUrl}`,
    geo: `/geo-optimization?${withUrl}`, // Quick optimize picks up ?url=
    visibility: `/ai-visibility?${q}`,
  };
}

/**
 * The one step that helps this project most, in priority order: get a baseline, keep it fresh,
 * fix the weakest score, then measure AI visibility. Read-only clients only ever get "view".
 */
export function nextAction(p: ProjectCardData, opts: { canEdit: boolean; now?: Date }): NextAction {
  const links = projectToolLinks(p);
  const now = opts.now ?? new Date();
  if (!opts.canEdit) {
    return { label: "View project", why: "See saved audits and how scores changed.", href: links.project };
  }
  if (p.auditCount === 0) {
    return { label: "Run a Site Audit", why: "No audits yet. A site crawl gives this project its baseline.", href: links.audit };
  }
  if (!p.hasSiteAudit) {
    return { label: "Run a Site Audit", why: "Only single pages are saved so far. Crawl the whole site to find site-wide issues.", href: links.audit };
  }
  if (olderThan(p.lastAuditAt, DASHBOARD_LIMITS.staleAuditDays, now)) {
    return { label: "Re-audit the site", why: `The last audit is over ${DASHBOARD_LIMITS.staleAuditDays} days old.`, href: links.audit };
  }
  const geoLow = p.geoScore !== null && p.geoScore < DASHBOARD_LIMITS.geoTarget;
  const seoLow = p.seoScore !== null && p.seoScore < DASHBOARD_LIMITS.seoTarget;
  if (geoLow && (!seoLow || (p.geoScore ?? 0) <= (p.seoScore ?? 0))) {
    return { label: "Fix GEO with GEO Optimization", why: `GEO score is ${p.geoScore}. Answer-first copy, FAQs and schema help AI assistants quote the site.`, href: links.geo };
  }
  if (seoLow) {
    return { label: "Fix top SEO issues", why: `SEO score is ${p.seoScore}. Open the Page Analyzer to work through the failed checks.`, href: links.analyzer };
  }
  if (!p.visibilitySetUp) {
    return { label: "Set up AI Visibility", why: "Track whether AI assistants mention and cite this brand.", href: links.visibility };
  }
  if (p.visibilityScore === null || olderThan(p.lastVisibilityAt, DASHBOARD_LIMITS.staleVisibilityDays, now)) {
    return { label: "Run AI Visibility", why: p.visibilityScore === null ? "Prompts are set up but there are no answers yet." : "The last AI Visibility run is over two weeks old.", href: links.visibility };
  }
  return { label: "Re-audit to track progress", why: "Scores look healthy. Re-run the audit after changes to see what moved.", href: links.audit };
}
