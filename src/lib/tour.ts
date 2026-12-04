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
    path: "/ai-rewrite", target: "ai-rewrite-editor", title: "Let AI suggest better copy",
    body: "Fill in the lit-up boxes: keyword, page title, meta description and the page's body text. Then click Suggest titles & metas, or Rewrite description for the body. Each suggestion is scored and fact-checked; click Use this to apply it.",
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
/** Set while the card is hidden with Esc; the Resume bar clears it. */
export const TOUR_PAUSED_KEY = "seo-studio:tour-paused";

/** The step to show, or null when the tour isn't running (bad or missing values end it). */
export function parseTourState(raw: string | null | undefined): number | null {
  if (raw == null) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n < TOUR_STEPS.length ? n : null;
}

/**
 * Where to place the tip card next to a highlighted box: below it if there's room, else above, else
 * beside it (tall targets like a whole form), else the bottom-right corner so it covers as little as possible.
 */
export function placeTip(target: { top: number; bottom: number; left: number; width: number }, viewport: { width: number; height: number }, tip = { width: 360, height: 220 }) {
  const margin = 12;
  const right = target.left + target.width;
  const centered = Math.max(margin, Math.min(target.left + target.width / 2 - tip.width / 2, viewport.width - tip.width - margin));
  const clampTop = (t: number) => Math.max(margin, Math.min(t, viewport.height - tip.height - margin));
  if (viewport.height - target.bottom >= tip.height + margin) return { top: target.bottom + margin, left: centered, side: "below" as const };
  if (target.top >= tip.height + margin * 2) return { top: target.top - tip.height - margin, left: centered, side: "above" as const };
  if (viewport.width - right >= tip.width + margin * 2) return { top: clampTop(target.top), left: right + margin, side: "right" as const };
  if (target.left >= tip.width + margin * 2) return { top: clampTop(target.top), left: target.left - tip.width - margin, side: "left" as const };
  return { top: viewport.height - tip.height - margin, left: viewport.width - tip.width - margin, side: "corner" as const };
}
