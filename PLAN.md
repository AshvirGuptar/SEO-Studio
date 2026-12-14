# SEO & GEO Studio — Project Plan (Weeks 2–5)

**What we're building:** an internal, deployed platform that helps a team and its clients rank in
search engines (**SEO**) and get found, quoted and cited by AI answer engines like ChatGPT search,
Perplexity, Google AI Overviews and Claude (**GEO**). It's meant as a focused, in-house alternative
to tools like Semrush: page audits, site crawls, content/URL/keyword tools, AI-assisted fixes, AI
visibility tracking, and saved history per client.

**Live app:** https://seo-studio-weld.vercel.app/ · **Repo:** AshvirGuptar/SEO-Studio ·
**Course:** TCSS 490 Artifact 5 (moonshot) · **Final show & tell:** Monday, **Dec 7, 2026**

Status keys: `[x]` done · `[~]` in progress · `[ ]` not started. Tick items as they land and add a
row to the Development log at the bottom of `CLAUDE.md` at the end of every session.

---

## Calendar

| Project week | Dates | Course week | Theme | Monday checkpoint |
| --- | --- | --- | --- | --- |
| Week 1 | Nov 4 – Nov 15 | 6 | Scaffold + rule-based tools (done, see below) | Nov 9 office hours |
| Week 2 | Nov 16 – 22 | 7 | Accounts, data & the AI foundation (mostly done; carry-overs in Week 3) | Nov 16 office hours |
| Week 3 | Nov 23 – 29 | 8 | Carry-overs from Week 2, then AI-powered tools: GEO Optimization + AI rewrite (done) | Nov 23 office hours |
| Week 4 | Nov 30 – Dec 6 | 9 | AI Visibility, client pilot, card-based dashboard, guided demo (done except the pilot) | Nov 30 office hours |
| **Week 5 (now)** | Dec 7 – 13 | 10 | **Show & tell (Dec 7)**, launch v1.0, handoff, portfolio | Dec 7 final show |

Week 3 includes Thanksgiving (Thu Nov 26), so it's planned at about 60% capacity.

---

## Progress at a glance (updated Dec 13)

The work didn't land in the planned order, so this is the honest picture at the end of Week 5:

| Area | Planned for | Status |
| --- | --- | --- |
| Sign-in (UW email accounts), Team & access, password resets | Week 2 | **Done**, live |
| Free vs Premium tools (AI tools need an account) | not planned | **Done**, live (added to protect the API budget) |
| AI Visibility tracker | Week 4 | **Built early (Nov 13–18)**, live; real runs done on the live site (Dec 4, admin account "Ashvir UW") |
| Claude API foundation (SDK, key, cost caps, usage log, refusal/timeout handling, streaming, caching, budget alerts) | Week 2 | **Done** (Nov 25) |
| Projects & History | Week 2 | **Done**: built, paginated, checked in a browser with 30 saved audits |
| Evaluation set | Week 2 | **Done** (Nov 25): 30 cases + free baseline; the first real run needs a teammate's OK (spends credits) |
| Client role, abuse controls on tool APIs, tool registry | Week 2 | **Done** (Nov 25) |
| AI rewrite (Content Optimizer) | Week 3 | **Done** (Nov 25); tested with real credits on the live site (Dec 4, admin account "Ashvir UW") |
| GEO Optimization | Week 3 | **Done** (Nov 25): rewrite, FAQ, schema builder, AI access kit; tested with real credits on the live site (Dec 4, admin account "Ashvir UW") |
| Card-based dashboard, guided demo | Week 4 | **Done** (Dec 3): project workspace on the home page, guided demo, "How we measure"; device sweep passed |
| Client pilot + case study | Week 4 | Not started: needs real pilot users (the client role is ready for them); moved to the post-course roadmap |
| Handoff docs | Week 5 | **Done** (Dec 13): admin guide (`docs/admin-guide.md`), README refreshed, final Development log row with a retrospective |
| Demo video (added assignment, due Dec 16) | Week 5 | **Done** (Dec 14): 95 s captioned MP4 made by a committed script (`demo/record.ts`: Playwright + ffmpeg), linked from the README |
| v1.0 release | Week 5 | Final bug scan done (Dec 8); production smoke test passed (Dec 13, signed out); **tagged `v1.0.0`** (Dec 14) with a GitHub Release |

**What this changes:** every planned tool is built and live, and the handoff docs are written. What's
left: each teammate's portfolio card and Canvas submission (v1.0.0 is tagged and released, Dec 14), and two items that
need people and time and now sit on the post-course roadmap: the first real evaluation run (needs a
teammate's OK to spend about $1–3) and a pilot with real users. **Real-credit testing of the AI
features on the live site is done** (Dec 4, on the admin account "Ashvir UW"); don't repeat it just to
check, it spends the shared budget.

---

## Where we are at the end of Week 1

Week 1 delivered the scaffolding the assignment asks for, plus every tool that works **without** an
AI API or user accounts:

- [x] **Scaffold:** Next.js 16 + TypeScript + Tailwind; `CLAUDE.md` (agent guide and conventions),
      this plan, a development log; GitHub Actions CI (tests, lint, build) on every push;
      deployed to Vercel from `main`, with a preview deployment for every PR.
- [x] **Pure, tested analysis engine** (`src/lib/seo/`): one shared `Check` contract and weighted
      scoring, 96 unit tests.
- [x] **Live tools:** Page Analyzer (SEO + GEO score, AI-crawler access, PDF report), Content
      Optimizer (title/meta/URL/body/specs, SEO + GEO score), URL Optimizer (bulk + redirect map),
      Site Audit (500-page crawl, 17 site-wide issue types, AI visibility card, PDF), Keyword Clusters
      (intent, page mapping, gaps, cannibalization), Guide.
- [x] **Accounts and saved data, code complete but not switched on:** Neon Postgres + Drizzle
      migrations, Google sign-in (Better Auth), invite-only access with admin/member roles, Projects
      & History (charts, "what changed" between audits). It was off until Google OAuth keys were set
      in Vercel. (Week 2 replaced Google with UW email accounts; see Week 2 and the Decisions log.)
- [x] **Quality:** phone/tablet pass (0px overflow on 40 page/device combinations), SSRF-safe
      fetching, demo mode (`PUBLIC_TOOLS`), signed-in end-to-end test script.
- [x] **Placeholders for the next features:** GEO Optimization and AI Visibility appear as
      "coming soon" tools.

**What's missing for a real launch:** accounts aren't live yet, nothing uses AI yet, we have no proof
that following the tool improves real pages, no real users have tried it, and the UI is organized
around individual tools rather than around a client's work. Weeks 2–5 close those gaps, in
dependency order.

---

## Week 2 (Nov 16–22): Accounts, data & the AI foundation (wrapped up; see carry-overs)

**Goal:** turn on real logins and saved data in production, and build a safe, measured foundation
for every AI feature that follows.

**Why this takes a full week**
- Production sign-in involves outside systems, each with its own setup: environment variables in
  Vercel, running the first migrations against the real Neon database, an email account for
  password resets, and verifying the sign-up and admin flows with real accounts. None of this can be
  tested from the dev sandbox, so it needs careful manual checks. (We first planned Google sign-in,
  but publishing a Google OAuth app requires a verified domain, privacy policy and terms pages, so
  we switched to UW email accounts; see the Decisions log.)
- Opening sign-in to outside users makes the app a target, so the API needs rate limiting and abuse
  controls *before* we attach a paid AI key. An open AI endpoint spends real money.
- AI output quality has to be **measured**, not eyeballed. Building the evaluation set (realistic
  pages and products with expected outcomes) is slow, careful work, and Week 3 depends on it.

**Deliverables**
- [x] **Sign-in live in production (UW email accounts, 2026-11-17):** email + password accounts
      that only **@uw.edu** addresses can create; they get in straight away, and the screens say
      "your UW email" without printing the domain (`SIGNUP_DOMAINS`, default `uw.edu`). Admins
      (`ADMIN_EMAILS`), named testers such as our professors (`APPROVED_EMAILS`) and invited people
      can use other addresses. Team & access for roles, invites and disabling accounts; an Account
      page to change your password; "Forgot password?" emails a one-hour reset link from the app's
      Gmail account, with an admin-approved code reset as a fallback when email isn't configured.
      Google sign-in stays in the code as an optional extra but isn't used.
- [x] **Free vs Premium tools:** the free analysis tools work without an account; tools that use
      the Claude API (AI Visibility, and GEO Optimization when it ships) are marked Premium with a
      gold crown and need a signed-in UW account, so visitors can't spend our API credits.
- [x] **Projects & History in real use:** saving page and site audits, the history chart, "what
      changed", rename/delete projects, and pagination for long histories (25 per page), checked in a
      browser with 30 saved audits.
- [x] **Per-project access:** a read-only **client** role that only sees the projects an admin assigns
      (invite as Client with a project, or tick projects on Team & access). Clients can't create, save,
      edit, delete or run AI; every project, audit and AI Visibility route checks it.
- [x] **Abuse controls:** per-IP rate limits on the tool APIs (Page Analyzer 20/min, Site Audit
      10/min to start and 300/min for pages, AI rewrite 10/min per person) on top of the sign-in limits;
      request size caps; an admin activity log on Team & access.
- [x] **Claude API foundation** (`src/lib/ai/`, server-only):
  - [x] Anthropic TypeScript SDK; `ANTHROPIC_API_KEY` stored only in Vercel. The default model is
        Claude Opus 5.5 (`claude-opus-5-5`, $4 / $20 per million input/output tokens); `AI_MODEL`
        switches to Sonnet 5.5 or Haiku 5.5 for cheaper testing.
  - [x] Handling for refusals (server-side fallback), rate limits and timeouts.
  - [x] Streaming responses for long outputs and prompt caching for the shared instructions
        (`generateJson()` in `src/lib/ai/generate.ts`, used by AI rewrite).
  - [x] **Cost guardrails:** an `ai_usage` table logging tokens per user and project, a daily
        per-user cap, a monthly cap, and budget alerts emailed to admins at 50%, 80% and 100%, plus
        an AI budget card on Team & access.
  - [x] Graceful degradation: with no key set, AI buttons stay visible but disabled (CLAUDE.md rule).
- [x] **Evaluation set v1** (`docs/eval/cases.json`): 30 realistic pages and products (product, category, blog, plus the
      "Example PC" store). For each one we record the SEO/GEO score before and after a rewrite,
      whether all facts and specs were preserved, and a human quality rating.
- [x] **Tool platform for future tools:** `nav.ts` is the registry (name, status, tags, sign-in and
      Premium flags, use cases); tests keep it in sync with the access lists; "Adding a tool" steps
      in the README. Each tool declares
      its name, status, tags, sign-in/AI requirements, preview and use cases, so a new tool is one
      folder plus one registry entry. This is the "space for more tools".

**Monday Nov 16 checkpoint:** live sign-in demo; the AI module returns a scored rewrite on one
evaluation page.
**Done when:** a teammate can sign in on the live site, save an audit and see its history; one Claude
call works end-to-end within the cost limits; the evaluation set is committed.

---

## Week 3 (Nov 23–29, Thanksgiving week): AI-powered tools

**Goal:** ship the two features that turn "here's what's wrong" into "here's the fix": **GEO
Optimization** and **AI rewrite**. Every AI suggestion is re-scored by our own engine before a
human accepts it.

**Why this takes a week, even at reduced capacity**
- Prompt work is iterative: write the prompt, run the evaluation set, read the failures, adjust,
  repeat. Each round costs time and API money, so we budget rounds instead of guessing.
- The hardest problem is **trust**: rewrites must never invent specs, prices or claims. We need an
  automatic fact-preservation check (every spec value and number in the source must survive
  unchanged) and human review of edge cases.
- Generated markup (FAQ, Product, Organization JSON-LD) must be valid. We validate it against
  schema.org shapes and re-run our own analyzer on the result.

**Carried over from Week 2 (do these first)**
- [x] **Evaluation set v1** (see Week 2).
- [x] **AI Visibility first real run:** one run on a real brand on the live site (about $0.30–$0.50
      for 5 questions, within the $2/day cap) to confirm the real API matches our local tests.
      Done Dec 4 on the admin account "Ashvir UW".
- [x] **Projects & History check** and pagination for long histories.
- [x] **Client role** (read-only, own projects only), before the Week 4 pilot.

**Deliverables**
- [x] **GEO Optimization tool** (the locked tab becomes live, 2026-11-25; AI parts tested with real
      credits on the live site Dec 4, admin account "Ashvir UW"):
  - [x] **Answer-first rewrite:** adds a summary lead, question headings and short direct answers.
        It shows the GEO score before and after, with a side-by-side diff to accept or reject.
  - [x] **FAQ generator:** writes questions and answers from the page's own content and outputs
        FAQPage JSON-LD.
  - [x] **Schema builder:** Product, Organization (with `sameAs`) and Article JSON-LD, validated
        before export.
  - [x] **AI access kit:** an AI-crawler `robots.txt` rules builder (search bots vs training bots)
        and an `llms.txt` generator from a site audit (import the Site Audit's CSV export).
- [x] **AI rewrite** (its own Premium **AI Rewrite** tab, linked from the Content Optimizer): 4 title and meta variants, a description
      rewrite that keeps every number and spec, 4 tones, each suggestion re-scored by our engine and
      fact-checked (`src/lib/seo/facts.ts`) before it's shown as acceptable, with Use this + Undo.
- [~] **Evaluation run:** runner and free baseline done (`npm run eval:baseline`, `docs/eval/baseline.md`);
      the real run (`EVAL_CONFIRM=1 npm run eval`, about $1–3 on Opus) needs a teammate's OK. Publish the results in `docs/eval/`: average score gain, fact-preservation
      rate, human ratings, and cost per rewrite. Our estimate is about $0.03–$0.06 per rewrite
      (about 3k input and 1.5k output tokens) before caching.
- [ ] **Pilot preparation:** recruit 2–3 pilot users (internal team members and/or friendly client
      sites). Run baseline Site Audits and save them to projects, so we have "before" data to
      compare against in Weeks 4–5.

**Monday Nov 23 checkpoint:** GEO Optimization rewriting an evaluation page live, with the score
change and fact check shown.
**Done when:** on the evaluation set, accepted rewrites raise the GEO score on most pages without a
single fact-preservation failure; pilot baselines are saved.

---

## Week 4 (Nov 30 – Dec 6): AI Visibility on pilot brands, client pilot, dashboard & demo

**Goal:** prove the tool works on real sites, measure what AI assistants actually say about a
brand, and reorganize the UI around a client's work. The app should be demo-ready by Sunday Dec 6.

**Why this takes a week**
- **AI Visibility** is a new kind of measurement. We ask AI assistants the questions customers ask,
  using Claude with the web search tool (`web_search_20260209`) to see which sites get cited, and
  record mentions and citations over time. The tool itself was built early (Week 2), so this week is
  about running it on pilot brands with fair prompt sets, and switching on weekly runs within budget.
- **Real users take calendar time:** scheduling sessions, watching people use the tool, collecting
  feedback, and fixing what confuses them. Their pages also need to be re-audited after they apply
  fixes.
- **The UI restructure touches every page:** moving from a tool-first layout to a client-first,
  card-based dashboard means redesigning navigation, empty states and mobile layouts, then
  rerunning the device sweep.

**Deliverables**
- [x] **AI Visibility v1, built early (Nov 13–18)**: live behind UW sign-in as a Premium tool;
      verified end to end against a fake Claude server; report with score, share of voice, cited
      sites, a question-by-brand grid and "biggest openings":
  - [x] A prompt set per project (for example "best graphics card for 1440p"), with tracked brands
        and competitors.
  - [x] Runs record whether the brand is mentioned, whether its domain is cited, and the source
        links, stored per project.
  - [x] Share-of-voice vs competitors and a trend over time.
  - [x] Cost estimate shown before each run (roughly $0.05–$0.10 per prompt including web search,
        so about 25 prompts per project per week).
  - [x] Weekly schedule via Vercel Cron (daily check, time-boxed; leftovers continue next day).
  - [x] Other engines (ChatGPT, Perplexity, Gemini) are listed as "add a key to enable" (stretch).
- [ ] **AI Visibility in use:** prompt sets for each pilot brand, weekly runs switched on
      (`CRON_SECRET` in Vercel), and results reviewed with pilot users.
- [ ] **Client pilot:**
  - [ ] Pilot users apply recommendations on real pages.
  - [ ] Re-audits show the before/after change with the "what changed" view.
  - [ ] An in-app feedback button plus short interviews.
  - [ ] A prioritized fix list, with the top items fixed this week.
- [x] **Card-based dashboard** (Dec 3):
  - [x] Home becomes a workspace: project cards with SEO/GEO/AI-visibility tiles, recent audits,
        and the next recommended action (signed-out visitors still see the public home page;
        clients see only their projects).
  - [x] Tools open from cards in a project context (`?project=&url=` pre-fills the tool and the
        Save to project choice).
  - [x] Device sweep and accessibility pass afterwards (Dec 3): 16 pages on iPhone SE, Pixel 7 and
        iPad mini with no sideways scrolling; axe-core finds 0 WCAG A/AA issues on 22 page scans after
        fixing text contrast and in-text links; skip link, focus ring and Escape-to-close checked.
- [~] **Guide + guided demo** (walkthrough and "How we measure" done Dec 3; the case study waits on pilot data):
  - [x] An interactive walkthrough on a sample project (the "Example PC" store): audit → fix with
        GEO Optimization → re-score → visibility check. `/guide/demo`, works signed out; scores come
        from the real engine, and the two AI steps show prepared example output, so it never calls Claude.
  - [x] A "How we measure" page explaining each check and the guidance behind it, so users can see
        *why* a fix should help. `/guide/how-we-measure`, generated from `src/lib/seo/methodology.ts`
        (a test keeps it in sync with the engine's check ids and weights).
  - [x] A hands-on tour for signed-in users ("Start the tour" at the top of `/guide/demo`, Dec 3; trimmed to 6 steps Dec 4, AI Visibility split into set up + run so 7): steps
        across the real tools that highlight each box and say what to do (paste your link, save a report,
        AI rewrite, Quick optimize, AI Visibility). Plus **Quick optimize** on GEO Optimization and
        **Quick report** on Projects & History: paste a link, get the full result.
  - [ ] A case study with anonymized pilot before/after results.

**Monday Nov 30 checkpoint:** AI Visibility on a pilot brand; first pilot feedback; dashboard (done).
**Done when:** at least two pilot sites show measurable on-page score improvements; AI Visibility runs
on a schedule within budget; the dashboard and demo walkthrough are live.

---

## Week 5 (Dec 7–13): Show & tell, launch v1.0, handoff

**Goal:** present what we built and learned, then fold in the feedback and leave a maintainable,
documented v1.0.

**Why this is still a full week**
- The final show (Mon Dec 7) will produce feedback worth acting on.
- Pilot re-measurements continue. AI citations and search signals take weeks to move, so the
  latest data improves the case study.
- A handoff that others (teammates, clients, future agents) can pick up needs real documentation,
  not just working code.

**Deliverables**
- [ ] **Dec 7 show & tell:** a live demo (the guided demo at `/guide/demo` works signed out and never
      calls the AI, so it's the safe fallback; plus a prepared account); what worked, what didn't, and
      what we learned building with AI agents.
- [x] **v1.0 release:** fixes from show feedback, a final security review (auth guards, rate
      limits, secrets), production smoke test, and a tagged release. (Pre-show review done Dec 3:
      fixed an SSRF bypass through IPv6 address forms and DNS rebinding, an open redirect on sign-in,
      a missing rate limit on AI Visibility, and added security headers. Open: unverified UW sign-ups,
      see Risks.) Tagged `v1.0.0` on Dec 14 at the PR #31 merge (`8dd1ae1`), with a GitHub Release:
      https://github.com/AshvirGuptar/SEO-Studio/releases/tag/v1.0.0
- [x] **Handoff docs:** README (setup, sign-in, adding a tool via the registry), an admin guide
      (invites, roles, AI budget), refreshed CLAUDE.md, and a final Development log row with a retrospective.
      (Dec 13: [`docs/admin-guide.md`](docs/admin-guide.md), stale README lines fixed, retrospective row in CLAUDE.md.)
- [x] **Demo video** (60–120 s, made by Claude Code, captions, MP4 committed): `demo/seo-geo-studio-demo.mp4`, 95 s,
      recorded by `demo/record.ts` (Playwright drives the real app, ffmpeg encodes; on-screen captions plus a CC track).
      Link it from each teammate's Artifact 5 card and submit the portfolio link on the Canvas assignment (Dec 16).
- [ ] **Portfolio card + Canvas:** title, link (live site + repo), a short reflection; each
      teammate submits their own.
- [x] **Roadmap for after the course:** the backlog below, ranked (Dec 13). There was no pilot, so
      it's ranked by risk first, then by what the show and our own use suggested.

**Done when:** v1.0 is live and tagged, the docs let a new teammate get set up without help, and the
portfolio is submitted.

---

## Effort budget and why five weeks are needed

| Workstream | Weeks | Est. hours | Why it can't be rushed |
| --- | --- | --- | --- |
| Production sign-in, client role, abuse controls | 2 | 14–18 | External setup (Vercel, Neon, an email account for resets) plus manual verification with real accounts |
| Claude API foundation + cost guardrails | 2 | 10–14 | Streaming, refusals, rate limits and budgets must be right before spending money |
| Evaluation set + evaluation runs | 2–3 | 12–16 | Realistic data and human review; every prompt change is measured against it |
| GEO Optimization (rewrite, FAQ, schema, AI access kit) | 3 | 18–24 | Iterative prompting, fact preservation, valid markup |
| AI rewrite in Content Optimizer | 3 | 8–10 | Reuses the foundation; needs spec preservation and scoring |
| AI Visibility tracker | 4 | 18–22 | New measurement design, citation parsing, scheduling, budget |
| Client pilot + feedback fixes | 3–5 | 16–20 | Real people's schedules; re-audits after changes |
| Card-based dashboard + mobile/accessibility | 4 | 12–16 | Touches every page; full device sweep afterwards |
| Guide, guided demo, "How we measure", case study | 4–5 | 10–14 | Has to explain and *prove* the value to non-experts |
| Tool registry ("space for more tools") | 2 | 4–6 | Makes every future tool cheap to add |
| Launch, security review, docs, show prep, portfolio | 5 | 10–12 | The polish that makes it hand-off-able |
| **Total** | | **≈ 130–170 h** | About 26–34 h/week for 2 people, or a full load solo |

**Dependencies:** sign-in (done) and the client role (moved to Week 3) come before the client pilot (Week 4). The AI
foundation and evaluation set (Week 2) come before GEO Optimization and AI rewrite (Week 3), which
come before the pilot fixes. Pilot baselines (Week 3) come before before/after proof (Weeks 4–5),
which comes before the case study and show. Skipping a week breaks the chain, which is why the
order matters.

**Team split (if two people):**
- **Person A:** platform, meaning sign-in, client role, abuse controls, AI Visibility data and
  scheduling, dashboard.
- **Person B:** AI and content, meaning the AI module, evaluation set, GEO Optimization, AI rewrite,
  guide and demo.
- **Shared:** pilot sessions and show prep.

Each works on their own branch, merges through PRs with CI, and adds a Development log row (bottom of CLAUDE.md) per session.

---

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| AI rewrites invent facts or specs | Automatic fact-preservation check, human accept/reject, evaluation-set gate before release |
| API costs run away | Per-user daily caps, usage logging, budget alerts, prompt caching, cost estimate before AI Visibility runs |
| Pilot users are slow or unavailable | Recruit early (Week 3), keep the internal team as a fallback pilot, use the "Example PC" demo store |
| SEO/AI results lag behind changes | Measure on-page score changes immediately; treat citation and ranking changes as longer-term evidence and say so honestly |
| Sign-in setup is blocked by an outside service | Happened with Google OAuth (needed a verified domain); we switched to UW email accounts the same day. Free tools never need sign-in |
| UW email addresses aren't verified, so anyone who types one can sign up | Deliberately simple for now: AI spending has per-person daily and monthly caps, admins can disable accounts, and email verification at sign-up is in the backlog now that the app can send email |
| Live demo fails on Dec 7 | The guided demo (`/guide/demo`) runs without AI or an account; prepared demo account; free tools need no sign-in |
| Scope creep | Backlog below; anything not in Weeks 2–5 waits until after v1.0 |

---

## Roadmap after the course (ranked)

There was no pilot, so this is ranked by risk first, then by value to real users. New tools plug into
the tool registry (`nav.ts`).

1. [ ] **Email verification at sign-up.** Closes the only open security risk (anyone who types a UW
       address gets in). The app already sends email for password resets.
2. [ ] **First real evaluation run** (`EVAL_CONFIRM=1 npm run eval`, about $1–3, needs a teammate's
       OK) and publish the results in `docs/eval/`. It's the proof that AI rewrites help without
       inventing facts.
3. [ ] **Client pilot and case study:** 2–3 friendly sites, baseline audits, re-audits after fixes,
       an in-app feedback button, then an anonymized before/after write-up.
4. [ ] **Google Search Console + GA4 integration** (real clicks, impressions, rankings), so results
       aren't only on-page scores.
5. [ ] **Scheduled re-audits** with emailed "what changed" summaries (reuses the cron and email setup).
6. [ ] **Core Web Vitals** via the PageSpeed Insights API.
7. [ ] **Bulk AI rewrites** from a product CSV, with brand voice settings per project.
8. [ ] Internal-link suggestions and competitor page comparison.
9. [ ] Semantic keyword clustering with embeddings.
10. [ ] Rank tracking (needs a paid search-results data API).
11. [ ] Shopify / CMS catalog import; a Chrome extension to "analyze this page".

---

## Decisions log

- **Hosting:** Vercel (deploys from `main`, PR previews). **Database:** Neon Postgres via Drizzle.
  **Sign-in:** Better Auth. First planned with Google, invite-only. On 2026-11-17 we switched to
  email + password accounts limited to @uw.edu addresses (approved instantly), because publishing
  Google OAuth needed a verified domain we don't have. Admins, named testers and invited people can
  use other addresses; password resets are emailed from the app's Gmail account.
- **Free vs Premium:** non-AI tools are public; AI tools need a UW account to protect the API budget.
- **AI provider:** Claude through the Anthropic SDK, server-side only; default model Claude Opus 5.5.
  Every AI output is re-scored by our deterministic engine.
- **GEO split:** the Page Analyzer and Site Audit *diagnose*, GEO Optimization *fixes*, and AI
  Visibility *measures* results.
- **Rule-based first:** everything that can work without AI does, so the product is useful even
  with no API key or budget.
