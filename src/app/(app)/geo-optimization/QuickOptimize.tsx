"use client";

import { useState } from "react";
import { Crown } from "@/components/Crown";
import { scoreColor } from "@/components/ScoreRing";
import { usePrefillUrl } from "@/components/usePrefillUrl";
import type { PageDraft } from "@/lib/seo/html-to-draft";
import type { AiAccess } from "./ui";

export interface ImportedPage extends PageDraft {
  liveGeoScore: number | null;
  liveSeoScore: number;
}

/**
 * Paste a link, get to work: loads the page's copy into the editor (scored at once), pre-fills the
 * FAQ, schema and AI access tabs, and (signed in, with AI on) can start the answer-first rewrite.
 */
export function QuickOptimize({ ai, onImported }: { ai: AiAccess; onImported: (page: ImportedPage, runAi: boolean) => void }) {
  const [url, setUrl] = useState("");
  const [runAi, setRunAi] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<ImportedPage | null>(null);
  usePrefillUrl(setUrl, !busy && !done);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/geo/import", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url }) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error ?? "Couldn't load that page.");
      setDone(data);
      onImported(data, ai === "ready" && runAi);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load that page.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={go} className="card space-y-3" data-tour="geo-quick-optimize">
      <div>
        <h2 className="font-medium">Quick optimize</h2>
        <p className="mt-1 text-sm text-muted">Paste a page&apos;s link: we load its copy below, score it, and fill in the FAQ, schema and AI access tabs.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="geo-quick-url">Page URL</label>
        <input id="geo-quick-url" className="input min-w-0 flex-1" style={{ minWidth: "min(100%, 18rem)" }} placeholder="https://example.com/products/your-page"
          value={url} onChange={(e) => setUrl(e.target.value)} required />
        <button className="btn" disabled={busy}>{busy ? "Loading page…" : "Quick optimize"}</button>
      </div>
      {ai === "ready" ? (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={runAi} onChange={(e) => setRunAi(e.target.checked)} />
          <span className="flex items-center gap-1.5"><Crown size={12} /> Also rewrite it answer-first with AI (about $0.05–$0.10)</span>
        </label>
      ) : (
        <p className="flex items-center gap-1.5 text-xs text-subtle"><Crown size={12} /> The AI rewrite needs a signed-in account; loading and scoring the page is free.</p>
      )}
      {error && <p className="rounded-lg bg-fail/10 p-2 text-sm text-fail" role="alert">{error}</p>}
      {done && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-border bg-surface-2/40 p-3 text-sm" role="status">
          <span className="min-w-0 break-words">Loaded <b className="text-foreground">{done.words} words</b> from {done.title || done.url}.</span>
          {done.liveGeoScore !== null && (
            <span>Live page GEO score <span className="score-badge" style={{ background: scoreColor(done.liveGeoScore) }}>{done.liveGeoScore}</span></span>
          )}
          <span className="text-xs text-subtle">The copy is in the editor below; the FAQ, Schema and AI access kit tabs are pre-filled too.</span>
        </div>
      )}
    </form>
  );
}
