import Link from "next/link";
import { premiumPageAccess } from "@/lib/auth/page-guard";
import { canEdit } from "@/lib/auth/access";
import { getWorkspace, type RecentAudit } from "@/lib/db/dashboard-repo";
import { nextAction, projectToolLinks, type ProjectCardData } from "@/lib/dashboard";
import { scoreColor } from "@/components/ScoreRing";
import { Time } from "@/components/Time";

/**
 * Client-first home: project cards with SEO / GEO / AI-visibility tiles, the next recommended step and
 * tools that open in that project's context. Renders `fallback` (the public home hero) for visitors
 * without saved data access, so signed-out users see the same page as before.
 */
export async function Workspace({ fallback }: { fallback: React.ReactNode }) {
  const access = await premiumPageAccess();
  if (!access.user) return <>{fallback}</>;
  const viewer = access.user;
  const editor = canEdit(viewer.role);
  const ws = await getWorkspace(viewer);

  return (
    <section aria-labelledby="workspace-title" className="rise" data-tour="workspace">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 id="workspace-title" className="text-2xl font-semibold tracking-tight">Your workspace</h1>
          <p className="text-sm text-muted">Each project&apos;s scores and the one thing to do next.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {editor && <Link href="/projects" className="btn">New project</Link>}
          {ws.totalProjects > 0 && (
            <Link href="/projects" className="btn-ghost">
              All projects{ws.totalProjects > ws.cards.length ? ` (${ws.totalProjects})` : ""}
            </Link>
          )}
        </div>
      </div>

      {ws.cards.length === 0 ? (
        <EmptyWorkspace editor={editor} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {ws.cards.map((c) => <ProjectCard key={c.id} card={c} editor={editor} />)}
        </div>
      )}

      {ws.recent.length > 0 && <RecentAudits audits={ws.recent} />}
    </section>
  );
}

function EmptyWorkspace({ editor }: { editor: boolean }) {
  if (!editor) {
    return <div className="card text-sm text-muted">No projects have been shared with you yet. Ask the team that invited you.</div>;
  }
  return (
    <div className="card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-medium">Start with a project</h2>
        <p className="mt-1 text-sm text-muted">
          A project groups one site or client. Create one, then run a Site Audit and click <b className="text-foreground">Save to project</b> to get its baseline.
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <Link href="/projects" className="btn">Create a project</Link>
        <Link href="/guide" className="btn-ghost">Read the playbook</Link>
      </div>
    </div>
  );
}

function ProjectCard({ card, editor }: { card: ProjectCardData; editor: boolean }) {
  const links = projectToolLinks(card);
  const next = nextAction(card, { canEdit: editor });
  const tools = [
    { label: "Site Audit", href: links.audit, show: editor },
    { label: "Page Analyzer", href: links.analyzer, show: editor },
    { label: "GEO Optimization", href: links.geo, show: editor },
    { label: "AI Visibility", href: links.visibility, show: true },
  ].filter((t) => t.show && t.href !== next.href);

  return (
    <article className="card flex min-w-0 flex-col gap-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-medium">
            <Link href={links.project} className="flex min-h-8 items-center hover:text-accent"><span className="truncate">{card.name}</span></Link>
          </h2>
          <p className="truncate text-xs text-subtle">{card.domain ?? "No domain set"}</p>
        </div>
        <p className="shrink-0 text-right text-xs text-muted">
          {card.auditCount} audit{card.auditCount === 1 ? "" : "s"}
          {card.lastAuditAt && <><br /><Time iso={card.lastAuditAt} relative /></>}
        </p>
      </header>

      <div className="grid grid-cols-3 gap-2">
        <ScoreTile label="SEO" score={card.seoScore} empty="No audit" />
        <ScoreTile label="GEO" score={card.geoScore} empty="No audit" />
        <ScoreTile label="AI visibility" score={card.visibilityScore} empty={card.visibilitySetUp ? "Not run" : "Not set up"} />
      </div>

      <Link href={next.href} className="group block rounded-xl border border-accent/40 bg-accent-soft p-3 transition hover:border-accent">
        <div className="text-[11px] font-medium uppercase tracking-wide text-accent">Next step</div>
        <div className="mt-0.5 font-medium group-hover:text-accent">{next.label} →</div>
        <p className="mt-1 text-xs text-muted">{next.why}</p>
      </Link>

      {tools.length > 0 && (
        <nav aria-label={`Tools for ${card.name}`} className="mt-auto flex flex-wrap gap-2">
          {tools.map((t) => (
            <Link key={t.label} href={t.href} className="pill hover:border-accent/50 hover:text-foreground">{t.label}</Link>
          ))}
        </nav>
      )}
    </article>
  );
}

function ScoreTile({ label, score, empty }: { label: string; score: number | null; empty: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-surface-2/40 p-2.5 text-center">
      <div className="truncate text-[11px] text-subtle">{label}</div>
      {score === null ? (
        <div className="mt-1 text-sm text-muted">{empty}</div>
      ) : (
        <div className="mt-0.5 text-2xl font-semibold tabular-nums" style={{ color: scoreColor(score) }} aria-label={`${label} score ${score} out of 100`}>
          {score}
        </div>
      )}
    </div>
  );
}

function RecentAudits({ audits }: { audits: RecentAudit[] }) {
  return (
    <div className="card mt-4">
      <h2 className="label">Recent audits</h2>
      <ul className="divide-y divide-border">
        {audits.map((a) => (
          <li key={a.id}>
            <Link href={`/projects/${a.projectId}/audits/${a.id}`} className="flex min-h-10 items-center gap-3 py-2 text-sm hover:text-accent">
              <span className="score-badge shrink-0" style={{ background: scoreColor(a.score) }}>{a.score}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{a.url}</span>
                <span className="block truncate text-xs text-subtle">{a.projectName} · {a.kind === "site" ? "Site audit" : "Page audit"}</span>
              </span>
              <span className="shrink-0 text-xs text-muted"><Time iso={a.createdAt} relative /></span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
