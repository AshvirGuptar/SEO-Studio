/**
 * Guided demo: the fictional "Example PC" store's Aurora 12GB product page, before and after the GEO
 * Optimization fixes. Pure (no React, no network, no AI) and safe to import in the browser; scoring the
 * composed HTML happens on the server (src/lib/demo/score.ts) because extract.ts needs Node.
 *
 * The answer-first rewrite and the AI Visibility answers are PREPARED examples, written by hand for
 * the demo, so the walkthrough never calls the Claude API. Everything else (schema, robots.txt, FAQ
 * markup from the page's own Q&A, every score) comes from the real engine.
 */
import { parseDraft, extractFaqs, type DraftBlock } from "../seo/geo-optimize";
import { buildFaqPage, buildOrganization, buildProduct, jsonLdScript, type JsonLd } from "../seo/schema";
import { buildAiRobots, defaultPolicy } from "../seo/ai-access";
import type { PromptAnswer, TrackedBrand } from "../seo/visibility";

export const DEMO = {
  store: "Example PC",
  domain: "example-pc.com",
  url: "https://example-pc.com/products/aurora-12gb-graphics-card",
  keyword: "1440p graphics card",
  product: "Aurora 12GB 1440p Graphics Card",
} as const;

// ---------- Page copy (simple Markdown, the format GEO Optimization's rewrite panel uses) ----------

/** The page as the store published it: one long marketing paragraph, specs run together, no questions. */
export const BEFORE_COPY = `# Aurora 12GB 1440p Graphics Card

The Aurora 12GB is the graphics card that gamers have been waiting for, combining cutting-edge performance with whisper-quiet cooling and a sleek design that looks amazing in any build, and whether you are playing the latest competitive shooters or exploring vast open worlds you will enjoy smooth frame rates and stunning visuals, with 12 GB of GDDR6X memory, a 2,610 MHz boost clock and support for ray tracing and AI upscaling, all backed by our 3-year warranty and the friendly Example PC support team that has helped thousands of builders since 2012, so upgrade your rig today and see what you have been missing.

## Specifications

Memory 12 GB GDDR6X, boost clock 2,610 MHz, PCIe 4.0 x16, 285 mm long, 2.5-slot cooler, 250 W board power, 650 W power supply recommended, one 16-pin power connector, 3 x DisplayPort 1.4a and 1 x HDMI 2.1 outputs.

## Shipping & returns

Orders placed before 3 pm ship the same day. Returns are accepted within 30 days in the original packaging. Price: $549.`;

/**
 * PREPARED example of what GEO Optimization's answer-first rewrite (Claude) returns for BEFORE_COPY:
 * a summary lead, question headings with 25–90 word direct answers, and specs as a list. It keeps every
 * number and adds none (checked by the real fact checker in the tests and in the demo).
 */
export const AFTER_COPY = `# Aurora 12GB 1440p Graphics Card

The Aurora 12GB is a 1440p graphics card with 12 GB of GDDR6X memory and a 2,610 MHz boost clock. It costs $549, comes with a 3-year warranty, and runs smooth, high frame rates in current games at 1440p.

## Is the Aurora 12GB good for 1440p gaming?

Yes. The Aurora 12GB is built for 1440p gaming: 12 GB of GDDR6X memory leaves room for high-resolution textures, and the 2,610 MHz boost clock keeps frame rates smooth in competitive shooters and open-world games. Ray tracing and AI upscaling are supported for extra detail and speed.

## Will the Aurora 12GB fit in my case?

Check two measurements before you buy. The card is 285 mm long and uses a 2.5-slot cooler, so your case needs at least 285 mm of graphics card clearance and three free expansion slots. It connects through a standard PCIe 4.0 x16 slot.

## What power supply does the Aurora 12GB need?

We recommend a 650 W power supply. The card draws 250 W of board power and uses one 16-pin power connector, so make sure your power supply has that cable or the adapter that came with it. Most quality 650 W units from the last few years are fine.

## Specifications

- Memory: 12 GB GDDR6X
- Boost clock: 2,610 MHz
- Interface: PCIe 4.0 x16
- Length: 285 mm, 2.5-slot cooler
- Board power: 250 W (650 W power supply recommended, one 16-pin connector)
- Outputs: 3 x DisplayPort 1.4a, 1 x HDMI 2.1

## When will my order ship, and can I return it?

Orders placed before 3 pm ship the same day. You can return the card within 30 days in its original packaging. Example PC has helped thousands of builders since 2012, and our support team can help if anything goes wrong with your order.`;

// ---------- The fixes ----------

export type FixId = "access" | "rewrite" | "schema" | "trust";

export interface Fix {
  id: FixId;
  title: string;
  /** Which GEO Optimization panel (or Guide checklist) makes this fix. */
  tool: string;
  /** "free" = rule-based, runs for everyone. "ai" = the live version calls Claude (UW account). */
  kind: "free" | "ai";
  summary: string;
  /** Check ids this fix is aimed at, so the demo can show what it changed. */
  targets: string[];
}

export const FIXES: Fix[] = [
  { id: "access", title: "Let AI search crawlers in", tool: "AI access kit", kind: "free",
    summary: "The store's robots.txt blocks every AI bot, including the search bots that ChatGPT search, Perplexity and Claude use to read and cite pages. The kit rewrites the AI section: search bots allowed, training bots left as the owner chooses.",
    targets: ["geo-ai-search-crawlers"] },
  { id: "rewrite", title: "Rewrite the copy answer-first", tool: "Answer-first rewrite", kind: "ai",
    summary: "A short summary up top, headings phrased as the questions shoppers ask, a 25–90 word answer under each, and the specs as a list. Every number is kept and none is added.",
    targets: ["geo-summary-lead", "geo-question-headings", "geo-direct-answers", "geo-lists-tables", "content-length"] },
  { id: "schema", title: "Add Product, Organization and FAQ schema", tool: "Schema builder + FAQ", kind: "free",
    summary: "Product JSON-LD (price, stock, brand), Organization with sameAs links to official profiles, and FAQPage markup built from the question-and-answer sections already on the page.",
    targets: ["geo-schema", "geo-entity", "geo-faq-schema", "structured-data"] },
  { id: "trust", title: "Show who wrote it and when", tool: "GEO checklist (Guide)", kind: "free",
    summary: "A visible byline and “Updated” date, plus links to the standards behind the specs. These are edits the store makes by hand, following the Guide's GEO checklist.",
    targets: ["geo-author", "geo-freshness", "geo-citations"] },
];

export const ALL_FIXES: FixId[] = FIXES.map((f) => f.id);

/** Stable key for a set of applied fixes ("access+schema"), used to look up precomputed scores. */
export function fixKey(applied: Iterable<FixId>): string {
  const set = new Set(applied);
  return ALL_FIXES.filter((id) => set.has(id)).join("+") || "none";
}

/** Every subset of the fixes (16), so the server can score each one ahead of time. */
export function allFixCombos(): FixId[][] {
  return Array.from({ length: 1 << ALL_FIXES.length }, (_, mask) => ALL_FIXES.filter((_, i) => mask & (1 << i)));
}

// ---------- robots.txt ----------

/** The store blocked "AI bots" wholesale, which also blocks the AI search crawlers that cite pages. */
export const ROBOTS_BEFORE = `User-agent: *
Disallow: /cart
Disallow: /checkout

# Block AI bots
User-agent: GPTBot
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: ClaudeBot
User-agent: Claude-SearchBot
User-agent: PerplexityBot
User-agent: CCBot
Disallow: /

Sitemap: https://example-pc.com/sitemap.xml
`;

/** The AI access kit's output for ROBOTS_BEFORE: search bots allowed, training bots allowed (the default). */
export const ROBOTS_AFTER = buildAiRobots({ policy: defaultPolicy(false), existing: ROBOTS_BEFORE, sitemapUrl: "https://example-pc.com/sitemap.xml" });

// ---------- Schema ----------

export function demoSchemas(withFaq: boolean): JsonLd[] {
  const product = buildProduct({
    name: DEMO.product, url: DEMO.url, image: "https://example-pc.com/img/aurora-12gb.webp", brand: DEMO.store,
    description: "A 1440p graphics card with 12 GB of GDDR6X memory, a 2,610 MHz boost clock and a 3-year warranty.",
    sku: "AUR-12", gtin: "", price: "549.00", currency: "USD", availability: "InStock", condition: "NewCondition",
  });
  const org = buildOrganization({
    name: DEMO.store, url: "https://example-pc.com", logo: "https://example-pc.com/logo.png",
    description: "Online store for PC parts and custom builds.", email: "", telephone: "",
    sameAs: "https://www.linkedin.com/company/example-pc\nhttps://www.youtube.com/@examplepc\nhttps://x.com/examplepc",
  });
  const faqs = withFaq ? extractFaqs(AFTER_COPY) : [];
  return faqs.length ? [product, org, buildFaqPage(faqs)] : [product, org];
}

// ---------- HTML ----------

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Renders parsed draft blocks as HTML, the way a store's CMS would publish them. */
export function blocksToHtml(blocks: DraftBlock[]): string {
  return blocks.map((b) => {
    if (b.type === "heading") return `<h${b.level}>${esc(b.text)}</h${b.level}>`;
    if (b.type === "paragraph") return `<p>${esc(b.text)}</p>`;
    if (b.type === "list") return `<ul>${b.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
    return `<table>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>`;
  }).join("\n");
}

/**
 * The full product page HTML with a set of fixes applied. `updated` (YYYY-MM-DD) is the date the trust
 * fix shows; the server passes today's date so the freshness check reflects "just updated".
 */
export function demoPageHtml(applied: Iterable<FixId>, updated: string): string {
  const fixes = new Set(applied);
  const copy = fixes.has("rewrite") ? AFTER_COPY : BEFORE_COPY;
  const blocks = parseDraft(copy).blocks;
  const [h1, ...rest] = blocks;
  const byline = fixes.has("trust")
    ? `<div class="byline">Example PC hardware team · Updated <time datetime="${esc(updated)}">${esc(updated)}</time></div>`
    : "";
  const sources = fixes.has("trust")
    ? `<section><h2>Sources</h2><ul><li><a href="https://pcisig.com/specifications">PCI Express 4.0 specification (PCI-SIG)</a></li><li><a href="https://vesa.org/displayport-developer/">DisplayPort 1.4a standard (VESA)</a></li><li><a href="https://www.hdmi.org/spec/hdmi2_1">HDMI 2.1 specification (HDMI Forum)</a></li></ul></section>`
    : "";
  const schema = fixes.has("schema") ? demoSchemas(fixes.has("rewrite")).map(jsonLdScript).join("\n") : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Aurora 12GB 1440p Graphics Card | Example PC</title>
<meta name="description" content="Shop the Aurora 12GB 1440p graphics card: 12 GB GDDR6X, 2,610 MHz boost clock, quiet cooling and a 3-year warranty. Ships the same day.">
<link rel="canonical" href="${DEMO.url}">
<link rel="icon" href="/favicon.ico">
<meta property="og:title" content="Aurora 12GB 1440p Graphics Card | Example PC">
<meta property="og:description" content="12 GB GDDR6X, 2,610 MHz boost clock, 3-year warranty.">
<meta property="og:image" content="https://example-pc.com/img/aurora-12gb.webp">
${schema}
</head>
<body>
<header><nav><a href="/">Example PC</a> <a href="/graphics-cards">Graphics cards</a> <a href="/pc-builds">Custom PC builds</a> <a href="/support">Support</a></nav></header>
<main>
${h1 ? blocksToHtml([h1]) : ""}
${byline}
<img src="/img/aurora-12gb.webp" alt="Aurora 12GB 1440p graphics card with triple fans, angled view">
${blocksToHtml(rest)}
${sources}
</main>
<footer><a href="/shipping">Shipping</a> <a href="/returns">Returns</a></footer>
</body>
</html>`;
}

// ---------- AI Visibility (prepared example run) ----------

export const DEMO_BRANDS: TrackedBrand[] = [
  { name: "Example PC", aliases: [], domains: ["example-pc.com"], own: true },
  { name: "Newegg", aliases: [], domains: ["newegg.com"], own: false },
  { name: "Micro Center", aliases: [], domains: ["microcenter.com"], own: false },
  { name: "Best Buy", aliases: [], domains: ["bestbuy.com"], own: false },
  { name: "Amazon", aliases: [], domains: ["amazon.com"], own: false },
];

const src = (url: string, title: string) => ({ url, title });

/**
 * PREPARED example answers (hand-written, NOT from a real AI run) showing how an AI Visibility report
 * reads. They're scored by the real visibility engine in the demo.
 */
export const DEMO_ANSWERS: { prompt: string; answer: PromptAnswer }[] = [
  {
    prompt: "best graphics card for 1440p gaming",
    answer: {
      answer: "For 1440p, look for 12 GB or more of video memory. Popular picks are stocked at Newegg and Micro Center, and Best Buy often has open-box deals.",
      citations: [src("https://www.newegg.com/p/pl?d=1440p+graphics+card", "1440p graphics cards | Newegg"), src("https://www.microcenter.com/category/4294966937/video-cards", "Video cards | Micro Center")],
      sources: [src("https://www.newegg.com/", "Newegg"), src("https://www.microcenter.com/", "Micro Center"), src("https://www.bestbuy.com/", "Best Buy")],
    },
  },
  {
    prompt: "where is the best place to buy a graphics card online",
    answer: {
      answer: "Newegg and Amazon have the widest selection. Specialist stores like Example PC are worth checking for build advice and same-day shipping.",
      citations: [src("https://www.newegg.com/", "Newegg"), src("https://www.amazon.com/", "Amazon")],
      sources: [src("https://www.newegg.com/", "Newegg"), src("https://www.amazon.com/", "Amazon"), src("https://example-pc.com/", "Example PC")],
    },
  },
  {
    prompt: "will a 285 mm graphics card fit in a mid tower case",
    answer: {
      answer: "Most mid towers fit cards up to about 300 mm, but check your case's listed GPU clearance. Retailer spec pages, such as Micro Center's, list card length.",
      citations: [src("https://www.microcenter.com/", "Micro Center")],
      sources: [src("https://www.microcenter.com/", "Micro Center")],
    },
  },
  {
    prompt: "what power supply do I need for a 250 W graphics card",
    answer: {
      answer: "A quality 650 W power supply is the usual recommendation for a card with 250 W of board power. Example PC's product pages list a recommended wattage for each card.",
      citations: [],
      sources: [src("https://example-pc.com/products/aurora-12gb-graphics-card", "Aurora 12GB | Example PC")],
    },
  },
  {
    prompt: "best online store for PC parts with fast shipping",
    answer: {
      answer: "Amazon and Newegg offer fast shipping on most parts. Best Buy has in-store pickup, and Micro Center has same-day pickup near its stores.",
      citations: [src("https://www.amazon.com/", "Amazon"), src("https://www.bestbuy.com/", "Best Buy")],
      sources: [src("https://www.amazon.com/", "Amazon"), src("https://www.bestbuy.com/", "Best Buy"), src("https://www.microcenter.com/", "Micro Center")],
    },
  },
];
