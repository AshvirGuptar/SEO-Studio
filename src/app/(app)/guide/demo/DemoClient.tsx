"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Severity } from "@/lib/seo/types";
import type { DemoScore } from "@/lib/demo/score";
import {
  AFTER_COPY, ALL_FIXES, BEFORE_COPY, DEMO, DEMO_ANSWERS, DEMO_BRANDS, demoPageHtml, demoSchemas, FIXES, fixKey,
  ROBOTS_AFTER, ROBOTS_BEFORE, type Fix, type FixId,
} from "@/lib/demo/example-pc";
import { checkFacts, describeFactCheck } from "@/lib/seo/facts";
import { diffDrafts } from "@/lib/seo/geo-optimize";
import { jsonLdScript, validateJsonLd } from "@/lib/seo/schema";
import { analyzeAnswer, estimateRunCost, summarizeRun } from "@/lib/seo/visibility";
import { runHeadline } from "@/lib/seo/visibility-insights";
import { formatUsd } from "@/lib/ai/pricing";
import { CheckList } from "@/components/CheckList";
import { ScoreRing, scoreColor } from "@/components/ScoreRing";
import { StartOverButton } from "@/components/ResultActions";
import { Crown } from "@/components/Crown";

const STEPS = [
  { title: "Audit", hint: "Score the page" },
  { title: "Fix", hint: "GEO Optimization" },
  { title: "Re-score", hint: "What changed" },
  { title: "AI visibility", hint: "Are we cited?" },
] as const;

const SEV: Record<Severity, { glyph: string; cls: string; word: string }> = {
  fail: { glyph: "✕", cls: "bg-fail/15 text-fail", word: "Failed" },
  warn: { glyph: "!", cls: "bg-warn/15 text-warn", word: "Warning" },
  pass: { glyph: "✓", cls: "bg-pass/15 text-pass", word: "Passed" },
  info: { glyph: "i", cls: "bg-info/15 text-info", word: "Note" },
};

export function DemoClient({ scores, today, model, maxSearches }: {
  scores: Record<string, DemoScore>; today: string; model: string; maxSearches: number;
}) {
  const [step, setStep] = useState(0);
  const [applied, setApplied] = useState<Set<FixId>>(new Set());
  const before = scores.none;
  const now = scores[fixKey(applied)];

  function go(n: number) {
    setStep(n);
    document.getElementById("demo-steps")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function startOver() {
    setApplied(new Set());
    go(0);
  }
  const toggle = (id: FixId) => setApplied((s) => {
    const next = new Set(s);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  return (
    <div className="space-y-5">
      <div id="demo-steps" className="flex scroll-mt-20 flex-wrap items-center gap-3">
        <ol className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Demo steps">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <button type="button" onClick={() => go(i)} aria-current={step === i ? "step" : undefined}
                className={`flex min-h-10 w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition ${
                  step === i ? "border-accent/50 bg-accent-soft text-foreground" : "border-border bg-surface text-muted hover:text-foreground"}`}>
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${step === i ? "bg-accent text-accent-fg" : "bg-surface-2"}`}>{i + 1}</span>
                <span className="min-w-0">
                  <span className="block font-medium">{s.title}</span>
                  <span className="block truncate text-[11px] text-subtle">{s.hint}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
        {(step > 0 || applied.size > 0) && <StartOverButton onClick={startOver} />}
      </div>

      {step === 0 && <AuditStep score={before} />}
      {step === 1 && <FixStep before={before} now={now} applied={applied} toggle={toggle} setAll={(on) => setApplied(new Set(on ? ALL_FIXES : []))} today={today} />}
      {step === 2 && <RescoreStep before={before} now={now} applied={applied} onBack={() => go(1)} />}
      {step === 3 && <VisibilityStep model={model} maxSearches={maxSearches} />}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        {step > 0 ? <button type="button" className="btn-ghost" onClick={() => go(step - 1)}>← {STEPS[step - 1].title}</button> : <span />}
        {step < STEPS.length - 1
          ? <button type="button" className="btn" onClick={() => go(step + 1)}>Next: {STEPS[step + 1].title} →</button>
          : <Link href="/analyzer" className="btn">Try it on your own page →</Link>}
      </div>
    </div>
  );
}

// ---------- Step 1: Audit ----------

function AuditStep({ score }: { score: DemoScore }) {
  return (
    <div className="space-y-5">
      <section className="card space-y-4">
        <StepIntro n={1} title="Audit the product page">
          This is what the <Link href="/analyzer" className="text-accent underline underline-offset-2 hover:text-accent-hover">Page Analyzer</Link> reports for the Aurora 12GB
          product page, targeting the keyword <b>“{DEMO.keyword}”</b>, with the store&apos;s robots.txt checked.
        </StepIntro>
        <PageCard />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-surface-2/40 p-4"><ScoreRing summary={score.seo} label="SEO score" size={100} /></div>
          <div className="rounded-xl border border-border bg-surface-2/40 p-4"><ScoreRing summary={score.geo} label="GEO score (AI answers)" size={100} /></div>
        </div>
        <p className="text-sm text-muted">
          <b className="text-foreground">The classic SEO is in good shape, but AI answer engines would struggle with this page.</b>{" "}
          Its robots.txt blocks the crawlers ChatGPT search, Perplexity and Claude use to read pages, and the copy is one long
          marketing paragraph with no questions answered, no author, no date and no schema. Those are the GEO issues below.
        </p>
      </section>
      <section className="card">
        <h2 className="mb-3 font-medium">What the GEO check found</h2>
        <CheckList checks={score.geoChecks} />
      </section>
      <details className="card group">
        <summary className="flex min-h-8 cursor-pointer list-none items-center text-sm font-medium marker:hidden">
          <span className="mr-2 inline-block text-accent transition group-open:rotate-90">›</span>See the page copy and robots.txt we scored
        </summary>
        <div className="mt-3 grid gap-4 xl:grid-cols-2">
          <Code title="Page copy (before)">{BEFORE_COPY}</Code>
          <Code title="robots.txt (before)">{ROBOTS_BEFORE}</Code>
        </div>
      </details>
    </div>
  );
}

function PageCard() {
  return (
    <div className="rounded-xl border border-border bg-surface-2/40 p-3 text-sm">
      <div className="truncate font-mono text-xs text-subtle">{DEMO.url}</div>
      <div className="mt-1 text-[15px] text-info">Aurora 12GB 1440p Graphics Card | Example PC</div>
      <div className="text-muted">Shop the Aurora 12GB 1440p graphics card: 12 GB GDDR6X, 2,610 MHz boost clock, quiet cooling and a 3-year warranty. Ships the same day.</div>
    </div>
  );
}

// ---------- Step 2: Fix ----------

function FixStep({ before, now, applied, toggle, setAll, today }: {
  before: DemoScore; now: DemoScore; applied: Set<FixId>; toggle: (id: FixId) => void; setAll: (on: boolean) => void; today: string;
}) {
  const allOn = applied.size === ALL_FIXES.length;
  return (
    <div className="space-y-5">
      <section className="card space-y-4">
        <StepIntro n={2} title="Fix it with GEO Optimization">
          Each card below is one fix from <Link href="/geo-optimization" className="text-accent underline underline-offset-2 hover:text-accent-hover">GEO Optimization</Link> or
          the Guide&apos;s GEO checklist. Apply them in any order and watch the page get re-scored. Free fixes are rule-based and
          work for everyone. The <Crown size={12} className="inline align-[-1px]" /> AI fix shows a prepared example, because the live
          version calls Claude and needs a UW account.
        </StepIntro>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ScoreDelta before={before} now={now} />
          <button type="button" className={allOn ? "btn-ghost" : "btn"} onClick={() => setAll(!allOn)}>{allOn ? "Undo all fixes" : "Apply all fixes"}</button>
        </div>
      </section>
      <div className="grid gap-4 xl:grid-cols-2">
        {FIXES.map((f) => (
          <FixCard key={f.id} fix={f} on={applied.has(f.id)} toggle={() => toggle(f.id)} before={before} now={now}>
            <FixOutput id={f.id} applied={applied} today={today} />
          </FixCard>
        ))}
      </div>
    </div>
  );
}

function FixCard({ fix, on, toggle, before, now, children }: {
  fix: Fix; on: boolean; toggle: () => void; before: DemoScore; now: DemoScore; children: React.ReactNode;
}) {
  const find = (s: DemoScore, id: string) => [...s.checks, ...s.geoChecks].find((c) => c.id === id);
  return (
    <section className={`card flex flex-col gap-3 ${on ? "border-pass/40" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-medium">{fix.title}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted">{fix.tool}</span>
            {fix.kind === "free"
              ? <span className="rounded-full bg-surface-2 px-2 py-0.5 text-muted">Free · rule-based</span>
              : <span className="inline-flex items-center gap-1 rounded-full bg-premium-soft px-2 py-0.5 text-premium"><Crown size={11} /> Prepared example</span>}
          </div>
        </div>
        <button type="button" className={on ? "btn-ghost" : "btn"} onClick={toggle} aria-pressed={on}>{on ? "Undo" : "Apply fix"}</button>
      </div>
      <p className="text-sm text-muted">{fix.summary}</p>
      <ul className="space-y-1 text-sm" aria-label="Checks this fix targets">
        {fix.targets.map((id) => {
          const b = find(before, id);
          const n = find(now, id);
          const label = (n ?? b)?.label ?? id;
          return (
            <li key={id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <SevIcon s={b?.severity} />
              <span aria-hidden="true" className="text-subtle">→</span>
              <SevIcon s={n?.severity} />
              <span className="min-w-0">{label}</span>
            </li>
          );
        })}
      </ul>
      <details className="group mt-auto">
        <summary className="flex min-h-8 cursor-pointer list-none items-center text-sm text-accent marker:hidden">
          <span className="mr-2 inline-block transition group-open:rotate-90">›</span>Show the output
        </summary>
        <div className="mt-2 space-y-3">{children}</div>
      </details>
    </section>
  );
}

function FixOutput({ id, applied, today }: { id: FixId; applied: Set<FixId>; today: string }) {
  if (id === "access") {
    return (
      <>
        <p className="text-sm text-muted">Generated by the AI access kit from the store&apos;s file: the old “Block AI bots” group is replaced, everything else is kept.</p>
        <Code title="robots.txt (after)">{ROBOTS_AFTER}</Code>
      </>
    );
  }
  if (id === "rewrite") return <RewriteOutput />;
  if (id === "schema") {
    const schemas = demoSchemas(applied.has("rewrite"));
    return (
      <>
        <ul className="space-y-1 text-sm">
          {schemas.map((s) => {
            const v = validateJsonLd(s);
            const bad = v.filter((c) => c.severity === "fail").length;
            return (
              <li key={String(s["@type"])} className="flex items-center gap-2">
                <SevIcon s={bad ? "fail" : "pass"} />
                <span><b>{String(s["@type"])}</b>: {bad ? `${bad} problems` : `valid (${v.filter((c) => c.severity === "pass").length} checks passed)`}</span>
              </li>
            );
          })}
        </ul>
        {!applied.has("rewrite") && <p className="text-xs text-subtle">FAQPage markup is added once the rewrite puts question-and-answer sections on the page; it&apos;s only ever built from Q&amp;A that&apos;s really there.</p>}
        <Code title="JSON-LD (paste into the page)">{schemas.map(jsonLdScript).join("\n")}</Code>
      </>
    );
  }
  const html = demoPageHtml(["trust"], today);
  const snippet = [html.match(/<div class="byline">.*<\/div>/)?.[0], html.match(/<section><h2>Sources[\s\S]*?<\/section>/)?.[0]].filter(Boolean).join("\n\n");
  return (
    <>
      <p className="text-sm text-muted">A byline under the H1 with an “Updated” date, and a short sources list linking to the standards behind the specs.</p>
      <Code title="HTML added">{snippet}</Code>
    </>
  );
}

function RewriteOutput() {
  const facts = useMemo(() => checkFacts(BEFORE_COPY, AFTER_COPY, { mode: "preserve" }), []);
  const rows = useMemo(() => diffDrafts(BEFORE_COPY, AFTER_COPY), []);
  return (
    <>
      <Notice>
        <b className="text-foreground">Prepared example.</b> In GEO Optimization, Claude writes this rewrite from your own copy. That needs
        a UW account (it spends API credits), so the demo shows one we wrote in advance. It still goes through the real fact
        check:
      </Notice>
      <p className="flex items-center gap-2 text-sm"><SevIcon s={facts.ok ? "pass" : "fail"} /> Fact check: {describeFactCheck(facts)}</p>
      <div className="space-y-2" aria-label="Before and after, block by block">
        <div className="hidden grid-cols-2 gap-2 text-[11px] uppercase tracking-wide text-subtle md:grid"><span>Before</span><span>After</span></div>
        {rows.map((r, i) => (
          <div key={i} className="grid gap-2 md:grid-cols-2">
            {"before" in r ? <DiffCell text={r.before} tone={r.kind === "same" ? "same" : "old"} /> : <span className="hidden md:block" />}
            {/* Unchanged blocks show once when the columns stack on phones. */}
            {"after" in r
              ? <div className={r.kind === "same" ? "hidden md:block" : ""}><DiffCell text={r.after} tone={r.kind === "same" ? "same" : "new"} /></div>
              : <span className="hidden md:block" />}
          </div>
        ))}
      </div>
    </>
  );
}

function DiffCell({ text, tone }: { text: string; tone: "same" | "old" | "new" }) {
  const cls = tone === "old" ? "border-fail/30 bg-fail/5" : tone === "new" ? "border-pass/30 bg-pass/5" : "border-border bg-surface-2/40";
  const tag = tone === "old" ? "Removed" : tone === "new" ? "Added" : null;
  return (
    <div className={`min-w-0 rounded-lg border p-2 text-xs ${cls}`}>
      {tag && <span className={`mb-1 block text-[11px] font-medium uppercase tracking-wide ${tone === "old" ? "text-fail" : "text-pass"}`}>{tag}</span>}
      <p className="whitespace-pre-wrap break-words text-muted">{text}</p>
    </div>
  );
}

// ---------- Step 3: Re-score ----------

function RescoreStep({ before, now, applied, onBack }: { before: DemoScore; now: DemoScore; applied: Set<FixId>; onBack: () => void }) {
  const changes = useMemo(() => {
    const prev = new Map([...before.checks, ...before.geoChecks].map((c) => [c.id, c]));
    return [...now.checks, ...now.geoChecks]
      .map((c) => ({ c, was: prev.get(c.id) }))
      .filter(({ c, was }) => was?.severity !== c.severity)
      .sort((a, b) => b.c.weight - a.c.weight);
  }, [before, now]);
  const remaining = [...now.checks, ...now.geoChecks];

  return (
    <div className="space-y-5">
      <section className="card space-y-4">
        <StepIntro n={3} title="Re-score and see what changed">
          The fixed page goes back through the same engine, just like saving a new audit to a project and comparing it with the last one.
        </StepIntro>
        {applied.size === 0 ? (
          <Notice>
            No fixes applied yet, so the scores haven&apos;t moved. <button type="button" className="text-accent underline underline-offset-2 hover:text-accent-hover" onClick={onBack}>Go back and apply some fixes</button>.
          </Notice>
        ) : (
          <p className="text-sm text-muted">{applied.size} of {ALL_FIXES.length} fixes applied.</p>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          <Compare label="SEO score" before={before.seo.score} now={now.seo.score} />
          <Compare label="GEO score (AI answers)" before={before.geo.score} now={now.geo.score} />
        </div>
      </section>

      {changes.length > 0 && (
        <section className="card">
          <h2 className="mb-3 font-medium">What changed ({changes.length} checks)</h2>
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface-2/40">
            {changes.map(({ c, was }) => (
              <li key={c.id} className="flex gap-3 p-3 text-sm">
                <span className="mt-0.5 flex shrink-0 items-center gap-1"><SevIcon s={was?.severity} /><span aria-hidden="true" className="text-subtle">→</span><SevIcon s={c.severity} /></span>
                <div className="min-w-0">
                  <div className="font-medium">{c.label} <span className="text-xs font-normal text-subtle">weight {c.weight}</span></div>
                  <p className="text-muted">{c.message}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2 className="mb-3 font-medium">What&apos;s left</h2>
        <CheckList checks={remaining} />
        <p className="mt-3 text-xs text-subtle">
          A high score means nothing on the page is holding it back. It doesn&apos;t guarantee an AI assistant will cite you;
          the next step shows how we measure that. <Link href="/guide/how-we-measure" className="text-accent underline underline-offset-2 hover:text-accent-hover">How each check is scored</Link>.
        </p>
      </section>
    </div>
  );
}

function Compare({ label, before, now }: { label: string; before: number; now: number }) {
  const d = now - before;
  return (
    <div className="rounded-xl border border-border bg-surface-2/40 p-4">
      <div className="text-sm text-muted">{label}</div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-2xl font-semibold tabular-nums text-subtle">{before}</span>
        <span aria-hidden="true" className="text-subtle">→</span>
        <span className="text-4xl font-semibold tabular-nums" style={{ color: scoreColor(now) }}>{now}</span>
        <span className={`text-sm font-medium ${d > 0 ? "text-pass" : "text-muted"}`}>{d > 0 ? `+${d}` : d === 0 ? "no change" : d}</span>
      </div>
      <Bar before={before} now={now} />
    </div>
  );
}

function Bar({ before, now }: { before: number; now: number }) {
  return (
    <div className="relative mt-3 h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
      <div className="absolute inset-y-0 left-0 rounded-full transition-all duration-500" style={{ width: `${now}%`, background: scoreColor(now) }} />
      <div className="absolute inset-y-0 w-0.5 bg-foreground/70" style={{ left: `${before}%` }} title="Before" />
    </div>
  );
}

function ScoreDelta({ before, now }: { before: DemoScore; now: DemoScore }) {
  const item = (label: string, b: number, n: number) => (
    <span className="inline-flex items-baseline gap-1.5">
      <span className="text-muted">{label}</span>
      <span className="tabular-nums text-subtle">{b}</span>
      <span aria-hidden="true" className="text-subtle">→</span>
      <span className="text-lg font-semibold tabular-nums" style={{ color: scoreColor(n) }}>{n}</span>
    </span>
  );
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm" aria-live="polite">
      {item("SEO", before.seo.score, now.seo.score)}
      {item("GEO", before.geo.score, now.geo.score)}
    </div>
  );
}

// ---------- Step 4: AI Visibility ----------

function VisibilityStep({ model, maxSearches }: { model: string; maxSearches: number }) {
  const results = useMemo(() => DEMO_ANSWERS.map((a) => ({ ...a, hits: analyzeAnswer(a.answer, DEMO_BRANDS) })), []);
  const summary = useMemo(() => summarizeRun(results, DEMO_BRANDS), [results]);
  const cost = estimateRunCost(DEMO_ANSWERS.length, model, maxSearches);
  const seenNotCited = results.filter((r) => r.hits.some((h) => h.own && h.inSources && !h.cited)).length;
  const score = summary.score ?? 0;
  const own = summary.own!;

  return (
    <div className="space-y-5">
      <section className="card space-y-4">
        <StepIntro n={4} title="Check what AI assistants say">
          A better page is only half the story. <Link href="/ai-visibility" className="text-accent underline underline-offset-2 hover:text-accent-hover">AI Visibility</Link> asks
          an AI assistant with live web search the questions your customers ask, then records whether it names your brand and cites your site.
        </StepIntro>
        <Notice>
          <b className="text-foreground">Example answers, not a real AI run.</b> We wrote these {DEMO_ANSWERS.length} answers to show how a
          report reads; the scoring below is the real engine. A live run needs a UW account and would cost about{" "}
          {formatUsd(cost.lowMicros)}–{formatUsd(cost.highMicros)} for these {DEMO_ANSWERS.length} questions.
        </Notice>
        <div className="grid gap-4 md:grid-cols-[auto_1fr] md:items-center">
          <div className="flex items-baseline gap-2">
            <span className="text-5xl font-semibold tabular-nums" style={{ color: scoreColor(score) }}>{score}</span>
            <span className="text-sm text-muted">/ 100 visibility</span>
          </div>
          <div className="min-w-0 space-y-3">
            <p className="text-sm text-muted">{runHeadline(summary)}</p>
            <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
              <Stat label="Named in answers" value={`${own.promptsMentioned}/${summary.answered}`} />
              <Stat label="Site cited" value={`${own.promptsCited}/${summary.answered}`} />
              <Stat label="In search results, not cited" value={`${seenNotCited}/${summary.answered}`} />
            </div>
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="mb-3 font-medium">Question by question</h2>
        <ul className="space-y-3">
          {results.map((r) => {
            const you = r.hits.find((h) => h.own)!;
            const named = r.hits.filter((h) => h.mentioned).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
            const cited = r.hits.filter((h) => h.cited);
            return (
              <li key={r.prompt} className="rounded-xl border border-border bg-surface-2/40 p-3 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <span className="font-medium">“{r.prompt}”</span>
                  <span className="flex flex-wrap gap-1.5 text-xs">
                    <Tag ok={you.mentioned}>{you.mentioned ? `Named #${you.rank}` : "Not named"}</Tag>
                    <Tag ok={you.cited}>{you.cited ? "Cited" : you.inSources ? "Found, not cited" : "Not cited"}</Tag>
                  </span>
                </div>
                <p className="mt-1 text-muted">{r.answer.answer}</p>
                <p className="mt-1 text-xs text-subtle">
                  Named: {named.map((h) => h.brand).join(", ") || "no tracked brand"} · Cited: {cited.map((h) => h.brand).join(", ") || "none"}
                </p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card space-y-2 text-sm text-muted [&_b]:text-foreground">
        <h2 className="font-medium text-foreground">How to read it, and what to do next</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>In this example, Example PC&apos;s pages turned up in the AI&apos;s search results for {seenNotCited} questions but were never cited. A page AI crawlers can read, with short answers to real questions, is what the fixes in step 2 work on.</li>
          <li>Publish the fixes, then re-run the same questions weekly. Keep the questions fixed so runs stay comparable; AI citations usually take weeks to move.</li>
          <li>The questions where competitors are named and you aren&apos;t are your biggest openings. Each one is a page to write or improve.</li>
        </ul>
        <div className="flex flex-wrap gap-2 pt-2">
          <Link href="/ai-visibility" className="btn-ghost">Open AI Visibility</Link>
          <Link href="/guide/how-we-measure" className="btn-ghost">How we measure</Link>
        </div>
      </section>
    </div>
  );
}

// ---------- Small pieces ----------

function StepIntro({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="label">Step {n} of {STEPS.length}</div>
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 max-w-3xl text-sm text-muted [&_b]:text-foreground">{children}</p>
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-premium/30 bg-premium-soft p-3 text-sm text-muted">{children}</div>;
}

function Code({ title, children }: { title: string; children: string }) {
  return (
    <div className="min-w-0">
      <div className="label">{title}</div>
      <pre className="max-h-80 overflow-auto rounded-xl border border-border bg-surface-2/60 p-3 font-mono text-xs leading-relaxed text-muted">{children}</pre>
    </div>
  );
}

function SevIcon({ s }: { s?: Severity }) {
  if (!s) return <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-surface-2 text-[11px] text-subtle" aria-label="Not checked">–</span>;
  return <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${SEV[s].cls}`} aria-label={SEV[s].word} title={SEV[s].word}>{SEV[s].glyph}</span>;
}

function Tag({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return <span className={`rounded-full px-2 py-0.5 ${ok ? "bg-pass/15 text-pass" : "bg-surface-2 text-muted"}`}>{children}</span>;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface-2/40 px-3 py-2">
      <div className="text-lg font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-subtle">{label}</div>
    </div>
  );
}

