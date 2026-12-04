import type { Metadata } from "next";
import Link from "next/link";
import { MEASURE_GROUPS, MEASURED_CHECKS, type Scoring } from "@/lib/seo/methodology";
import { SCORE_WEIGHTS } from "@/lib/seo/visibility";

export const metadata: Metadata = { title: "How we measure" };

const SCORING: Record<Scoring, { label: string; cls: string }> = {
  scored: { label: "Scored", cls: "bg-surface-2 text-foreground" },
  bonus: { label: "Bonus", cls: "bg-surface-2 text-muted" },
  info: { label: "Note only", cls: "bg-info/15 text-info" },
};

const pct = (x: number) => `${Math.round(x * 100)}%`;

export default function HowWeMeasurePage() {
  const seo = MEASURE_GROUPS.filter((g) => g.score === "SEO");
  const geo = MEASURE_GROUPS.filter((g) => g.score === "GEO");
  return (
    <div className="grid gap-10 xl:grid-cols-[1fr_200px]">
      <article className="min-w-0 space-y-12">
        <header>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/guide" className="text-sm text-muted hover:text-foreground">Guide</Link>
            <span className="text-subtle" aria-hidden="true">/</span>
            <span className="chip">How we measure</span>
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">How we measure</h1>
          <p className="mt-2 max-w-3xl text-muted">
            Every score in SEO &amp; GEO Studio comes from {MEASURED_CHECKS.length} rule-based checks. They&apos;re deterministic: the
            same page always gets the same score, and no AI model is involved. Here is each check, what passes, and why fixing it
            should help. Want to see them in action? Take the <Link href="/guide/demo" className="text-accent underline underline-offset-2 hover:text-accent-hover">guided demo</Link>.
          </p>
        </header>

        <section id="scoring" className="scroll-mt-8 space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">How a score is calculated</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="card space-y-2 text-sm text-muted [&_b]:text-foreground">
              <h3 className="font-medium text-foreground">Weighted checks</h3>
              <p>Each check has a <b>weight from 1 to 10</b> for how much it matters. A pass earns the full weight, a warning half, a failure nothing. The score is the points earned out of the points possible, from 0 to 100.</p>
              <p><b>Bonus</b> checks only count when they pass, so a missing nice-to-have never lowers your score. <b>Note only</b> checks give context and are never scored.</p>
              <p>Grades: A is 90+, B 80–89, C 70–79, D 60–69, F below 60.</p>
            </div>
            <div className="card space-y-2 text-sm text-muted [&_b]:text-foreground">
              <h3 className="font-medium text-foreground">Two scores: SEO and GEO</h3>
              <p><b>SEO</b> is classic on-page search optimization: titles, headings, content, links, technical setup and URLs.</p>
              <p><b>GEO</b> (generative engine optimization) is how easily AI answer engines like ChatGPT search, Perplexity, Google AI Overviews and Claude can find, quote and cite the page. It&apos;s scored separately, so a page can rank well and still be invisible to AI.</p>
            </div>
          </div>
        </section>

        <ScoreSection id="seo" title="SEO checks" groups={seo} />
        <ScoreSection id="geo" title="GEO checks" groups={geo} />

        <section id="beyond" className="scroll-mt-8 space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">Beyond the page score</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="card space-y-2 text-sm text-muted [&_b]:text-foreground">
              <h3 className="font-medium text-foreground">AI Visibility score</h3>
              <p>
                For each question, we record whether the AI&apos;s answer <b>names</b> your brand and whether it <b>cites</b> one of
                your domains. The score is {pct(SCORE_WEIGHTS.mention)} mention rate + {pct(SCORE_WEIGHTS.citation)} citation rate,
                from 0 to 100. Share of voice is your share of all tracked-brand mentions.
              </p>
              <p>The system prompt never names your brand, so runs stay fair and comparable from week to week.</p>
            </div>
            <div className="card space-y-2 text-sm text-muted [&_b]:text-foreground">
              <h3 className="font-medium text-foreground">AI suggestions are checked, not trusted</h3>
              <p>
                Every AI rewrite is re-scored by the same checks above, and must pass a <b>fact check</b> before it&apos;s shown
                as acceptable: no numbers, prices or claims (like “free shipping” or “warranty”) that aren&apos;t in your original,
                and for descriptions, no numbers dropped.
              </p>
            </div>
          </div>
          <div className="rounded-xl border border-border bg-surface-2/50 p-4 text-sm">
            <p className="font-medium">What a score can&apos;t tell you</p>
            <p className="mt-1 text-muted">
              These checks measure the part you control on the page. Rankings and AI citations also depend on backlinks,
              competition, brand reputation and how well the page matches what people want. A high score means nothing on the
              page is holding it back, not that it will rank or be cited.
            </p>
          </div>
        </section>
      </article>

      <nav className="hidden xl:block" aria-label="On this page">
        <div className="sticky top-10 space-y-1 text-sm">
          <div className="label">On this page</div>
          <a href="#scoring" className="block rounded-lg px-2 py-1 text-muted hover:bg-surface-2 hover:text-foreground">How a score is calculated</a>
          {MEASURE_GROUPS.map((g) => (
            <a key={g.id} href={`#${g.id}`} className="block rounded-lg px-2 py-1 text-muted hover:bg-surface-2 hover:text-foreground">
              <span className="text-subtle">{g.score} · </span>{g.title}
            </a>
          ))}
          <a href="#beyond" className="block rounded-lg px-2 py-1 text-muted hover:bg-surface-2 hover:text-foreground">Beyond the page score</a>
        </div>
      </nav>
    </div>
  );
}

function ScoreSection({ id, title, groups }: { id: string; title: string; groups: typeof MEASURE_GROUPS }) {
  return (
    <section id={id} className="scroll-mt-8 space-y-6">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {groups.map((g) => (
        <div key={g.id} id={g.id} className="scroll-mt-8">
          <h3 className="font-medium">{g.title}</h3>
          <p className="mb-3 mt-1 max-w-3xl text-sm text-muted">{g.intro}</p>
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
            {g.checks.map((c) => (
              <li key={c.id} id={`check-${c.id}`} className="grid gap-2 p-4 text-sm md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:gap-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{c.label}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] ${SCORING[c.scoring].cls}`}>{SCORING[c.scoring].label}</span>
                    {c.scoring !== "info" && <span className="text-[11px] tabular-nums text-subtle">weight {c.weight}</span>}
                  </div>
                  <p className="mt-1 text-muted">{c.measure}</p>
                </div>
                <p className="min-w-0 text-muted"><span className="font-medium text-foreground">Why it helps: </span>{c.why}</p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
