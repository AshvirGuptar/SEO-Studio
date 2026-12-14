/**
 * Records the SEO & GEO Studio demo video (TCSS 490 Artifact 5).
 *
 *   npx tsx demo/record.ts             build the app, record, encode demo/seo-geo-studio-demo.mp4
 *   npx tsx demo/record.ts --no-build  reuse an existing .next build made with the same settings
 *   npx tsx demo/record.ts --poster-only  just remake the README thumbnail from the existing video
 *
 * The app runs locally against a throwaway database (PGlite) with one signed-in demo account.
 * Live-page fetches are answered from demo/sample-page.html (a fictional store), and AI calls go to
 * demo/fake-claude.mjs, which streams pre-written answers. Nothing calls the real Claude API.
 * Captions are drawn on screen while recording and also saved as a subtitle (CC) track.
 * The script fails if the video isn't 60–120 seconds long.
 */
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { createHmac } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Locator, type Page } from "playwright";
import { PGlite } from "@electric-sql/pglite";
import { htmlToDraft } from "../src/lib/seo/html-to-draft";
import { analyzePage } from "../src/lib/seo/analyze-page";

const ROOT = join(__dirname, "..");
const DEMO = __dirname;
const WORK = join(ROOT, ".data", "demo-video");
const OUT = join(DEMO, "seo-geo-studio-demo.mp4");
const SRT = join(DEMO, "seo-geo-studio-demo.srt");
const POSTER = join(DEMO, "seo-geo-studio-demo.jpg");
/** Copy served by the live site (GitHub won't play videos this size in its file viewer). */
const PUBLIC_COPY = join(ROOT, "public", "videos", "seo-geo-studio-demo.mp4");
/** Second of the video used as the README thumbnail (the Page Analyzer scores). */
const POSTER_AT = 13;
const PORT = 3200, AI_PORT = 4012, B = `http://localhost:${PORT}`;
const SECRET = "demo-video-secret-0123456789abcdefghijklmnopqrstuvwxyz";
const PAGE_URL = "https://northpeak.example/trail-runner-2";
const SIZE = { width: 1280, height: 720 };
const LIMITS = { minSec: 60, maxSec: 120 };

const env = {
  ...process.env,
  DATABASE_URL: `pglite://${join(WORK, "db")}`,
  BETTER_AUTH_SECRET: SECRET,
  BETTER_AUTH_URL: B,
  ADMIN_EMAILS: "demo@northpeak.example",
  ANTHROPIC_API_KEY: "demo-not-a-real-key",
  ANTHROPIC_BASE_URL: `http://localhost:${AI_PORT}`,
  NEXT_TELEMETRY_DISABLED: "1",
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const children: ChildProcess[] = [];
const cleanup = () => children.forEach((c) => { try { c.kill(); } catch { /* already gone */ } });
process.on("exit", cleanup);

async function waitFor(url: string, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try { if ((await fetch(url)).status < 500) return; } catch { /* not up yet */ }
    await sleep(1000);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

// ---------- 1. App, database and the stand-in AI ----------

async function setUp(build: boolean) {
  rmSync(join(WORK, "db"), { recursive: true, force: true });
  mkdirSync(WORK, { recursive: true });
  if (build) execFileSync("npm", ["run", "build"], { cwd: ROOT, env, stdio: "inherit" });
  else execFileSync("node", ["scripts/migrate.mjs"], { cwd: ROOT, env, stdio: "inherit" });

  const db = new PGlite(join(WORK, "db"));
  await db.query(`insert into "user"(id,name,email,role,status) values('u-demo','Demo Admin','demo@northpeak.example','admin','active')`);
  await db.query(`insert into session(id,token,user_id,expires_at) values('s-demo','tok-demo','u-demo', now() + interval '1 day')`);
  await db.close();

  children.push(spawn("node", [join(DEMO, "fake-claude.mjs"), String(AI_PORT)], { stdio: "ignore" }));
  children.push(spawn("npx", ["next", "start", "-p", String(PORT)], { cwd: ROOT, env, stdio: "ignore" }));
  await waitFor(B);
}

// ---------- 2. Captions (on screen + subtitle file) ----------

type Cue = { start: number; end: number; text: string };
const cues: Cue[] = [];
let t0 = 0;
const now = () => (Date.now() - t0) / 1000;

async function caption(page: Page, text: string) {
  const last = cues.at(-1);
  if (last && last.end < 0) last.end = now();
  cues.push({ start: now(), end: -1, text });
  await drawCaption(page, text);
}
async function drawCaption(page: Page, text: string) {
  await page.evaluate((t) => {
    let el = document.getElementById("demo-caption");
    if (!el) {
      el = document.createElement("div");
      el.id = "demo-caption";
      el.setAttribute("aria-hidden", "true");
      Object.assign(el.style, {
        position: "fixed", left: "50%", bottom: "22px", transform: "translateX(-50%)", zIndex: "2147483647",
        maxWidth: "1100px", padding: "12px 22px", borderRadius: "14px", background: "rgba(10,10,12,0.88)",
        color: "#fafafa", font: "500 21px/1.35 system-ui, -apple-system, Segoe UI, sans-serif", textAlign: "center",
        boxShadow: "0 8px 30px rgba(0,0,0,0.45)", border: "1px solid rgba(241,90,41,0.55)", pointerEvents: "none",
      });
      document.body.appendChild(el);
    }
    el.textContent = t;
  }, text);
}
/** Full page loads drop the overlay; put the current caption back. */
async function go(page: Page, path: string) {
  await page.goto(B + path, { waitUntil: "networkidle" });
  const cur = cues.at(-1);
  if (cur) await drawCaption(page, cur.text);
}

const srtTime = (s: number) => {
  const ms = Math.max(0, Math.round(s * 1000));
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};

// ---------- 3. Visible mouse + typing ----------

async function click(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error("Nothing to click");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 18 });
  await sleep(250);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}
async function type(page: Page, target: Locator, text: string) {
  await click(page, target);
  await target.fill("");
  await target.pressSequentially(text, { delay: 28 });
}
async function scrollBy(page: Page, dy: number) {
  for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, dy / 10); await sleep(35); }
}
const CURSOR = `
  addEventListener("DOMContentLoaded", () => {
    const d = document.createElement("div");
    Object.assign(d.style, { position: "fixed", width: "18px", height: "18px", marginLeft: "-9px", marginTop: "-9px",
      borderRadius: "50%", background: "rgba(241,90,41,0.9)", boxShadow: "0 0 0 4px rgba(241,90,41,0.25)",
      zIndex: "2147483647", pointerEvents: "none", left: "-40px", top: "-40px", transition: "transform .12s" });
    document.body.appendChild(d);
    addEventListener("mousemove", (e) => { d.style.left = e.clientX + "px"; d.style.top = e.clientY + "px"; }, true);
    addEventListener("mousedown", () => { d.style.transform = "scale(0.7)"; }, true);
    addEventListener("mouseup", () => { d.style.transform = ""; }, true);
  });`;

/** The app's logo (src/components/Logo.tsx): orange gradient tile with a rising trend arrow. */
const LOGO = `<svg width="72" height="72" viewBox="0 0 32 32" aria-hidden="true">
  <defs><linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ff7a45"/><stop offset="0.55" stop-color="#f15a29"/><stop offset="1" stop-color="#c9441a"/>
  </linearGradient></defs>
  <rect width="32" height="32" rx="9" fill="url(#logo-g)"/>
  <path d="M8 21.5l5-5 4 3.5 7-8" fill="none" stroke="#0b0b0c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M19.5 12H24v4.5" fill="none" stroke="#0b0b0c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

function card(title: string, lines: string[]) {
  return `<!doctype html><html><body style="margin:0;height:100vh;display:grid;place-items:center;background:#0b0b0d;
    color:#fafafa;font-family:system-ui,-apple-system,Segoe UI,sans-serif">
    <div style="text-align:center;max-width:980px;padding:0 40px">
      <div style="margin-bottom:26px">${LOGO}</div>
      <h1 style="font-size:54px;margin:0 0 18px;letter-spacing:-1px">${title}</h1>
      ${lines.map((l, i) => `<p style="font-size:${i ? 22 : 28}px;margin:10px 0;color:${i ? "#a1a1aa" : "#e4e4e7"}">${l}</p>`).join("")}
    </div></body></html>`;
}

// ---------- 4. The demo ----------

async function record() {
  const html = readFileSync(join(DEMO, "sample-page.html"), "utf8");
  const live = analyzePage(html, { url: PAGE_URL });
  const imported = { ...htmlToDraft(html, PAGE_URL), liveGeoScore: live.geo?.summary.score ?? null, liveSeoScore: live.summary.score };

  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: SIZE, recordVideo: { dir: WORK, size: SIZE } });
  const token = `tok-demo.${createHmac("sha256", SECRET).update("tok-demo").digest("base64")}`;
  await context.addCookies([{ name: "better-auth.session_token", value: encodeURIComponent(token), domain: "localhost", path: "/" }]);
  await context.addInitScript(CURSOR);
  // The sample store isn't a real site: answer the app's page fetches with the sample page.
  await context.route("**/api/analyze", async (r) => {
    const body = JSON.parse(r.request().postData() || "{}");
    r.fulfill({ response: await r.fetch({ postData: JSON.stringify({ html, url: body.url ?? PAGE_URL }) }) });
  });
  await context.route("**/api/geo/import", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify(imported) }));

  const page = await context.newPage();
  t0 = Date.now();

  // Title (5 s)
  await page.setContent(card("SEO &amp; GEO Studio", [
    "Audit and fix web pages for Google and for AI assistants",
    "TCSS 490 · Artifact 5 moonshot · Next.js, TypeScript and the Claude API",
  ]));
  await caption(page, "SEO & GEO Studio checks how well a page ranks on Google (SEO) and how likely AI assistants are to quote it (GEO).");
  await sleep(5500);

  // Page Analyzer (~16 s)
  await go(page, "/analyzer");
  await caption(page, "Page Analyzer: paste a page's link and get an SEO score and a GEO score.");
  await type(page, page.locator("#url"), PAGE_URL);
  await click(page, page.getByRole("button", { name: "Analyze page" }));
  await page.getByRole("button", { name: /SEO · \d+ issues/ }).waitFor({ timeout: 30000 });
  await sleep(1800);
  await caption(page, "Every check says what failed and how to fix it, most important first.");
  await scrollBy(page, 420);
  await sleep(2600);
  await click(page, page.getByRole("button", { name: /GEO \/ AI ·/ }));
  await caption(page, "The GEO tab checks what AI answer engines need: crawler access, answer-first copy, trust signals and schema.");
  await sleep(3800);

  // Quick report (~11 s)
  await go(page, "/projects");
  await caption(page, "Quick report: one link gives a full SEO + GEO report, saved to that site's project for tracking over time.");
  const qr = page.locator("[data-tour=quick-report]");
  await type(page, qr.locator("input").first(), PAGE_URL);
  await click(page, qr.getByRole("button", { name: "Get full report" }));
  await page.waitForURL(/\/audits\//, { timeout: 30000 });
  await drawCaption(page, cues.at(-1)!.text);
  await sleep(3500);
  await scrollBy(page, 350);
  await sleep(1800);

  // AI Rewrite (~17 s)
  await go(page, "/ai-rewrite");
  await caption(page, "AI Rewrite (Premium): Claude suggests better titles and meta descriptions from the page's own facts.");
  await type(page, page.locator("#kw"), "trail running shoes");
  await type(page, page.locator("main input.input").nth(1), "Trail Runner 2 | Northpeak");
  await type(page, page.locator("main textarea").first(), "Our lightest trail shoe. 270 grams, 6 mm drop, Vibram outsole.");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await sleep(500);
  await click(page, page.getByRole("button", { name: "Suggest titles & metas" }));
  await page.getByRole("button", { name: /Use this|Use anyway/ }).first().waitFor({ timeout: 30000 });
  await caption(page, "Each suggestion is re-scored and fact-checked. Ones that add facts not on the page, like \"free shipping\", are flagged.");
  await page.getByText("Trail Runner 2 with Free Shipping").evaluate((e) => e.scrollIntoView({ block: "center", behavior: "smooth" }));
  await sleep(4500);
  await click(page, page.getByRole("button", { name: "Use this" }).first());
  await sleep(1500);

  // GEO Optimization (~19 s)
  await go(page, "/geo-optimization");
  await caption(page, "GEO Optimization: Quick optimize loads a page's copy, scores it, and fills in FAQ, schema and AI-crawler rules.");
  await sleep(1500);
  await type(page, page.locator("#geo-quick-url"), PAGE_URL);
  await click(page, page.getByRole("button", { name: "Quick optimize" }));
  await page.getByRole("button", { name: /Accept rewrite|Accept anyway/ }).waitFor({ timeout: 30000 });
  await caption(page, "Claude rewrites it answer-first. The diff shows every change, the GEO score before and after, and a fact check.");
  await page.getByRole("heading", { name: "Review the rewrite" }).evaluate((e) => e.scrollIntoView({ block: "start", behavior: "smooth" }));
  await sleep(600);
  await scrollBy(page, -90);
  await sleep(3600);
  await scrollBy(page, 420);
  await sleep(1600);
  await click(page, page.getByRole("button", { name: /Accept rewrite|Accept anyway/ }));
  await caption(page, "Accepting it updates the draft and its GEO score. Nothing changes on your site until you copy it there.");
  await page.getByText("GEO score (copy)").evaluate((e) => e.scrollIntoView({ block: "center", behavior: "smooth" }));
  await sleep(3200);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await sleep(500);
  await click(page, page.getByRole("tab", { name: /Schema/ }));
  await caption(page, "The Schema tab builds structured data (Product, Organization, Article) and validates it before you copy it.");
  await sleep(3000);

  // Guided demo: before/after and AI Visibility (~18 s)
  await go(page, "/guide/demo");
  await caption(page, "The guided demo shows the full cycle on a sample store: audit, fix, re-score.");
  await page.locator("#demo-steps").scrollIntoViewIfNeeded();
  await click(page, page.locator("#demo-steps button").nth(1));
  await sleep(1200);
  await click(page, page.getByRole("button", { name: "Apply all fixes" }));
  await sleep(1800);
  await click(page, page.locator("#demo-steps button").nth(2));
  await caption(page, "Re-scoring shows exactly which checks changed after the fixes.");
  await sleep(3200);
  await click(page, page.locator("#demo-steps button").nth(3));
  await caption(page, "AI Visibility asks AI assistants your customers' questions and tracks whether they name and cite your brand.");
  await sleep(2000);
  await scrollBy(page, 380);
  await sleep(3000);

  // Hands-on tour (~9 s)
  await go(page, "/guide/demo");
  await caption(page, "A hands-on tour points at each box and button, so new users learn by doing it on their own site.");
  await click(page, page.getByRole("button", { name: "Start the tour" }));
  await page.locator("[role=dialog][aria-labelledby=tour-title]").waitFor({ timeout: 20000 });
  await drawCaption(page, cues.at(-1)!.text);
  await sleep(3200);
  await click(page, page.locator("[role=dialog][aria-labelledby=tour-title]").getByRole("button", { name: /Next/ }));
  await page.waitForURL(B + "/projects");
  await drawCaption(page, cues.at(-1)!.text);
  await sleep(3000);

  // Closing (6 s)
  await page.setContent(card("SEO &amp; GEO Studio", [
    "seo-studio-weld.vercel.app",
    "github.com/AshvirGuptar/SEO-Studio",
    "Accounts, projects and history · AI features with daily and monthly budget caps · tested on desktop and phones",
  ]));
  await caption(page, "AI answers in this recording are pre-written samples, so no API credits were used. Thanks for watching!");
  await sleep(6000);
  const last = cues.at(-1)!;
  last.end = now();

  const video = page.video();
  await context.close();
  await browser.close();
  return video ? await video.path() : null;
}

// ---------- 5. Encode and check ----------

function encode(webm: string) {
  writeFileSync(SRT, cues.map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.text}\n`).join("\n"));
  const tmp = join(WORK, "demo.mp4");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", webm, "-i", SRT,
    "-map", "0:v", "-map", "1:s", "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-pix_fmt", "yuv420p",
    "-movflags", "+faststart", "-c:s", "mov_text", "-metadata:s:s:0", "language=eng", tmp], { stdio: "inherit" });
  const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", tmp]).toString());
  if (!(seconds >= LIMITS.minSec && seconds <= LIMITS.maxSec)) {
    throw new Error(`Video is ${seconds.toFixed(1)} s; it must be ${LIMITS.minSec}–${LIMITS.maxSec} s. Adjust the pauses in record.ts.`);
  }
  renameSync(tmp, OUT);
  mkdirSync(join(ROOT, "public", "videos"), { recursive: true });
  copyFileSync(OUT, PUBLIC_COPY);
  makePoster();
  console.log(`Wrote ${OUT} (${seconds.toFixed(1)} s), ${SRT} and ${POSTER}`);
}

/** A still from the video for the README, so the link to the video is easy to spot. */
function makePoster() {
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(POSTER_AT), "-i", OUT, "-frames:v", "1",
    "-vf", "scale=960:-1", "-q:v", "4", POSTER], { stdio: "inherit" });
}

(async () => {
  if (process.argv.includes("--poster-only")) return makePoster();
  await setUp(!process.argv.includes("--no-build"));
  const webm = await record();
  cleanup();
  if (!webm) throw new Error("No video was recorded");
  encode(webm);
})().catch((e) => { console.error(e); cleanup(); process.exit(1); });
