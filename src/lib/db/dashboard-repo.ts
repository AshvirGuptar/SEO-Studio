/** Reads for the home-page workspace: one summary per project plus recent audits. */
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "./index";
import { audit, project, visibilitySetup } from "./schema";
import { listMemberProjectIds, listProjects } from "./repo";
import { listRunsWithResults } from "./visibility-repo";
import { summarizeRun } from "../seo/visibility";
import { DASHBOARD_LIMITS, type ProjectCardData } from "../dashboard";
import type { Role } from "../auth/access";

/**
 * GEO score saved inside an audit's JSON: page audits keep the full report (report.geo.summary.score),
 * site audits keep the crawl's average (audit.avgGeoScore). Reports saved before GEO existed have neither.
 */
const geoScoreSql = sql<number | null>`coalesce(
  (${audit.data} #>> '{report,geo,summary,score}')::int,
  (${audit.data} #>> '{audit,avgGeoScore}')::int
)`;

export interface RecentAudit {
  id: string;
  projectId: string;
  projectName: string;
  kind: "page" | "site";
  url: string;
  score: number;
  createdAt: Date;
}

export interface Workspace {
  cards: ProjectCardData[];
  /** All projects the viewer can see (cards show only the most recently active ones). */
  totalProjects: number;
  recent: RecentAudit[];
}

export async function getWorkspace(viewer: { id: string; role: Role }): Promise<Workspace> {
  const projects = await listProjects(viewer);
  const shown = projects.slice(0, DASHBOARD_LIMITS.maxCards);
  const cards = await Promise.all(shown.map((p) => projectCard(p)));
  return { cards, totalProjects: projects.length, recent: await recentAudits(viewer) };
}

async function projectCard(p: Awaited<ReturnType<typeof listProjects>>[number]): Promise<ProjectCardData> {
  const db = getDb();
  const [[geo], [site], [setup], runs] = await Promise.all([
    db.select({ score: geoScoreSql }).from(audit)
      .where(and(eq(audit.projectId, p.id), sql`${geoScoreSql} is not null`))
      .orderBy(desc(audit.createdAt)).limit(1),
    db.select({ id: audit.id }).from(audit).where(and(eq(audit.projectId, p.id), eq(audit.kind, "site"))).limit(1),
    db.select({ id: visibilitySetup.projectId }).from(visibilitySetup).where(eq(visibilitySetup.projectId, p.id)),
    listRunsWithResults(p.id, 5),
  ]);

  // Latest run with at least one answered prompt (a stopped run with answers still counts).
  let visibilityScore: number | null = null;
  let lastVisibilityAt: Date | null = null;
  for (const run of runs) {
    const answered = run.results.filter((r) => r.status === "done");
    if (answered.length === 0) continue;
    visibilityScore = summarizeRun(answered.map((r) => ({ hits: r.hits ?? [] })), run.brands).score;
    lastVisibilityAt = run.completedAt ?? run.createdAt;
    break;
  }

  return {
    id: p.id,
    name: p.name,
    domain: p.domain,
    auditCount: p.auditCount,
    lastAuditAt: p.lastAuditAt,
    seoScore: p.lastScore,
    geoScore: geo?.score ?? null,
    hasSiteAudit: !!site,
    visibilitySetUp: !!setup,
    visibilityScore,
    lastVisibilityAt,
  };
}

async function recentAudits(viewer: { id: string; role: Role }): Promise<RecentAudit[]> {
  const only = viewer.role === "client" ? await listMemberProjectIds(viewer.id) : null;
  if (only && only.length === 0) return [];
  return getDb()
    .select({
      id: audit.id, projectId: audit.projectId, projectName: project.name, kind: audit.kind,
      url: audit.url, score: audit.score, createdAt: audit.createdAt,
    })
    .from(audit)
    .innerJoin(project, eq(project.id, audit.projectId))
    .where(only ? inArray(audit.projectId, only) : undefined)
    .orderBy(desc(audit.createdAt))
    .limit(DASHBOARD_LIMITS.recentAudits);
}
