# SEO & GEO Studio — agent guide

@AGENTS.md

Internal SEO + GEO toolkit (think "Semrush for our team"): page audits with SEO and GEO (AI answer
engine) scores, site crawls, content/copy and URL tools, keyword clustering, projects/history, PDF reports.
Product name lives in `src/lib/brand.ts` (UI) — repo/domain still say seo-studio.
Live: https://seo-studio-weld.vercel.app/ (Vercel; deploys from `main`, PR branches get preview URLs).
Also the TCSS 490 Artifact 5 moonshot — see `PLAN.md` for the roadmap and the **Development log** at the
bottom of this file for history.

## Start of every session
1. Read the latest rows of the **Development log** (bottom of this file) and find the current week in
   `PLAN.md` (the calendar table maps dates to Weeks 1–5). Work on that week's unchecked deliverables
   unless asked otherwise.
2. Start from the latest `main` (a teammate may have merged since), then run `npm test` to confirm a
   green baseline.
3. At the end of the session, add a row to the **Development log** table (local PST timestamp, tool /
   AI model, focus, technical summary of what changed) and tick off items in `PLAN.md`. Don't edit
   past rows.

## Working as a team
- Two people (and their agents) work in parallel. Each session uses its own branch and merges into
  `main` through a PR; CI (tests, lint, build) must pass. Never push directly to `main`.
- Keep PRs focused on one deliverable from the plan; mention the plan item in the PR description.
- On a merge conflict, update the branch from `main` and resolve it; don't discard a teammate's work.
- Week ownership suggestion is in PLAN.md ("Team split"); check the Development log for what the
  other person did.

## Commands
- `npm run dev` — dev server (http://localhost:3000)
- `npm test` — Vitest unit tests (`src/**/*.test.ts`)
- `npm run lint` / `npm run typecheck` / `npm run build`
- Before committing: `npm test && npm run lint && npm run build` must all pass.

## Stack
Next.js 16 (App Router, `src/` dir, `cacheComponents` on) · React 19 · TypeScript (strict) · Tailwind v4
· cheerio (HTML parsing) · zod (request validation) · Drizzle ORM + Neon Postgres · Better Auth (UW email + password)
· Vitest (+ PGlite in-memory Postgres for DB tests). Next 16 differs from older versions — check
`node_modules/next/dist/docs/` before using unfamiliar Next APIs.

## Architecture
```
src/lib/seo/        Pure SEO engine — NO React, NO Next, NO network. Runs in browser and server.
  types.ts          Check / Severity / ScoreSummary — the contract every analyzer returns
  score.ts          Weighted scoring (pass=1, warn=0.5, fail=0, info=excluded)
  text.ts           Tokenizing, keyword density, Flesch readability, SERP pixel width
  copy.ts           Title / meta description / body-copy analyzers
  slug.ts           URL analysis, slugify, URL suggestions
  extract.ts        HTML -> PageFacts (cheerio)
  analyze-page.ts   Full page audit = extract + all checks
  keywords.ts       Intent classification, keyword clustering, cluster→page mapping
  robots.ts         robots.txt + sitemap.xml parsing
  site-audit.ts     Per-page crawl summaries + site-wide issue detection
  crawler.ts        BFS crawl orchestrator (runs in the browser; fetch function injected)
  specs.ts          Product specs ("Label: Value" lines): parse + SEO checks; analyzeCopyGeo() = GEO
                    checks for raw copy (Content Optimizer's GEO score)
  geo.ts            GEO analyzer: AI crawler access (per-bot robots.txt), snippet controls, JS-only
                    shells, answer-first structure, trust signals, entity schema. AI_CRAWLERS list.
                    analyzeAnswerReady() = the answer-ready checks, shared with GEO Optimization drafts.
  geo-optimize.ts   GEO Optimization drafts (simple Markdown): parseDraft, analyzeDraftGeo, extractFaqs,
                    block/word diff for the side-by-side review
  schema.ts         JSON-LD builder + validator (Product, Organization/sameAs, Article, FAQPage)
  ai-access.ts      AI-crawler robots.txt builder (merges into an existing file), llms.txt generator,
                    Site Audit CSV import
src/lib/report/pdf.tsx  PDF reports (@react-pdf/renderer), dynamically imported on click only
src/lib/net/        Server-only networking. fetch-page.ts has SSRF protection — ALWAYS use it
                    to fetch user-supplied URLs; never call fetch() on user input directly. It blocks
                    private ranges by parsed address (net.BlockList, incl. IPv4-mapped/NAT64/6to4 IPv6)
                    and re-checks DNS answers at connect time (undici Agent + makeSafeLookup) against rebinding.
src/app/api/*       Route handlers (validate input with zod, return JSON)
                    audit/discover (robots + sitemap), audit/page (one page per request)
src/lib/csv.ts      Browser CSV export helper
src/lib/db/         schema.ts (Drizzle tables; Better Auth's user/session/account/verification + invite,
                    project, audit), index.ts (getDb: Neon, or pglite:// for local), repo.ts (all queries)
drizzle/            Generated SQL migrations. Applied by scripts/migrate.mjs before every build.
src/lib/auth/       access.ts (who gets in: pure), server.ts (Better Auth config, getCurrentUser),
                    guard.ts (route-handler guards), page-guard.ts, enabled.ts (env check for proxy)
src/proxy.ts        Optional Basic Auth + redirect signed-out users to /sign-in (optimistic cookie check)
src/app/(app)/      All pages with the sidebar. sign-in/ lives outside the group (no sidebar).
src/lib/seo/compare.ts  "What changed" between two saved audits
src/lib/seo/methodology.ts  "How we measure" text for every Page Analyzer check (methodology.test.ts keeps ids and
                    weights in sync with the engine — add an entry when you add a check)
src/lib/dashboard.ts  Home workspace logic (pure): project card tiles, next recommended action, tool links
                    with ?project=&url=; src/lib/db/dashboard-repo.ts reads cards + recent audits (clients:
                    only their projects); src/app/(app)/home/Workspace.tsx renders it for signed-in / open-mode
                    users, everyone else sees the public hero. usePrefillUrl() fills a tool's URL from ?url=.
src/lib/demo/       Guided demo (/guide/demo): the Example PC sample page before/after, the fixes, prepared AI
                    output (rewrite + visibility answers, never live AI); score.ts scores all 16 fix combos (server)
src/lib/seo/visibility.ts  AI Visibility engine (pure): brand mention/rank/citation matching, share of voice,
                    visibility score, cost estimate, setup-text parsing
src/lib/ai/         Claude API (server-only except pricing.ts/answer.ts): client.ts, pricing.ts (micro-dollar
                    cost math), budget.ts (aiEnabled, daily/monthly caps), answer.ts (parse web-search
                    responses), visibility.ts (ask with web search), visibility-runner.ts (one prompt per call)
src/lib/db/visibility-repo.ts  AI Visibility setup/runs/results + ai_usage queries
src/lib/ai/generate.ts  Shared Claude JSON call for AI writing (stream + finalMessage, cached system
                    prompt, structured output, budget check, usage via recordAiUsage in usage.ts)
src/lib/ai/rewrite.ts   AI rewrite prompts/schemas/scoring (pure; shared by /api/ai/rewrite and docs/eval)
src/lib/seo/facts.ts    Fact-preservation check (no invented numbers/prices/claims; preserve mode)
src/lib/net/rate-limit.ts  Per-IP limits for public tool APIs (api_rate table; limits in rate-limits.ts)
docs/eval/          Evaluation set (cases.json), baseline.md, runner (npm run eval:baseline / eval)
docs/admin-guide.md Day-to-day admin jobs (invites, clients, resets, AI budget, weekly runs). Update it
                    when Team & access or an env var changes.
src/app/api/cron/   Vercel Cron routes (vercel.json). Check CRON_SECRET; the proxy lets /api/cron/* through.
src/app/<tool>/     One folder per tool: page.tsx (server, metadata) + <Tool>Client.tsx (client UI)
src/components/     Shared UI (CheckList, ScoreRing, SerpPreview, Sidebar). nav.ts lists tools.
```

## Conventions
- Every analyzer returns `Check[]`. Each check needs a stable `id`, a `weight` (1–10), and a `fix`
  whenever severity is `warn`/`fail`. The UI renders any `Check[]` with `<CheckList>`.
- New engine logic gets a co-located `*.test.ts`. Tests look checks up by `id`.
- Thresholds live in constants (e.g. `LIMITS` in copy.ts), not inline magic numbers.
- Adding a tool: create `src/app/<tool>/`, add it to `src/components/nav.ts` (status "live").
- Keep `src/lib/seo` free of Node-only APIs except `extract.ts` (Buffer) so the Content and URL
  tools can run fully client-side with live scoring.
- Theme: dark-only, built around brand orange `#F15A29`. Tokens live in `globals.css`
  (`bg-surface`, `bg-surface-2`, `text-muted`, `text-subtle`, `text-accent`, `text-pass`…) — use them,
  never raw Tailwind colors. Reusable classes: `.card .input .btn .btn-ghost .label .pill .chip .score-badge`.
  - Orange = brand, primary actions, focus and selection ONLY. Never use it for status.
  - Status: pass = emerald, warn = yellow, fail = rose, info = blue (kept distinct from orange).
  - Text on orange is near-black (`text-accent-fg`); white on #F15A29 fails contrast (~3.4:1).
- Secrets go in `.env.local` (git-ignored). Document new variables in `.env.example`.
- AI features must degrade gracefully when no API key is configured (feature visible but disabled).

- Site Audit design: the browser drives the crawl and calls /api/audit/page once per page, so no
  request runs long (serverless timeouts) and progress is live. Keep it that way.
- Keyword rules: informational (how-to) keywords never cluster or map with product/category ones.
  Page mapping needs the cluster's most distinctive term, not just shared generic words.

- Auth: accounts are ON when DATABASE_URL and BETTER_AUTH_SECRET are set (`authEnvConfigured`).
  Email + password sign-up (Better Auth `emailAndPassword`, 8–128 chars, rate limited in the
  `rate_limit` table); Google is an optional extra only when GOOGLE_CLIENT_ID/SECRET are set.
  Sign-up is limited to SIGNUP_DOMAINS (default `uw.edu`, `canSignUp()` in access.ts, enforced in the
  user.create.before hook): those addresses are approved at once (unverified by design: knowing a UW
  address is the key). ADMIN_EMAILS, APPROVED_EMAILS (members) and invited emails may sign up from any
  domain and get in at once. The UI never prints the domain: it says "your UW email" (`signupLabel()`, `SIGNUP_LABEL` overrides); everyone else is pending until an admin approves.
  AUTO_APPROVE_DOMAINS applies only to verified emails (Google), never to password sign-ups. "Forgot password?" emails a Better Auth reset link (`sendResetPassword` in server.ts, nodemailer in
  `src/lib/email/`, `/reset-password` page) when SMTP_USER + SMTP_PASSWORD are set (Gmail app
  password; never commit them). Without email it falls back to admin approval: it creates a `password_reset` request with a 4-char code (reset-repo.ts);
  an admin approves it on Team & access after checking the code; only the requesting browser (holds
  the token; DB stores its hash) can then set the password (`/api/password-reset/*`, public paths).
  Users change their password on /account. With only DATABASE_URL the app runs in **open mode**
  (`openModeEnabled()` in enabled.ts): no login, everyone acts as one shared "Team" user
  (`OPEN_MODE_USER` in repo.ts, created on first use, hidden from Team & access), so Projects, saving
  and AI Visibility work; Team & access stays off; the daily AI limit is shared. With no database,
  tools are open and saving is disabled. Keep all three modes working. `dataEnabled()` = saved data
  available (sign-in or open mode); `toolStatus()` uses it. Every API route calls a guard (`requireToolAccess` for tools, `requireActiveUser` /
  `requireAdmin` for data). The proxy check is optimistic, so never rely on it alone.
- cacheComponents: anything reading cookies/headers/searchParams (incl. getCurrentUser) must render
  inside <Suspense>. The (app) layout already wraps the sidebar and page content. `openModeUser()`
  calls `connection()` so database pages render per request, not at build time.
- AI keys and spending: `ANTHROPIC_API_KEY` lives only in Vercel. Never ask for it or write it into
  code, tests, commits or docs. Build and test AI features against fake responses (point
  `ANTHROPIC_BASE_URL` at a local fake server); get a teammate's OK before anything that spends real
  API money. Real tests happen on the deployed site.
- Schema changes: edit schema.ts → `npm run db:generate` → commit the migration. Never edit applied
  migrations.
- Signed-in E2E test: scripts/e2e (local PGlite DB + seeded sessions; see its README).

- GEO checks use categories ai-access / answer-ready / trust / entity and are scored separately
  (report.geo). Saved reports from before GEO lack it, so keep `geo` optional in the UI.
- Roles: admin / member / client. Clients are read-only and see only projects in `project_member`
  (assigned on Team & access or via a client invite with `projectId`). Reads of one project's data use
  `requireProjectView(id)`; every write, save, delete or AI call uses `requireEditor()`; pages check
  `canViewProject()` and hide edit controls when `!canEdit(role)`. Admin routes call `logAdminAction()`.
- Public tool APIs call `rateLimit(request, bucket)` after the guard (limits in `src/lib/net/rate-limits.ts`);
  clients of those APIs must handle 429 + Retry-After (the Site Audit crawler waits and retries).
- AI Rewrite is its own Premium tab (`/ai-rewrite`): the Content Optimizer's editor (`ContentClient`
  with `variant="ai"`) with the `AiRewrite` panel first; the plain Content Optimizer only links to it.
- AI writing features call `generateJson()` (never the SDK directly) and re-score + fact-check every
  suggestion with `src/lib/seo/facts.ts` before showing it as acceptable ("✓ Facts kept" / "Needs review").
  `recordAiUsage()` logs usage and emails admins once per month at 50/80/100% of the budget.
- Every tool needs a Start over control (`StartOverButton`); Next keeps hidden routes' state alive
  (cacheComponents + Activity), so results persist across tabs until cleared.
- PDF text: built-in Helvetica can't render symbols like → ✓; pass strings through `t()` in pdf.tsx.
- Free vs Premium: free tools (PUBLIC_TOOL_PATHS in enabled.ts) are public by default
  (`PUBLIC_TOOLS=false` locks them). Never add data/admin routes there. Tools that call the Claude API
  are **premium**: `premium: true` in nav.ts + path in PREMIUM_TOOL_PATHS (a test keeps them in sync);
  the page uses `premiumPageAccess()` and renders `<PremiumGate>` for signed-out/pending visitors;
  their APIs use `requireActiveUser`. Pending users browse free tools as signed out.
  Premium styling uses the `--premium` gold token + `<Crown>`/`<PremiumBadge>`, never for status.

- Accessibility: WCAG AA contrast on every surface (`--subtle` is the dimmest allowed text color),
  links inside text are underlined (not color alone), a "Skip to main content" link and an orange
  `:focus-visible` ring on everything. Re-check with axe-core after UI changes.
- After sign-in, redirect only through `safeNextPath()` (src/lib/auth/next-path.ts). Security headers
  (no framing, nosniff, referrer policy) live in next.config.ts.
- Responsive: sidebar only from `lg` (1024px); below that a top bar + Menu panel (Sidebar.tsx).
  Multi-column tool layouts switch at `xl` because lg leaves ~700px beside the sidebar.
  `main` has `min-w-0` and single-column `.grid`s default to `minmax(0,1fr)` (globals.css) so wide
  content scrolls inside its card instead of the page. Interactive controls ≥32px tall (`.btn`,
  `.btn-ghost` min-h-10, `.pill` min-h-8); no text under 11px except decorative mockups.
  Device sweep: `node scripts/e2e/mobile.cjs <outDir> <baseUrl>` (iPhone SE/14, Pixel 7, iPad).

- Adding a planned tool (see PLAN.md): add `src/app/(app)/<tool>/` and flip its `nav.ts` status to "live";
  Week 2 turns nav.ts into a tool registry. (GEO Optimization is live since 2026-11-25.)
- Guided tour (signed-in only, started from `/guide/demo`): steps live in `src/lib/tour.ts` and point at
  `data-tour="…"` markers in the pages; `tour.test.ts` fails if a marker is renamed or removed, so keep them
  when editing those pages. The overlay never blocks the page (pointer-events none) so people really click.
- Quick optimize (GEO Optimization) and Quick report (Projects) start from a pasted link: `/api/geo/import`
  (public tool API, rate limited) returns a draft from `htmlToDraft()`; Quick report runs `/api/analyze` and
  saves to the project matching the domain (or creates one). Both are thin layers over existing APIs.
- GEO Optimization (`/geo-optimization`, Premium tab): rule-based first. The schema builder and AI access kit
  run in the browser for everyone; only the answer-first rewrite and FAQ generator call Claude
  (`/api/ai/geo`, `src/lib/ai/geo-optimize.ts`, needs an editor account + key). AI results are re-scored with
  `analyzeDraftGeo()` and fact-checked in the browser before Accept/Add. Drafts are simple Markdown.
- AI Visibility (`/ai-visibility`, needs saved data: sign-in or open mode): runs are driven one prompt per request
  (`/api/visibility/runs/<id>/next`), like Site Audit, so nothing hits serverless timeouts. Results
  rows start "pending" and are claimed atomically (FOR UPDATE SKIP LOCKED), so the browser and the
  daily cron never answer the same prompt twice. The system prompt is fixed and never names the
  tracked brand, so runs stay comparable week to week. Brands are snapshotted per run.
- AI features (Claude API, from Week 2): server-only code in `src/lib/ai/`, Anthropic TypeScript
  SDK, key from `ANTHROPIC_API_KEY` (Vercel only, never client-side). Default model
  `claude-opus-5-5`; `AI_MODEL` can switch to `claude-sonnet-5-5` / `claude-haiku-5-5` (e.g. for testing)
  via `src/lib/ai/config.ts`, which also holds per-model request options (Haiku: basic web search, no
  `fallbacks`). Always read the model and search cap from config.ts, never hard-code them. Default
  budgets are $2/person/day and $10/month to match the starter credits. Log token usage per user/project and enforce the daily cap.
  `npm run eval` spends real money: it refuses without `EVAL_CONFIRM=1`; get a teammate's OK first. Every AI output is
  re-scored by the deterministic engine and must pass the fact-preservation check (no invented
  specs, prices or claims) before it's shown as acceptable. Prompt changes are measured against the
  evaluation set in `docs/eval/` before merging.

## Testing status
- **Real-credit testing is done.** Every Claude feature (AI Rewrite, GEO Optimization answer-first
  rewrite + FAQ, AI Visibility runs) has been run with real API credits on the live site, on the admin
  account named "Ashvir UW" (Dec 4, 2026). Don't re-run them just to check: it spends the shared budget.
  Ask a teammate before any new real-credit test, as the AI keys rule above says. The evaluation run
  (`npm run eval`) has not been done.

## Known limitations
- The Claude Code cloud sandbox can't resolve DNS directly, so live-URL analysis returns
  "Could not resolve" there. Test with "Paste HTML" mode or run locally/deployed.

## Development log

Add a row at the end of every session (newest at the bottom). Timestamps are local PST.

| Timestamp (LOCAL PST) | Tool / AI Model | Development Focus / Goal | Technical Intent & Summary |
| :--- | :--- | :--- | :--- |
| **2026-11-08 12:00PM** | Claude Code | Scaffolding | Set up the project foundation in Next.js 16, TypeScript and Tailwind, with GitHub Actions CI and deployment to Vercel. Wrote the first CLAUDE.md, PLAN.md and LOG.md so every session could pick up where the last ended. Defined the core architecture: a framework-free analysis engine where every check uses the same scoring format. |
| **2026-11-10 10:00PM** | Claude Code | Building | Built the Page Analyzer, Content Optimizer (with product specs), URL Optimizer, Site Audit crawler and Keyword Clusters. Added GEO scoring for AI search engines, PDF reports, Start over buttons, a redesigned homepage, and code-complete Google sign-in with saved project history. Tested everything with unit tests, browser tests and a phone/tablet sweep.|
| **2026-11-11 12:00AM** | Claude Code | Building/Documentation  | Rewrote PLAN.md as a justified Weeks 2–5 roadmap with deliverables, effort estimates, dependencies and risks. Updated CLAUDE.md with team workflow rules, the current-week process and guidelines for upcoming AI features. Added GEO Optimization alongside AI Visibility as coming-soon tools, and fixed a missing sidebar logo along the way.|
| **2026-11-13 2:45PM** | Claude Code / Claude Opus 5.5 | Building (Week 4: AI Visibility) | Built AI Visibility v1: per-project prompt sets and tracked brands, runs that ask Claude (`claude-opus-5-5`, web search `web_search_20260209`, server-side refusal fallbacks) one prompt per request, a pure engine for mentions/rank/citations, share of voice and a 0–100 visibility score, trend chart, per-prompt answers with sources, CSV export, run history, and a weekly schedule through Vercel Cron (`vercel.json`, `CRON_SECRET`). Added the first slice of the Week 2 AI foundation it needs: `src/lib/ai/` (client, micro-dollar pricing, `ai_usage` logging, daily per-user and monthly budget caps, disabled-without-key). New tables in migration `0001_ai_visibility`. 21 new unit tests (117 total); verified the full run flow locally against a fake Claude server, no real API spend. Not yet run against the real API or on phones. |
| **2026-11-14 12:00PM** | Claude Code / Claude Opus 5.5 | API cost controls | Made AI spending safer before Week 2: default limits now $2 per person per day and $10 per month (matching the $10 credits), new `AI_MODEL` setting to test on cheaper Sonnet 5.5 or Haiku 5.5 while production keeps Opus 5.5, and web searches per AI Visibility question default to 2 (`AI_WEB_SEARCH_MAX_USES`). Per-model request options handle Haiku's differences, and cost estimates follow the chosen settings. Weekly runs remain off by default. |
| **2026-11-17 3:50PM** | Claude Code / Claude Opus 5.5 | Open mode (skip sign-in for now) | Team decided to skip Google sign-in for now and accept a public site. With only `DATABASE_URL` set, the app now runs in open mode: everyone acts as one shared Team user (`OPEN_MODE_USER`, created on first use), so Projects, Save to project and AI Visibility work without logging in; Team & access stays off; the daily AI limit becomes one shared limit (monthly cap unchanged). Guards (`requireActiveUser`, `requirePageUser`) return the Team user in open mode; `requireAdmin` requires real sign-in. Sidebar/home use `dataEnabled()`; setup notice now explains the database-only option. Adding the sign-in variables later switches back to per-person accounts automatically. 3 new tests (125 total); verified locally with no login against a fake Claude server (no real spend). Added the API-key and spending rules to Conventions. |
| **2026-11-17 6:00PM** | Claude Code / Claude Opus 5.5 | Email + password accounts (replaces Google requirement) | Google OAuth publishing needed a verified domain, so accounts now use email + password. Accounts turn on with `DATABASE_URL` + `BETTER_AUTH_SECRET`; Google stays optional. New sign-in page with Sign in / Create account tabs, Account page (change password, signs out other devices), admin Reset password on Team & access (one-time temporary password, revokes sessions), Refresh button on Access requested. Rate limits in a new `rate_limit` table (migration `0002`): sign-in 5/min, sign-up 5/10 min, password change 5/min. `AUTO_APPROVE_DOMAINS` now only trusts verified emails, so nobody can type a uw.edu address to skip approval. Revoked sessions now redirect to sign-in. 4 new tests (129 total) plus an 18-step browser run (admin/invited/pending sign-up, approve, duplicate and wrong-password messages, reset, rate limit, change password, iPhone SE layout). |
| **2026-11-17 7:00PM** | Claude Code / Claude Opus 5.5 | Free vs Premium tools | Tools that use the Claude API are now **Premium**: gold text and a crown in the sidebar and homepage (`--premium` token, `Crown`/`PremiumBadge`). Free tools are public by default (`PUBLIC_TOOLS=false` locks them). Signed-out visitors opening a premium tool see "only for approved users" with Sign in / Request access (the sign-up tab), and return to the tool afterwards; pending users can use the free tools and see a "waiting for approval" card on premium pages; Projects shows a "needs an account" card. Premium APIs still require an approved user. `premiumPageAccess()` in page-guard.ts, `PREMIUM_TOOL_PATHS` kept in sync with nav.ts by a test. New `APPROVED_EMAILS` env var: approved members on sign-up (for the professors testing). 132 tests; 14-step browser run (crown and gold colour, gate, request access, pending, approval, API 401, iPhone SE). |
| **2026-11-17 7:45PM** | Claude Code / Claude Opus 5.5 | Approval-based password reset | Replaced the admin temporary-password reset with a self-service request: "Forgot password?" on sign-in → the person gets a 4-character code → the request shows on Team & access with the same code → admin approves after checking it → the person's page updates by itself and asks for a new password, then signs them in. Only the browser that made the request can finish (secret token in localStorage, SHA-256 hash in the new `password_reset` table, migration `0003_password_reset`); approvals expire after 24h and are single-use; admins can't approve their own; 3 requests per account per day; unknown emails get an identical-looking response. 136 tests; 12-step browser run (code match, resume after reload, auto-update on approval, old password rejected, wrong token refused, no self-approval, iPhone SE). |
| **2026-11-17 8:30PM** | Claude Code / Claude Opus 5.5 | Email password-reset links | Added classic "Forgot password?" by email: Better Auth `sendResetPassword` + nodemailer 10 over SMTP (Gmail + app password via `SMTP_USER` / `SMTP_PASSWORD`, optional `SMTP_HOST` / `SMTP_PORT` / `EMAIL_FROM`), escaped HTML + text template (`src/lib/email/templates.ts`), new public `/reset-password` page (new + confirm password). Links last 60 minutes, work once, and sign out other devices; reset requests rate limited to 3 per 10 min. Unknown emails get the same "check your email" message. The admin-approved reset stays as the automatic fallback when email isn't configured. Proton `@proton.me` can't send via SMTP, so the team made a Gmail for the app. 139 tests; 14-step browser run against a local fake SMTP server (no real email sent). |
| **2026-11-17 9:15PM** | Claude Code / Claude Opus 5.5 | Fix "Invalid origin" on sign-up | Better Auth only trusted one address (BETTER_AUTH_URL or the production domain), so signing up from another of the project's Vercel addresses failed with "Invalid origin". New pure `src/lib/auth/origins.ts`: `authBaseURL()` (BETTER_AUTH_URL, else the branch URL on previews, else the production domain) and `authTrustedOrigins()` (base URL, production domain, this deployment's URL, its branch alias, plus optional `TRUSTED_ORIGINS`), and the address the request was sent to (`requestOwnOrigin`, same-site so safe). Outside sites are still rejected (checked: own address 200, other site 403). 6 new tests (145 total). |
| **2026-11-17 9:45PM** | Claude Code / Claude Opus 5.5 | Looser sign-in limits | Raised the sign-in limit to 10 per minute and sign-up to 10 per 10 minutes per IP (were 5), after the first real sign-ups hit the limit during the "Invalid origin" retries. |
| **2026-11-17 10:30PM** | Claude Code / Claude Opus 5.5 | UW-only accounts + no endless spinner | Team decision: only `@uw.edu` addresses can create accounts, and they get in straight away (no approval queue); the address itself is the "key" (deliberately simple, unverified). `SIGNUP_DOMAINS` (default `uw.edu`, `*` = anyone) with `canSignUp()` in access.ts, enforced in Better Auth's `user.create.before` hook with a clear "use your @uw.edu email" error; look-alikes like `x@uw.edu.evil.com` are blocked; `ADMIN_EMAILS` / `APPROVED_EMAILS` / invites stay as exceptions. Sign-in/sign-up form now gives up after 25 s with a message (the live sign-up was loading forever) and does a full page load after success instead of client-side navigation. 149 tests; 9-step browser run including a deliberately stuck server. |
| **2026-11-17 10:50PM** | Claude Code / Claude Opus 5.5 | Hide the domain in the UI | The sign-in page, form hints, placeholders and the sign-up error now say "your UW email" instead of printing "@uw.edu" (the domain is the "key", so it isn't shown). `signupLabel()` in access.ts (default "UW", `SIGNUP_LABEL` overrides). 149 tests; checked in a browser that no "@uw.edu" appears. |
| **2026-11-18 7:30PM** | Claude Code / Claude Opus 5.5 | AI Visibility check + report redesign | Checked AI Visibility end to end: Claude request settings match the current API (Opus 5.5, `web_search_20260209`, effort medium, `fallbacks: "default"` refusal fallback, `pause_turn` resume), cost math matches current prices, and a browser run against a local fake Claude server confirmed setup saving, one-prompt-per-request runs, paused-turn resume, usage logging, results reloading from the database and run history (no real API spend). Redesigned the results: score gauge with a word label and change vs last run, a one-line summary, share of voice, a new "Sites the AI cites" ranking, a question-by-brand coverage grid, a "Biggest openings" list (questions where competitors are named and you aren't), and the trend chart only once there are two runs. The run bar moved to the top and setup collapses to a summary once saved. New pure `src/lib/seo/visibility-insights.ts` (3 tests, 152 total). Checked on desktop and iPhone 14. |
| **2026-11-23 2:00PM** | Claude Code / Claude Opus 5.5 | Fix silent password-reset email failures | "Forgot password?" looked broken on the live site. Root cause found: Better Auth swallows errors from `sendResetPassword`, so a failed send (e.g. Gmail rejecting the app password) still showed "check your email". Added a "Password-reset emails" card on Team & access (on/off with the sender address) with a **Send test email** button (`/api/admin/email-test`, admins only) that reports the exact cause in plain English (`describeEmailError()` in `src/lib/email/errors.ts`), plus `[email] …` log lines. Also strips spaces from `SMTP_PASSWORD` (Gmail shows app passwords in groups of four), trims `SMTP_USER`, and sets 10 s connect timeouts (nodemailer waits up to 2 minutes by default, longer than a serverless request). Verified against a fake SMTP server that accepts and one that rejects the login like Gmail. 2 new tests (154 total). |
| **2026-11-23 3:00PM** | Claude Code / Claude Opus 5.5 | Re-baseline PLAN.md | Updated PLAN.md to match what actually shipped: Week 3 marked as now, a new "Progress at a glance" table (ahead: AI Visibility built in Week 2 instead of Week 4, Free vs Premium added; behind: evaluation set, client role, tool registry), Week 2 items re-marked (Claude foundation mostly done via AI Visibility; streaming/caching, evaluation set, client role, Projects real-data check moved to Week 3), a "Carried over from Week 2" list at the top of Week 3 (evaluation set first, since it gates GEO Optimization and AI rewrite, plus the first real AI Visibility run), and Week 4 refocused on running AI Visibility on pilot brands instead of building it. |
| **2026-11-25 6:00PM** | Claude Code / Claude Opus 5.5 | Week 2 carry-overs + AI rewrite (everything but GEO Optimization) | **Client role:** read-only `client` role that sees only assigned projects (`project_member`), client invites with a project, project checkboxes on Team & access, `requireProjectView` / `requireEditor` guards on every project, audit and AI Visibility route, edit controls hidden on pages. **Abuse controls:** per-IP rate limits on the public tool APIs (`api_rate`, 429 + Retry-After; the crawler retries), `admin_audit` log of admin actions shown on Team & access. **Projects:** paginated history (25 per page). **Claude foundation:** `generateJson()` (streaming, cached system prompt, JSON schema output, refusal fallback, budget check), `recordAiUsage()` with monthly budget alerts at 50/80/100% (`ai_alert`, emailed to admins) and an AI budget card. **AI rewrite** in the Content Optimizer (Premium): 4 title+meta variants or a description rewrite in 4 tones, each re-scored by our engine and fact-checked by the new `facts.ts` (invented numbers/prices/claims, dropped numbers, required facts), Use this + Undo. **Evaluation set v1:** 30 cases in `docs/eval/cases.json` with facts to preserve, `npm run eval:baseline` (committed `baseline.md`: avg title 42, meta 56, description SEO 41) and `npm run eval` (real run, needs `EVAL_CONFIRM=1`). Tool registry sync test. Migration `0004_clients_abuse_alerts`. 174 tests; 25-step browser run (pagination, AI rewrite against a fake streaming Claude server, client isolation incl. API 403/404, admin log and budget, 429 on the 21st analyze call, signed-out Premium prompt) plus an iPhone SE overflow check. No real API money spent. |
| **2026-11-25 8:00PM** | Claude Code / Claude Opus 5.5 | AI Rewrite as its own Premium tab | AI rewrite was hard to find at the bottom of the Content Optimizer, so it is now its own tab: `/ai-rewrite` (in `nav.ts` with `premium: true`, in `PREMIUM_TOOL_PATHS`, gold crown in the sidebar and a homepage card with its own preview and icon). The page gates with `premiumPageAccess()` / `<PremiumGate>`, blocks read-only clients, and renders `ContentClient variant="ai"` with the AI panel above the copy fields; the Content Optimizer now shows an "Open AI Rewrite →" card instead. Homepage grid: 9 cards with three wide ones and `grid-flow-row-dense` so rows fill evenly. 174 tests; browser check (sidebar crown, signed-out gate, link from Content Optimizer, panel position, suggestions against a fake Claude server, iPhone SE). |
| **2026-11-25 11:17AM** | Claude Code / Claude Opus 5.5 | Building (Week 3: GEO Optimization) | Built the GEO Optimization tool (`/geo-optimization`, now live in `nav.ts`) with four tabs. **Answer-first rewrite** (Premium): live GEO score of a Markdown draft using the Page Analyzer's answer-ready checks (refactored into `analyzeAnswerReady()` in geo.ts so drafts and live pages are judged alike); Claude restructures it (summary lead, question headings, 25–90 word answers); the result is re-scored, fact-checked (`checkFacts`, preserve mode) and shown as a block/word side-by-side diff to accept (with Undo) or reject. **FAQ generator**: Q&A already on the page (free) plus Claude suggestions from the page only, each fact-checked; editable list → FAQPage JSON-LD and an on-page FAQ section. **Schema builder** (free): Product, Organization with sameAs, Article; validated against Google's required/recommended properties before export (`schema.ts`). **AI access kit** (free): robots.txt rules for AI search vs training bots, merged into an existing file (or loaded from a site via `/api/audit/discover`, which now returns `robotsTxt`) and re-verified with the shared robots matcher; llms.txt from a Site Audit CSV export or URL lines. New `/api/ai/geo` route (editor-only, `aiGeo` rate limit 10/min, budget-checked via `generateJson`). 32 new tests (206 total), including the streamed request path against a local fake Claude server. Verified locally in open mode with a fake Claude server (no real spend), and at 375px wide with no overflow. Not yet run against the real API. |
| **2026-12-03 2:45PM** | Claude Code / Claude Opus 5.5 | Building (Week 4: Guide + guided demo) | **Guided demo** (`/guide/demo`, public, works signed out): a 4-step walkthrough on the Example PC product page: audit (SEO 94 / GEO 61, real engine), fix with GEO Optimization (AI access kit robots.txt, prepared answer-first rewrite that passes the real fact check, Product/Organization/FAQPage schema validated by the schema builder, byline/date/sources), re-score with a "what changed" list (all fixes: SEO 97 / GEO 100), and an AI Visibility step scored by the real visibility engine on prepared example answers, with the live cost estimate. Every combination of fixes is scored server-side once (`"use cache"`) with `analyzePage`; no AI calls, no API spend. **How we measure** (`/guide/how-we-measure`): every SEO/GEO check with what passes, its weight, scored/bonus/note, and why the fix helps, plus the score formula, AI Visibility score and fact check; generated from `src/lib/seo/methodology.ts`. Guide links to both; `HELP_LINKS` in `nav.ts` gained both pages, with longest-match highlighting in the sidebar. Guide FAQ updated now that AI rewriting exists. 14 new tests (220 total): demo fixes and scores, methodology in sync with engine ids/weights, help links public. |
| **2026-12-03 5:30PM** | Claude Code / Claude Opus 5.5 | Post-merge check + docs (Week 4) | Checked `main` after PRs #21 (GEO Optimization), #22 (guided demo + How we measure) and #23 (card dashboard): 235 tests, lint, typecheck and build green. Browser run on a local build: signed-out home shows the hero, signed-in shows the workspace, card links open tools pre-filled (`/audit?project=…&url=…`), a client's workspace shows only their project (cards and recent audits), `/api/ai/geo` is 401 signed out and 403 for clients, GEO Optimization's free tabs and the guided demo work signed out, no page errors; device sweep of 16 pages on iPhone SE, Pixel 7 and iPad mini with no sideways scrolling. Docs: PLAN.md now marks Week 4 as now, the dashboard as done (accessibility pass still open) and drops the demo video (no longer needed; the guided demo is the live-demo fallback); CLAUDE.md architecture lists the dashboard files. |
| **2026-12-03 7:30PM** | Claude Code / Claude Opus 5.5 | Pre-show accessibility pass + security review | **Accessibility:** axe-core scan of 13 signed-out and 9 signed-in pages found 2 issue types: text contrast (`--subtle` #71717a was 3.8–3.9:1; now #85858e, 4.6–5.4:1 on every surface) and in-text links distinguished by color only (now underlined); re-scan: 0 WCAG A/AA violations. Added a "Skip to main content" link, `main#main`, and a global orange `:focus-visible` ring; checked keyboard flow and Escape on the mobile menu. **Security** (independent review by a helper agent, fixes verified here): SSRF bypass through IPv6 spellings (`[::ffff:127.0.0.1]` etc. passed the string check) fixed with `net.BlockList` ranges incl. IPv4-mapped, NAT64, 6to4, Teredo; DNS rebinding fixed by validating the connection's own DNS answers (undici `Agent` with `makeSafeLookup`, `undici` now a direct dependency); open redirect via `/sign-in?next=/\evil.com` fixed with `safeNextPath()`; per-person rate limit on `/api/visibility/runs/[id]/next` (`aiVisibility`, 30/min) with the run loop waiting on 429; security headers (X-Frame-Options DENY, frame-ancestors none, nosniff, Referrer-Policy, Permissions-Policy). Left for the team: unverified UW sign-ups (anyone typing an @uw.edu address gets a member account that can edit any project and use the AI budget) and pre-registering every ADMIN_EMAILS/invited address. 266 tests (new: every IPv6 form, connect-time rebinding against a local server, safe next paths); post-change browser run and device sweep green. |
| **2026-12-03 10:30PM** | Claude Code / Claude Opus 5.5 | Week 4: hands-on tour, Quick optimize, Quick report | **Tour:** "Try it on your own site" card at the top of `/guide/demo`; signed-in users get "Start the tour", signed-out visitors "Sign in to start" (returns to the demo). An 8-step overlay (`src/components/Tour.tsx`, steps in `src/lib/tour.ts`) moves across Home, Projects, Page Analyzer, AI Rewrite, GEO Optimization and AI Visibility, highlights each box (`data-tour` markers) and says what to do; the page stays usable underneath, Back/Next/End, step kept in sessionStorage, "Resume tour" on other pages, bottom sheet on phones with the target scrolled into view. `tour.test.ts` fails if a step points at a marker that no longer exists. **Quick optimize** (GEO Optimization): paste a link → new public `/api/geo/import` (SSRF-safe fetch, `geoImport` 20/min) turns the page into a Markdown draft (`html-to-draft.ts`: main content only, headings/lists/tables, product facts from JSON-LD) with its live GEO score, fills the editor, FAQ, Schema and AI access tabs, and optionally starts the AI answer-first rewrite. Dashboard GEO links now pre-fill it. **Quick report** (Projects & History and each project page): paste a link → full SEO + GEO report saved to the project matching the site's domain (created if none) and opened. **Bug fix:** GEO Optimization dropped the first edit typed into any box (a parent state update on input clashed with it); now a transition. 14 new tests (280 total); 35-step browser run (tour start/next/back/resume/end, both quick tools with stubbed fetches and a fake Claude server, signed-out view, iPhone SE, axe 0 violations). No real API spend. |
| **2026-12-03 11:00PM** | Claude Code / Claude Opus 5.5 | Clearer way back to Home | Added a **Home** link with a house icon at the top of the sidebar (and the phone menu, which shares the list), above Tools, highlighted on `/`. Before, only the logo went home. One fixed label for everyone: the sidebar renders before the session is known, so a signed-in-only "Dashboard" label flickered. Checked signed in, signed out and on iPhone SE (no sideways scroll); 280 tests. |
| **2026-12-04 12:15AM** | Claude Code / Claude Opus 5.5 | Shorter tour for the presentation | Cut the Page Analyzer and Save to project steps from the tour (they repeated Quick report), so it is now 6 steps, about 3 minutes: Workspace → Quick report → AI Rewrite → Quick optimize → AI Visibility → Projects. Removed the two unused `data-tour` markers. 278 tests; click-through of all 6 steps on a local build (each step highlights its box, Finish closes). |
| **2026-12-04 1:00AM** | Claude Code / Claude Opus 5.5 | Tour controls for presenting | The tour card now has a fixed control row that keeps its layout on every step: Restart (icon), ◀ Back, Next ▶ / Finish, End (icon); buttons that don't apply are disabled rather than hidden. Clickable step dots jump to any step; keyboard ← / → / Esc (ignored while typing in a field). The "Resume tour" bar gained Restart. The card is see-through (80% + light blur) so the page shows behind it, and turns solid on hover or keyboard focus. 278 tests; 22-step browser check (buttons, dots, keys, typing in a field, Resume bar restart, see-through/solid, axe 0 violations, iPhone SE one-row controls). |
| **2026-12-04 2:00AM** | Claude Code / Claude Opus 5.5 | Tour fixes from a test run | **Step 3 (AI Rewrite) was a dead end:** it lit up only the AI panel while the keyword/title/description boxes it needs sat dimmed under the tour card. The step now lights up the panel and those boxes together (`data-tour="ai-rewrite-editor"` wrapper in ContentClient), and `placeTip()` puts the card beside tall targets (then the far side, then the bottom-right corner) instead of on top of them; tall targets scroll to their top. **Esc now pauses** instead of ending: the card hides and "Resume tour" appears (kept across reloads via `seo-studio:tour-paused`); only ✕ ends the tour. **Minimize** button on the card (title + controls only, kept across steps) so phones can see the form. `tour.test.ts` accepts conditional markers and covers side/corner placement (279 tests); 17-step browser check at 1440×900, 1280×720 and iPhone SE (card covers none of the boxes, Suggest returns suggestions from a fake Claude server, pause/resume/restart/end, minimize persists). |
| **2026-12-04 2:30AM** | Claude Code / Claude Opus 5.5 | Tour step 3 includes the body text | The AI Rewrite step's lit-up area (`ai-rewrite-editor` wrapper in ContentClient) now runs from the AI panel through the URL and Body / product description boxes, so "Rewrite description" has its input in view; step text mentions both buttons. 279 tests; browser check at 1440×900 and 1280×720 (lit area reaches the body box, card beside it and never over it when scrolled, Rewrite description and Suggest titles & metas both return results from a fake Claude server) and iPhone SE. |
| **2026-12-04 3:00AM** | Claude Code / Claude Opus 5.5 | Tour: no surprise page jumps, "−" button | A test run on step 5 (AI Visibility) felt like being pushed out: the next step opened another page and ended the tour before the setup was even run. AI Visibility is now two steps on the same page: **Set up** (questions, brand, competitors → Save setup) and **Run** (`visibility-run` marks the Run now bar, shown once saved, plus the results once they exist; the overlay lights up the union of all elements with a step's marker; this step's card sits in the bottom-right corner via `placement: "corner"` so the results stay readable). Whenever Next opens a different page the card says "Next opens <page>. Finish here first." and the button reads "Next page" (`nextPageName()` in tour.ts). The minimize chevron is replaced by a **"−"** that shrinks the card to the Resume bar (same as Esc). Tour is 7 steps. 281 tests; browser checks for steps 3 and 5–6 (save keeps step 5, Run now keeps step 6, results lit, Next page → Projects, "−" → Resume, iPhone SE). |
| **2026-12-04 3:30AM** | Claude Code / Claude Opus 5.5 | Record real-credit testing | Recorded that real-credit testing of every Claude feature was done on the live site on the admin account "Ashvir UW" (reported by Ashvir; not verifiable from the sandbox): new "Testing status" section in CLAUDE.md, PLAN.md progress table and checklists updated (AI Visibility first real run ticked). The evaluation run is still open. |
| **2026-12-08 4:30PM** | Claude Code / Claude Opus 5.5 | Final bug scan | Independent review of the newest code plus a browser sweep (17 pages × signed out / admin / member / client × desktop and iPhone SE: no page errors, 5xx or sideways scroll). Fixed 7 bugs: Start over could replay Quick optimize's paid AI rewrite on the next draft (`autoRun` reset, `lastAuto` starts from the current value, 40-word minimum); a new import kept the previous page's rewrite so Accept could paste it over the wrong page (rewrite now only valid for the draft it was made from); `htmlToDraft` dropped the whole page when a wrapper or `<html>` had a noise-looking class, and its 30,000-char cap failed without paragraph breaks; Quick report stayed on "Working…" when you came back to Projects; read-only clients could start a tour they couldn't complete (now hidden, with a note); Esc with the phone menu open also shrank the tour. Also: the tour card goes to the corner (not a full-width strip) when its target is missing on desktop, arrow keys inside tab lists no longer move the tour, and the overlay only re-renders when something moved. 283 tests (2 new for html-to-draft); 11 targeted browser checks against a fake Claude server that counts calls. |
| **2026-12-13 3:30PM** | Claude Code / Claude Opus 5.5 | Week 5: handoff docs, roadmap, retrospective | **Docs:** new `docs/admin-guide.md` (who is an admin, roles and how people get in, clients, both password-reset paths, AI budget and caps, switching on weekly AI Visibility runs, activity log, common problems), linked from the README; fixed README lines that still called GEO Optimization "when it ships". **PLAN.md:** calendar and progress table moved to Week 5, handoff docs and roadmap ticked, backlog turned into a ranked post-course roadmap (email verification first since it closes the only open security risk, then the real evaluation run and the pilot). **Smoke test** of the live site, signed out: home, guided demo, How we measure, Page Analyzer on a live URL (example.com: SEO 67 / GEO 71), AI Rewrite shows the Premium gate, sign-in page, `/admin` redirects to sign-in; no console errors, no AI spend. `v1.0.0` tag still to do (after this PR merges). 283 tests passing, no code changes. **Retrospective:** *What worked:* a pure, framework-free engine with one `Check` contract made every new tool cheap and testable (283 tests); "rule-based first" meant the product was useful before any AI key existed; building every AI feature against a local fake Claude server kept real spend near zero until the Dec 4 live test; one-request-per-step designs (Site Audit, AI Visibility) avoided serverless timeouts; this Development log let each agent session pick up where the last ended. *What didn't:* Google sign-in was blocked by OAuth verification and cost a day before switching to UW email accounts; the plan order drifted (AI Visibility built in Week 2, evaluation set and client role slipped to Week 3), so PLAN.md needed re-baselining; the real evaluation run and the client pilot never happened, so there's no before/after proof on real sites; silent failures (Better Auth swallowing email errors) were only found on the live site. *Lessons building with AI agents:* agents move fast when the guide (CLAUDE.md) states conventions and guardrails explicitly, such as never fetching user URLs directly and never spending API money without a teammate's OK; tests that keep registries in sync (nav.ts vs access lists, methodology vs engine) caught drift agents would otherwise introduce; and the things agents can't do (recruit users, approve spending, check real email) are what ended up unfinished, so schedule them early. |
| **2026-12-14 6:45PM** | Claude Code / Claude Opus 5.5 | Artifact 5 demo video | New `demo/` folder: `record.ts` (run with `npx tsx demo/record.ts`) builds the app, starts it against a throwaway PGlite database (`.data/demo-video/`) with one seeded admin session, answers page fetches with `demo/sample-page.html` (fictional store) via Playwright routes, and points Claude calls at `demo/fake-claude.mjs` (pre-written, fact-safe streamed answers; no real credits). Playwright records a 1280×720 walkthrough (Page Analyzer, Quick report, AI Rewrite with fact-check flags, GEO Optimization quick optimize + diff + accept + schema, guided demo before/after + AI Visibility, hands-on tour) with a visible cursor and on-screen captions; ffmpeg encodes H.264 MP4 with a mov_text CC track, also saved as `.srt`; the script fails outside 60–120 s. Output: `demo/seo-geo-studio-demo.mp4` (94.1 s, 3.7 MB), linked from README; `demo/` excluded from the app's tsconfig. 283 tests, lint, typecheck green. |
| **2026-12-14 7:00PM** | Claude Code / Claude Opus 5.5 | v1.0.0 release | Tagged `v1.0.0` at `8dd1ae1` (the PR #31 merge, demo video included) with a GitHub Release and notes; created by Ashvir in the GitHub web UI because this session can only push its own branch (tag push and the Git API were refused). Verified the tag and release from here. PLAN.md: v1.0 release ticked, progress table and "what's left" updated. |
| **2026-12-14 7:15PM** | Claude Code / Claude Opus 5.5 | Make the demo video easy to find | README: a "▶ Demo video (94 s)" section right under the title with a clickable thumbnail (`demo/seo-geo-studio-demo.jpg`) and a bold link to the MP4. `demo/record.ts` now writes the thumbnail too (`--poster-only` remakes it from the existing video). The video itself is unchanged; it stays in `demo/` next to the script that made it. |
| **2026-12-14 7:40PM** | Claude Code / Claude Opus 5.5 | Demo video plays in the browser | GitHub's file viewer refuses to play the 3.7 MB MP4 ("we can't show files that are this big"), so the live site now serves a copy at `/videos/seo-geo-studio-demo.mp4` (`public/videos/`; `record.ts` copies it there on every recording). `/videos` added to the proxy's public paths (static file, no data); checked on a local build with sign-in on: signed out the video is 200 `video/mp4` with range requests (206), `/account` still redirects and `/api/projects` is 401. README thumbnail and link point at the live-site URL; the committed `demo/` file is still linked. 283 tests, lint green. |
| **2026-12-14 8:00PM** | Claude Code / Claude Opus 5.5 | Demo video: real logo | The title and closing cards showed a plain orange square; `demo/record.ts` now draws the app's logo (the `Logo.tsx` gradient tile with the trend arrow). Re-recorded: 95.0 s; `public/videos/` copy and README thumbnail regenerated by the script; docs say 95 s. |
