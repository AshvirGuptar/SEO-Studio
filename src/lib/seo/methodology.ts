/**
 * "How we measure": a plain-English entry for every check the Page Analyzer runs (SEO + GEO), with
 * what passes and why fixing it should help. Rendered by /guide/how-we-measure.
 *
 * methodology.test.ts keeps this in sync with the engine: every check id in analyze-page.ts, copy.ts,
 * slug.ts and geo.ts must have an entry here, and the weights must match what the engine emits.
 */
import { LIMITS } from "./copy";
import { GEO_LIMITS } from "./geo";
import { SLUG_MAX_WORDS } from "./slug";

/**
 * scored = counts toward the score whenever it runs.
 * bonus  = counts only when it passes; otherwise it's a suggestion that doesn't lower the score.
 * info   = shown for context, never scored.
 */
export type Scoring = "scored" | "bonus" | "info";

export interface MeasuredCheck {
  id: string;
  label: string;
  /** Weight the engine uses (1–10). For "info" checks, the weight shown in reports (not scored). */
  weight: number;
  scoring: Scoring;
  /** What passes (and what warns or fails). */
  measure: string;
  /** Why fixing it should help: the guidance behind the check. */
  why: string;
}

export interface MeasureGroup {
  id: string;
  score: "SEO" | "GEO";
  title: string;
  intro: string;
  checks: MeasuredCheck[];
}

const L = LIMITS;
const G = GEO_LIMITS;

export const MEASURE_GROUPS: MeasureGroup[] = [
  {
    id: "meta", score: "SEO", title: "Title & meta description",
    intro: "The title and meta description are what people see in search results, so they decide whether anyone clicks.",
    checks: [
      { id: "title-missing", label: "Title present", weight: 10, scoring: "scored", measure: "Fails when the page has no <title>.", why: "The title is the clickable headline in search results and one of the strongest signals of what the page is about." },
      { id: "title-length", label: "Title length", weight: 8, scoring: "scored", measure: `Passes at ${L.titleMinChars}–${L.titleMaxChars} characters and about ${L.titleMaxPx}px wide; warns when shorter or when it would be cut off.`, why: "Google cuts titles off at about 580px. A title that fits shows the whole message; a very short one wastes space." },
      { id: "title-keyword", label: "Keyword in title", weight: 9, scoring: "scored", measure: "Passes when the target keyword is in the first half of the title; warns when it's late; fails when it's missing.", why: "Searchers scan for the words they typed, and Google bolds them. Front-loaded keywords are seen even when the title is cut off." },
      { id: "title-caps", label: "Title casing", weight: 3, scoring: "scored", measure: "Warns when more than 60% of the letters are uppercase.", why: "All-caps titles read as spam and lower click-through." },
      { id: "title-repetition", label: "Repeated words", weight: 3, scoring: "scored", measure: "Warns when a word longer than 3 letters appears twice.", why: "Repetition looks like keyword stuffing and wastes limited space." },
      { id: "title-multiple", label: "Single title tag", weight: 3, scoring: "scored", measure: "Warns when the page has more than one <title>.", why: "Search engines pick one unpredictably; usually a theme or plugin bug." },
      { id: "title-ctr", label: "Click appeal", weight: 2, scoring: "bonus", measure: "Passes when the title has a number or a benefit/action word (best, new, guide, save…).", why: "Specific numbers and clear benefits tend to lift click-through rate." },
      { id: "meta-missing", label: "Meta description present", weight: 8, scoring: "scored", measure: "Fails when there's no meta description.", why: "Without one, Google picks arbitrary page text for the snippet." },
      { id: "meta-length", label: "Meta description length", weight: 6, scoring: "scored", measure: `Passes at ${L.metaMinChars}–${L.metaMaxChars} characters; warns when shorter or longer.`, why: "Long enough to sell the click, short enough not to be cut off." },
      { id: "meta-keyword", label: "Keyword in meta description", weight: 5, scoring: "scored", measure: "Warns when the keyword isn't in the description.", why: "Google bolds matching words in the snippet, which draws the eye." },
      { id: "meta-multiple", label: "Single meta description", weight: 3, scoring: "scored", measure: "Warns when there is more than one.", why: "Conflicting descriptions mean Google chooses for you." },
      { id: "meta-cta", label: "Call to action", weight: 2, scoring: "bonus", measure: "Passes when the description has an action verb (Shop, Learn, Discover…).", why: "Telling people what they'll get by clicking improves click-through." },
    ],
  },
  {
    id: "headings", score: "SEO", title: "Headings",
    intro: "Headings give the page an outline that people, screen readers and crawlers use to understand it.",
    checks: [
      { id: "h1-count", label: "Single H1", weight: 7, scoring: "scored", measure: "Passes with exactly one H1; warns with several; fails with none.", why: "The H1 is the page's main topic. One clear H1 avoids mixed signals." },
      { id: "h1-keyword", label: "Keyword in H1", weight: 6, scoring: "scored", measure: "Warns when the H1 doesn't contain the keyword.", why: "Confirms to visitors and search engines that the page matches the search." },
      { id: "heading-order", label: "Heading hierarchy", weight: 3, scoring: "scored", measure: "Warns when a level is skipped (H2 → H4).", why: "A logical outline helps accessibility and helps engines split the page into sections." },
      { id: "subheadings", label: "Subheadings", weight: 3, scoring: "scored", measure: "Warns when there are no H2s.", why: "Sections make the page scannable and let search engines match passages to queries." },
      { id: "heading-empty", label: "Empty headings", weight: 2, scoring: "scored", measure: "Warns when a heading tag has no text.", why: "Empty headings confuse screen readers and the page outline." },
    ],
  },
  {
    id: "content", score: "SEO", title: "Content & keywords",
    intro: "Enough useful, readable text that uses the words people search for.",
    checks: [
      { id: "content-length", label: "Word count", weight: 6, scoring: "scored", measure: "Page Analyzer: passes at 300+ words, warns at 150–299, fails below 150. (The Content Optimizer uses 150 for product descriptions.)", why: "Thin pages give search engines little to rank and shoppers little to decide on." },
      { id: "readability", label: "Readability (Flesch)", weight: 4, scoring: "scored", measure: "Flesch Reading Ease: passes at 60+, warns at 40–59, fails below 40.", why: "Easy reading keeps visitors on the page, and plain sentences are easier for AI answers to quote." },
      { id: "sentence-length", label: "Long sentences", weight: 2, scoring: "scored", measure: "Warns when more than 25% of sentences are over 25 words.", why: "Long sentences are the main cause of hard-to-read copy." },
      { id: "keyword-density", label: "Keyword density", weight: 5, scoring: "scored", measure: `Passes at ${L.densityMin}–${L.densityMax}%; warns below or above; fails at 0% or over ${L.densityStuffing}% (stuffing).`, why: "Using the keyword naturally confirms relevance; repeating it too often reads as spam and can be penalized." },
      { id: "keyword-early", label: "Keyword in first 100 words", weight: 4, scoring: "scored", measure: "Warns when the keyword isn't in the opening 100 words.", why: "The opening tells readers and engines immediately that the page matches the search." },
    ],
  },
  {
    id: "images", score: "SEO", title: "Images",
    intro: "Alt text describes images to screen readers and to search engines, which can't see them.",
    checks: [
      { id: "images", label: "Images", weight: 1, scoring: "info", measure: "A note when the page has no images.", why: "Visuals help engagement and can bring image-search traffic." },
      { id: "img-alt", label: "Image alt text", weight: 5, scoring: "scored", measure: "Passes when every image has an alt attribute; warns when some are missing; fails when over 30% are.", why: "Alt text is required for accessibility and is how image search understands a picture." },
      { id: "img-alt-keyword", label: "Keyword in an image alt", weight: 2, scoring: "bonus", measure: "Passes when at least one alt text mentions the keyword.", why: "A relevant, descriptive alt on the main image is another relevance signal (never stuff it)." },
    ],
  },
  {
    id: "links", score: "SEO", title: "Links",
    intro: "Links help crawlers discover pages and tell them what each linked page is about.",
    checks: [
      { id: "internal-links", label: "Internal links", weight: 4, scoring: "scored", measure: "Passes with 3+ links to other pages on the site.", why: "Internal links spread authority and help crawlers and shoppers find related pages." },
      { id: "external-links", label: "External links", weight: 1, scoring: "info", measure: "Counts outbound links and how many are nofollow.", why: "Context only; linking to good sources is covered by the GEO “Cites sources” check." },
      { id: "anchor-text", label: "Descriptive anchor text", weight: 3, scoring: "scored", measure: "Warns when links say “click here”, “read more” or nothing at all.", why: "Anchor text tells search engines (and screen-reader users) what the target page is about." },
    ],
  },
  {
    id: "technical", score: "SEO", title: "Technical",
    intro: "Settings that decide whether a page can be indexed and shown properly at all.",
    checks: [
      { id: "indexable", label: "Indexable", weight: 10, scoring: "scored", measure: "Fails when the robots meta tag says noindex.", why: "A noindex page can't appear in search at all; it's often left on by accident after launch." },
      { id: "canonical", label: "Canonical URL", weight: 5, scoring: "scored", measure: "Warns when there's no rel=canonical link.", why: "Tells engines which URL is the original, so filter and tracking variants don't split ranking signals." },
      { id: "viewport", label: "Mobile viewport", weight: 6, scoring: "scored", measure: "Fails without a viewport meta tag.", why: "Google indexes the mobile version first; without a viewport the page isn't mobile-friendly." },
      { id: "lang", label: "Language attribute", weight: 2, scoring: "scored", measure: "Warns when <html lang> is missing.", why: "Helps engines serve the page to the right language audience and helps screen readers." },
      { id: "structured-data", label: "Structured data", weight: 4, scoring: "scored", measure: "Warns when there is no JSON-LD.", why: "Schema.org markup makes pages eligible for rich results (price, stock, stars)." },
      { id: "favicon", label: "Favicon", weight: 1, scoring: "bonus", measure: "Passes when a favicon is declared.", why: "Google shows the favicon next to mobile results; a missing one looks unfinished." },
      { id: "html-size", label: "HTML size", weight: 2, scoring: "scored", measure: "Warns over 500 KB of HTML.", why: "Very large documents are slow to download and parse, especially on phones." },
    ],
  },
  {
    id: "social", score: "SEO", title: "Social sharing",
    intro: "How the page looks when someone shares it in a chat or social app.",
    checks: [
      { id: "open-graph", label: "Open Graph tags", weight: 3, scoring: "scored", measure: "Warns when og:title, og:description or og:image is missing.", why: "Shared links get a proper title, description and image instead of a bare URL." },
      { id: "twitter-card", label: "Twitter/X card", weight: 1, scoring: "bonus", measure: "Passes when twitter:card is set (falls back to Open Graph).", why: "Controls the preview card on X." },
    ],
  },
  {
    id: "url", score: "SEO", title: "URL",
    intro: "Short, readable URLs are easier to share, understand and crawl.",
    checks: [
      { id: "url-https", label: "HTTPS", weight: 6, scoring: "scored", measure: "Fails when the URL isn't HTTPS.", why: "HTTPS is a ranking signal, and browsers mark HTTP pages as “Not secure”." },
      { id: "url-params", label: "Query parameters", weight: 3, scoring: "scored", measure: "Warns when the URL has ?parameters.", why: "Parameters create duplicate versions of the same page." },
      { id: "url-length", label: "URL length", weight: 4, scoring: "scored", measure: "Passes up to 75 characters; warns up to 115; fails above.", why: "Short URLs are readable in results and easy to share." },
      { id: "url-depth", label: "Folder depth", weight: 2, scoring: "scored", measure: "Warns past 3 folder levels.", why: "Pages buried deep in the structure tend to be crawled less often." },
      { id: "url-case", label: "Lowercase", weight: 4, scoring: "scored", measure: "Warns on uppercase letters in the path.", why: "URLs are case-sensitive, so mixed case creates duplicate pages." },
      { id: "url-underscores", label: "Word separators", weight: 4, scoring: "scored", measure: "Warns on underscores.", why: "Google treats hyphens as word separators but not underscores." },
      { id: "url-special", label: "Special characters", weight: 3, scoring: "scored", measure: "Warns on spaces, encoded or special characters.", why: "They get percent-encoded into unreadable, error-prone links." },
      { id: "url-extension", label: "File extension", weight: 1, scoring: "info", measure: "A note when the URL ends in .html, .php and so on.", why: "Extensions tie URLs to a technology; harmless but unnecessary." },
      { id: "url-ids", label: "Opaque IDs", weight: 3, scoring: "scored", measure: "Warns on long numeric or hash IDs.", why: "IDs carry no meaning for people or search engines." },
      { id: "url-stopwords", label: "Stop words", weight: 1, scoring: "info", measure: "A note when the slug has words like “the”, “and”, “of”.", why: "They add length without meaning." },
      { id: "url-slug-words", label: "Slug word count", weight: 3, scoring: "scored", measure: `Warns over ${SLUG_MAX_WORDS} words in the slug.`, why: "Focused slugs are easier to read and remember." },
      { id: "url-keyword", label: "Keyword in URL", weight: 7, scoring: "scored", measure: "Warns when the slug doesn't contain the keyword.", why: "A keyword in the URL is a small relevance signal and shows in results. On existing pages, only change it with a 301 redirect." },
    ],
  },
  {
    id: "ai-access", score: "GEO", title: "AI access",
    intro: "AI answer engines can only cite what their crawlers are allowed to fetch and can actually read.",
    checks: [
      { id: "geo-ai-search-crawlers", label: "AI search crawlers allowed", weight: 10, scoring: "scored", measure: "Fails when robots.txt blocks any AI search crawler (OAI-SearchBot, ChatGPT-User, Claude-SearchBot, PerplexityBot…). Only a note for pasted HTML, where robots.txt isn't checked.", why: "These bots fetch pages to answer and cite them. Blocked means invisible in ChatGPT search, Perplexity and Claude answers, however good the page is." },
      { id: "geo-ai-training-crawlers", label: "AI training crawlers", weight: 1, scoring: "info", measure: "Lists training-only bots that are blocked (GPTBot, ClaudeBot, CCBot, Google-Extended…).", why: "Blocking training is a business choice. It doesn't stop AI search citations, but models may know less about your brand." },
      { id: "geo-snippet-controls", label: "Quotable by AI answers", weight: 8, scoring: "scored", measure: "Fails on nosnippet, max-snippet:0 or noindex.", why: "Snippet controls also remove the page from Google's AI Overviews." },
      { id: "geo-server-rendered", label: "Content in the HTML", weight: 8, scoring: "scored", measure: "Fails on an empty JavaScript app shell; warns under 80 words of HTML text.", why: "Most AI crawlers don't run JavaScript. If the text loads client-side, they see an empty page." },
      { id: "geo-llms-txt", label: "llms.txt", weight: 1, scoring: "bonus", measure: "Passes when the site publishes /llms.txt (checked by the Site Audit).", why: "An emerging, optional map of your key pages for AI tools. Nice to have; no major engine requires it yet." },
    ],
  },
  {
    id: "answer-ready", score: "GEO", title: "Answer-ready content",
    intro: "AI engines retrieve passages, not whole pages. Content that answers a question in a short, self-contained block is easy to lift and cite.",
    checks: [
      { id: "geo-summary-lead", label: "Answer-first opening", weight: 5, scoring: "scored", measure: `Passes when the first paragraph is ${G.leadMin}–${G.leadMax} words.`, why: "A concise summary up top is what AI overviews quote when someone asks what the page is about." },
      { id: "geo-question-headings", label: "Question-style headings", weight: 4, scoring: "scored", measure: "Passes when at least one H2–H4 is phrased as a question.", why: "People ask AI assistants questions. Headings that mirror them match those prompts directly." },
      { id: "geo-direct-answers", label: "Direct answers under questions", weight: 6, scoring: "scored", measure: `Passes when 60%+ of question headings are followed by a ${G.answerMin}–${G.answerMax} word paragraph.`, why: "A complete answer right under the question can be quoted as-is, with a citation back to you." },
      { id: "geo-lists-tables", label: "Lists & tables", weight: 3, scoring: "scored", measure: "Passes with at least one list (3+ items) or table.", why: "Specs, steps and comparisons in lists and tables are easy for machines to extract accurately." },
      { id: "geo-chunking", label: "Scannable sections", weight: 3, scoring: "scored", measure: `Warns when a section runs over ${G.sectionMax} words without a subheading.`, why: "Short, focused sections can each stand alone as an answer." },
      { id: "geo-paragraphs", label: "Paragraph length", weight: 2, scoring: "scored", measure: `Warns on paragraphs over ${G.longParagraph} words.`, why: "One idea per paragraph keeps each passage quotable." },
    ],
  },
  {
    id: "trust", score: "GEO", title: "Trust & citability",
    intro: "AI engines prefer sources that look accountable, current and specific.",
    checks: [
      { id: "geo-author", label: "Author / source shown", weight: 4, scoring: "scored", measure: "Warns when no author, byline or source is found (meta, schema or on the page).", why: "A named author or team is a basic credibility signal for people and AI engines." },
      { id: "geo-freshness", label: "Dates & freshness", weight: 4, scoring: "scored", measure: `Warns when there's no published/updated date, or it's over ${G.staleDays} days old.`, why: "AI answers favor current information, especially for products, prices and specs." },
      { id: "geo-citations", label: "Cites sources", weight: 3, scoring: "scored", measure: "Passes with 2+ outbound links; warns on 300+ word pages with fewer; a note on short pages.", why: "Linking to standards, manufacturers and studies backs up claims and makes the page a better source to cite." },
      { id: "geo-specifics", label: "Concrete facts & numbers", weight: 3, scoring: "scored", measure: "Passes with 3+ measurements, prices, percentages or durations.", why: "Specific figures are what AI answers quote. Vague copy gives them nothing to cite." },
    ],
  },
  {
    id: "entity", score: "GEO", title: "Entity & structured data",
    intro: "Structured data tells machines exactly what the page is and who is behind it.",
    checks: [
      { id: "geo-schema", label: "Content schema", weight: 5, scoring: "scored", measure: "Warns without a content-type schema (Product, Article, FAQPage, HowTo…).", why: "Explicit types remove guesswork about what the page describes, its price and its availability." },
      { id: "geo-faq-schema", label: "FAQ markup", weight: 2, scoring: "bonus", measure: "When the page has 2+ question headings: passes with FAQPage schema, otherwise a suggestion.", why: "Makes the page's questions and answers explicit to machines." },
      { id: "geo-entity", label: "Brand entity (sameAs)", weight: 3, scoring: "scored", measure: "Warns without Organization/Person schema that has sameAs links.", why: "sameAs links to official profiles help AI connect the page to your brand as a known entity." },
    ],
  },
];

export const MEASURED_CHECKS: MeasuredCheck[] = MEASURE_GROUPS.flatMap((g) => g.checks);
