"use client";

import Link from "next/link";
import { useSession } from "@/components/session";
import { useStartTour } from "@/components/Tour";
import { TOUR_STEPS } from "@/lib/tour";

/** "Start the tour" at the top of the guided demo. The hands-on tour needs an account. */
export function TourStart() {
  const { user } = useSession();
  const start = useStartTour();
  return (
    <section className="card flex flex-col gap-4 border-accent/40 sm:flex-row sm:items-center sm:justify-between" aria-labelledby="tour-start-title">
      <div className="min-w-0">
        <h2 id="tour-start-title" className="text-lg font-medium">Try it on your own site</h2>
        <p className="mt-1 text-sm text-muted">
          A hands-on tour of the real tools in {TOUR_STEPS.length} short steps (about 3 minutes). It points at each box and button and tells you
          what to do: where to paste your link, how to save a report to a project, and how to use the AI tools.
          {!user && " The tour uses your own projects, so it needs an account."}
        </p>
      </div>
      {user?.role === "client" ? (
        <p className="shrink-0 text-sm text-muted">The tour uses editing tools, so it isn&apos;t available on read-only accounts.</p>
      ) : user ? (
        <button className="btn shrink-0" onClick={start}>Start the tour</button>
      ) : (
        <Link href="/sign-in?next=/guide/demo" className="btn shrink-0">Sign in to start</Link>
      )}
    </section>
  );
}
