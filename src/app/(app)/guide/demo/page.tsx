import type { Metadata } from "next";
import Link from "next/link";
import { scoreAllDemoCombos } from "@/lib/demo/score";
import { aiModel, webSearchMaxUses } from "@/lib/ai/config";
import { DemoClient } from "./DemoClient";
import { TourStart } from "./TourStart";

export const metadata: Metadata = { title: "Guided demo" };

/**
 * Scores the sample page for every combination of fixes with the real engine. Cached, so it runs once
 * per build/revalidation, not per visitor; "today" is the date the trust fix stamps on the page.
 */
async function demoScores() {
  "use cache";
  const today = new Date().toISOString().slice(0, 10);
  return { today, scores: scoreAllDemoCombos(today) };
}

export default async function GuidedDemoPage() {
  const { today, scores } = await demoScores();
  return (
    <div className="space-y-6">
      <header>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/guide" className="text-sm text-muted hover:text-foreground">Guide</Link>
          <span className="text-subtle" aria-hidden="true">/</span>
          <span className="chip">Guided demo</span>
        </div>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">See the whole cycle on a sample store</h1>
        <p className="mt-2 max-w-3xl text-muted">
          Example PC is a fictional PC parts store. Follow one of its product pages through the cycle the tools are built for:
          audit it, fix what the GEO score flags, re-score it, then check what AI assistants say about the store. Every score
          comes from the same rule-based engine the tools use. The two AI steps show prepared example output, so nothing here
          calls an AI model or costs anything.
        </p>
      </header>
      <TourStart />
      <h2 className="pt-2 text-xl font-semibold tracking-tight">Or watch the cycle on a sample store</h2>
      <DemoClient scores={scores} today={today} model={aiModel()} maxSearches={webSearchMaxUses()} />
    </div>
  );
}
