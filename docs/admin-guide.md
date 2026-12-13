# Admin guide

For whoever runs the live app (https://seo-studio-weld.vercel.app/). Setup and environment variables
are in the [README](../README.md); this page covers the day-to-day jobs. Almost everything happens on
**Team & access** (`/admin`), which only admins can see.

## Who is an admin
- Anyone whose email is in `ADMIN_EMAILS` (Vercel → Settings → Environment Variables, comma-separated)
  is always an admin and can't be locked out from inside the app. Changing env vars needs a redeploy.
- An admin can also promote anyone to **Admin** in the Role column on Team & access. You can't change
  your own role.

## People and roles
| Role | Can do |
| --- | --- |
| **Admin** | Everything below, plus Team & access: invites, roles, client projects, password resets, AI budget, activity log. Can delete any project or audit. |
| **Member** | Use every tool, including Premium (AI) tools; create projects, save audits, run AI features, delete their own work. |
| **Client (read-only)** | Sees only the projects assigned to them: audits, history and AI Visibility results. Can't create, save, edit, delete or run AI. |

How people get in:
- **UW email:** anyone with a UW address creates an account on the sign-in page and is a member at
  once (`SIGNUP_DOMAINS`, default `uw.edu`). Addresses aren't verified, so watch the people list and
  disable anyone who shouldn't be there.
- **Testers (e.g. professors):** put their emails in `APPROVED_EMAILS` and they become members as soon
  as they sign up, from any domain.
- **Invites:** Team & access → **Invite by email**, choose the role, then tell the person to create an
  account with that address. Works for any address. Pending invites can be **Revoke**d.
- **Anyone else** who signs up shows as pending until an admin clicks **Approve**.

To remove access, click **Disable** on the person's row (it signs them out); **Re-enable** undoes it.

## Clients
1. Create the client's project first (Projects → New project) and save a baseline Site Audit or Page
   Analyzer report to it.
2. Team & access → Invite by email → role **Client (read-only)** → choose the project they see.
3. For an existing person, switch their role to Client and tick their projects in the list that
   appears. It saves straight away.

## Password resets
- **With email set up** (`SMTP_USER` + `SMTP_PASSWORD`, the app's Gmail account with an app password):
  "Forgot password?" emails a reset link that works once and lasts 60 minutes. Nothing for you to do.
  If people say no email arrives, use **Send test email** on the *Password-reset emails* card: it
  reports the exact cause (usually an expired or mistyped Gmail app password).
- **Without email:** the request shows under *Password reset requests* with a 4-character code. Ask
  the person for the code they see, check it matches, then **Approve** (or **Deny**). Only the browser
  that asked can finish the reset. Approvals expire after 24 hours. You can't approve your own; another
  admin must.

## AI budget
- The *AI budget this month* card shows spending against the monthly cap.
- Limits (Vercel env vars, redeploy after changing):
  - `AI_DAILY_USER_LIMIT_USD`: per person per day (UTC), default `2`.
  - `AI_MONTHLY_BUDGET_USD`: whole app, default `10`. AI features pause when it's reached and come
    back next month (or when you raise it).
- Admins are emailed at 50%, 80% and 100% of the monthly budget (needs the email settings).
- To cut costs, set `AI_MODEL=claude-sonnet-5-5` or `claude-haiku-5-5`, and keep
  `AI_WEB_SEARCH_MAX_USES` low (default 2). Rough costs: AI Visibility $0.05–$0.10 per question,
  AI rewrite $0.02–$0.05 per request.
- Without `ANTHROPIC_API_KEY` every AI button stays visible but disabled; the free tools keep working.

## Weekly AI Visibility runs
1. Set `CRON_SECRET` in Vercel (any long random string) and redeploy. Vercel calls
   `/api/cron/visibility` once a day (`vercel.json`).
2. In a project's AI Visibility setup, tick the weekly re-run box and save.
3. The daily job starts runs that are due and works through their questions within a time limit;
   anything left continues the next day. Weekly runs count against the same AI budget, so check the
   cost estimate on the setup page first (questions × weeks).

## Activity log
*Recent admin activity* lists every admin action: invites, role and status changes, client projects,
password-reset approvals and test emails. Use it to answer "who changed this?".

## If something breaks
- **Sign-in says "Invalid origin":** you're on an unusual address. Add it to `TRUSTED_ORIGINS`.
- **Someone is told to wait and try again:** sign-in is limited to 10 tries per minute per IP and sign-up to
  10 per 10 minutes. Waiting fixes it.
- **AI buttons are disabled for everyone:** check the key is set and the monthly budget isn't used up.
- **Need to lock the whole site quickly:** set `SITE_USERNAME` + `SITE_PASSWORD` (HTTP Basic Auth in
  front of everything) and redeploy.
- Vercel → the project → Logs shows server errors; email problems are logged as `[email] …` lines.
