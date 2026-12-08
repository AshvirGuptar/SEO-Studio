/**
 * Turns a fetched page's HTML into a GEO Optimization draft (the simple Markdown parseDraft() reads:
 * "#" headings, blank-line paragraphs, "- " lists) plus the facts the schema builder can pre-fill.
 * Keeps the main content and drops navigation, footers, scripts, forms and cookie banners.
 */
import * as cheerio from "cheerio";
import type { AnyNode, Element } from "domhandler";

export interface PageDraft {
  draft: string;
  /** Suggested target keyword: the H1, else the title before any " | Brand" suffix. */
  keyword: string;
  title: string;
  description: string;
  url: string;
  siteName: string;
  image: string;
  author: string;
  datePublished: string;
  words: number;
  /** Product details from JSON-LD, when the page has them. */
  product: { name: string; brand: string; sku: string; price: string; currency: string } | null;
}

export const DRAFT_IMPORT = {
  /** Keep the draft within what the GEO AI accepts (GEO_INPUT_LIMITS.maxChars). */
  maxChars: 30_000,
} as const;

const DROP = "script,style,noscript,template,svg,iframe,form,nav,header,footer,aside,button,select,[role=navigation],[role=banner],[role=contentinfo],[aria-hidden=true],[hidden]";
const NOISE = /(cookie|consent|newsletter|subscribe|breadcrumb|share|social|related|sidebar|menu|modal|popup|banner|comment)/i;

const squash = (s: string) => s.replace(/\s+/g, " ").trim();

export function htmlToDraft(html: string, pageUrl = ""): PageDraft {
  const $ = cheerio.load(html);
  const meta = (sel: string) => squash($(sel).first().attr("content") ?? "");
  const title = squash($("title").first().text());
  const description = meta('meta[name="description"]') || meta('meta[property="og:description"]');
  const siteName = meta('meta[property="og:site_name"]') || (title.includes("|") ? squash(title.split("|").pop()!) : "");
  const image = meta('meta[property="og:image"]');
  const author = meta('meta[name="author"]');
  const datePublished = meta('meta[property="article:published_time"]');
  const product = productFromJsonLd($);

  $(DROP).remove();
  $("[class],[id]").each((_, el) => {
    const e = el as Element;
    const tag = e.tagName?.toLowerCase();
    if (tag === "main" || tag === "article" || tag === "body" || tag === "html") return;
    // A wrapper around the main content (e.g. class="layout has-sidebar") is not noise.
    if ($(e).find("main, article").length) return;
    if (NOISE.test(`${e.attribs.class ?? ""} ${e.attribs.id ?? ""}`)) $(e).remove();
  });
  const root = $("main").first().length ? $("main").first() : $("article").first().length ? $("article").first() : $("body");

  const lines: string[] = [];
  const walk = (nodes: AnyNode[]) => {
    for (const node of nodes) {
      if (node.type !== "tag") continue;
      const el = node as Element;
      const tag = el.tagName.toLowerCase();
      const text = squash($(el).text());
      if (/^h[1-6]$/.test(tag)) {
        if (text) lines.push(`${"#".repeat(Math.min(Number(tag[1]), 4))} ${text}`, "");
      } else if (tag === "p" || tag === "blockquote") {
        if (text) lines.push(text, "");
      } else if (tag === "ul" || tag === "ol") {
        const items = $(el).children("li").map((_, li) => squash($(li).text())).get().filter(Boolean);
        if (items.length) lines.push(...items.map((i) => `- ${i}`), "");
      } else if (tag === "table") {
        const rows = $(el).find("tr").map((_, tr) => [$(tr).children("th,td").map((__, c) => squash($(c).text()).replace(/\|/g, "/")).get()]).get() as string[][];
        const good = rows.filter((r) => r.length >= 2);
        if (good.length) {
          lines.push(`| ${good[0].join(" | ")} |`, `| ${good[0].map(() => "---").join(" | ")} |`, ...good.slice(1).map((r) => `| ${r.join(" | ")} |`), "");
        }
      } else if (tag === "dl") {
        $(el).children("dt").each((_, dt) => {
          const dd = squash($(dt).next("dd").text());
          if (dd) lines.push(`- ${squash($(dt).text())}: ${dd}`);
        });
        lines.push("");
      } else {
        walk(el.children);
      }
    }
  };
  walk(root.toArray().flatMap((r) => (r as Element).children ?? []));

  let draft = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  if (draft.length > DRAFT_IMPORT.maxChars) {
    const cut = draft.lastIndexOf("\n\n", DRAFT_IMPORT.maxChars);
    draft = draft.slice(0, cut > 0 ? cut : DRAFT_IMPORT.maxChars).trim();
  }
  const h1 = draft.match(/^# (.+)$/m)?.[1] ?? "";
  const keyword = (h1 || title.split(/\s[|–—-]\s/)[0] || "").slice(0, 100);
  return {
    draft, keyword, title, description, url: pageUrl, siteName, image, author, datePublished,
    words: (draft.match(/[\p{L}\p{N}]+/gu) ?? []).length, product,
  };
}

function productFromJsonLd($: cheerio.CheerioAPI): PageDraft["product"] {
  const nodes: Record<string, unknown>[] = [];
  const collect = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(collect);
    else if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      nodes.push(o);
      if (o["@graph"]) collect(o["@graph"]);
    }
  };
  $('script[type="application/ld+json"]').each((_, s) => { try { collect(JSON.parse($(s).text())); } catch { /* bad JSON-LD: ignore */ } });
  const p = nodes.find((n) => [n["@type"]].flat().includes("Product"));
  if (!p) return null;
  const offer = [p.offers].flat()[0] as Record<string, unknown> | undefined;
  const brand = p.brand as Record<string, unknown> | string | undefined;
  const str = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
  return {
    name: str(p.name), brand: typeof brand === "string" ? brand : str(brand?.name), sku: str(p.sku),
    price: str(offer?.price), currency: str(offer?.priceCurrency),
  };
}
