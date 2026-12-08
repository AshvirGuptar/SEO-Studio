"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { normalizeDomain } from "@/lib/seo/visibility";

interface ProjectOption { id: string; name: string; domain: string | null }

/**
 * Paste a link, get a saved report: runs the full Page Analyzer report (SEO + GEO + AI crawler
 * access), saves it to a project (the given one, or the one matching the site's domain, created if
 * needed) and opens it. Editors only; the API checks that too.
 */
export function QuickReport({ project }: { project?: ProjectOption }) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const host = normalizeDomain(url);

  async function json<T>(input: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
    const r = await fetch(input, { ...init, headers: { "content-type": "application/json", ...init?.headers } });
    return { ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) };
  }

  async function findOrCreateProject(domain: string): Promise<ProjectOption> {
    const list = await json<ProjectOption[]>("/api/projects");
    const projects = Array.isArray(list.data) ? list.data : [];
    const match = projects.find((p) => p.domain && p.domain.replace(/^www\./, "") === domain.replace(/^www\./, ""));
    if (match) return match;
    const created = await json<ProjectOption>("/api/projects", { method: "POST", body: JSON.stringify({ name: domain, domain }) });
    if (created.ok) return created.data;
    // A project with that name but no domain already exists: use it.
    const byName = projects.find((p) => p.name.toLowerCase() === domain.toLowerCase());
    if (byName) return byName;
    throw new Error(created.data.error ?? "Couldn't create a project for that site.");
  }

  async function run(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      setStep("Fetching and scoring the page…");
      const a = await json<{ url?: string; summary: { score: number }; checks: { severity: string }[]; keyword?: string }>("/api/analyze", { method: "POST", body: JSON.stringify({ url }) });
      if (!a.ok) throw new Error(a.data.error ?? "Couldn't analyze that page.");
      const report = a.data;
      const domain = normalizeDomain(report.url ?? url);
      if (!domain) throw new Error("That doesn't look like a valid URL.");
      setStep("Saving to your project…");
      const target = project ?? (await findOrCreateProject(domain));
      const issueCount = report.checks.filter((c) => c.severity === "fail" || c.severity === "warn").length;
      const saved = await json<{ id: string }>(`/api/projects/${target.id}/audits`, {
        method: "POST",
        body: JSON.stringify({ kind: "page", url: report.url ?? url, keyword: null, score: report.summary.score, issueCount, data: { report } }),
      });
      if (!saved.ok) throw new Error(saved.data.error ?? "Couldn't save the report.");
      setStep("Opening the report…");
      router.push(`/projects/${target.id}/audits/${saved.data.id}`);
      // Hidden pages keep their state, so reset for when the person comes back to Projects.
      setStep(null);
      setUrl("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setStep(null);
    }
  }

  const crawl = `/audit?${new URLSearchParams({ ...(project ? { project: project.id } : {}), ...(url ? { url } : {}) })}`;
  return (
    <form onSubmit={run} className="card space-y-3" data-tour="quick-report">
      <div>
        <h2 className="font-medium">Quick report</h2>
        <p className="mt-1 text-sm text-muted">
          Paste a page&apos;s link for a full SEO + GEO report, saved to {project ? <b className="text-foreground">{project.name}</b> : "its project (matched by the site's domain, or created for you)"}.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="quick-report-url">Page URL</label>
        <input id="quick-report-url" className="input min-w-0 flex-1" style={{ minWidth: "min(100%, 18rem)" }}
          placeholder={project?.domain ? `https://${project.domain}/` : "https://example.com/products/your-page"} value={url} onChange={(e) => setUrl(e.target.value)} required />
        <button className="btn" disabled={!!step}>{step ? "Working…" : "Get full report"}</button>
      </div>
      {step && <p className="text-sm text-muted" role="status">{step}</p>}
      {error && <p className="rounded-lg bg-fail/10 p-2 text-sm text-fail" role="alert">{error}</p>}
      <p className="text-xs text-subtle">
        {!project && host && <>Will save to the project for <b className="text-muted">{host}</b>. </>}
        Want every page instead? <Link href={crawl} className="text-accent underline underline-offset-2 hover:text-accent-hover">Crawl the whole site with Site Audit</Link>.
      </p>
    </form>
  );
}
