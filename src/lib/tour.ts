/**
 * The interactive tour (started from /guide/demo, signed-in only). Each step points at an element
 * marked `data-tour="<target>"` on a real page and tells the person what to do there. Pure data plus
 * the step-state helpers; src/components/Tour.tsx renders it. tour.test.ts checks every target exists.
 */
export interface TourStep {
  path: string;
  target: string;
  title: string;
  body: string;
  /** Shown when the target isn't on screen yet (e.g. before a report has run). */
  waiting?: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    path: "/", target: "workspace", title: "This is your workspace",
    body: "Each project gets a card with its SEO, GEO and AI visibility scores and the one thing to do next. Let's fill it with your own site.",
    waiting: "Your workspace appears here once you're signed in.",
  },
  {
    path: "/projects", target: "quick-report", title: "Get a full report from a link",
    body: "Paste one of your pages (a product or blog page works well) and click Get full report. It runs every SEO and GEO check and saves the report to a project for that site. Try it, then come back and press Next.",
  },
  {
    path: "/analyzer", target: "analyzer-form", title: "Analyze any page",
    body: "The Page Analyzer shows the same checks without saving. Paste a link here, add a target keyword if you have one, and click Analyze page. Fixes are listed in priority order.",
  },
  {
    path: "/analyzer", target: "save-to-project", title: "Save it to track progress",
    body: "Click Save to project and pick your project. Saving the same page again after you change it shows exactly what improved.",
    waiting: "Run an analysis above first: the Save to project button appears with the report.",
  },
  {
    path: "/ai-rewrite", target: "ai-rewrite-panel", title: "Let AI suggest better copy",
    body: "Fill in the keyword, page title and description below, then click Suggest titles & metas. Each suggestion is scored and fact-checked; click Use this to put it in the field.",
  },
  {
    path: "/geo-optimization", target: "geo-quick-optimize", title: "Optimize for AI answers",
    body: "Paste the same link and click Quick optimize. The page's copy loads into the editor with its GEO score, and the FAQ, Schema and AI access tabs are filled in for you.",
  },
  {
    path: "/ai-visibility", target: "visibility-setup", title: "See what AI assistants say about you",
    body: "Add the questions your customers ask and your competitors, click Save setup, then Run now to see whether AI assistants mention and cite your brand.",
  },
  {
    path: "/projects", target: "projects-list", title: "Everything is saved here",
    body: "Open a project to see its score history and what changed between audits. That's the whole cycle: audit, fix, re-check. You're all set!",
  },
];

export const TOUR_STORAGE_KEY = "seo-studio:tour";

/** The step to show, or null when the tour isn't running (bad or missing values end it). */
export function parseTourState(raw: string | null | undefined): number | null {
  if (raw == null) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n < TOUR_STEPS.length ? n : null;
}

/** Where to place the tip card next to a highlighted box: below it if there's room, else above. */
export function placeTip(target: { top: number; bottom: number; left: number; width: number }, viewport: { width: number; height: number }, tip = { width: 360, height: 220 }) {
  const margin = 12;
  const below = viewport.height - target.bottom >= tip.height + margin;
  const top = below ? target.bottom + margin : Math.max(margin, target.top - tip.height - margin);
  const left = Math.min(Math.max(margin, target.left + target.width / 2 - tip.width / 2), viewport.width - tip.width - margin);
  return { top, left: Math.max(margin, left), side: below ? ("below" as const) : ("above" as const) };
}
