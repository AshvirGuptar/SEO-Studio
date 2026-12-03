"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "./session";
import { parseTourState, placeTip, TOUR_STEPS, TOUR_STORAGE_KEY } from "@/lib/tour";

const EVENT = "seo-studio:tour";

function readStep(): number | null {
  try { return parseTourState(sessionStorage.getItem(TOUR_STORAGE_KEY)); } catch { return null; }
}
function writeStep(step: number | null) {
  try {
    if (step === null) sessionStorage.removeItem(TOUR_STORAGE_KEY);
    else sessionStorage.setItem(TOUR_STORAGE_KEY, String(step));
  } catch { /* private mode: the tour still runs for this page view */ }
  window.dispatchEvent(new Event(EVENT));
}

/** Starts the tour at step 1 and opens its first page. */
export function useStartTour() {
  const router = useRouter();
  return useCallback(() => {
    writeStep(0);
    router.push(TOUR_STEPS[0].path);
  }, [router]);
}

/**
 * The interactive tour overlay (mounted once in the app layout, signed-in users only). Dims the page
 * around the current step's element, shows what to do there, and moves between pages. The page stays
 * usable underneath, so people actually paste their link and click.
 */
export function Tour() {
  const { user } = useSession();
  const path = usePathname();
  const router = useRouter();
  const [step, setStep] = useState<number | null>(null);

  useEffect(() => {
    const sync = () => setStep(readStep());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(EVENT, sync); window.removeEventListener("storage", sync); };
  }, []);

  if (!user || step === null) return null;
  const s = TOUR_STEPS[step];
  const go = (n: number | null) => {
    writeStep(n);
    if (n !== null && TOUR_STEPS[n].path !== path) router.push(TOUR_STEPS[n].path);
  };

  if (path !== s.path) {
    return (
      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-2xl border border-border bg-surface p-2 shadow-2xl">
        <button className="btn whitespace-nowrap" onClick={() => router.push(s.path)} aria-label={`Resume tour, step ${step + 1} of ${TOUR_STEPS.length}`}>
          Resume tour · {step + 1}/{TOUR_STEPS.length}
        </button>
        <button className="btn-ghost whitespace-nowrap" onClick={() => go(null)}>End tour</button>
      </div>
    );
  }
  return <Spotlight key={step} step={step} onGo={go} />;
}

function Spotlight({ step, onGo }: { step: number; onGo: (n: number | null) => void }) {
  const s = TOUR_STEPS[step];
  const last = step === TOUR_STEPS.length - 1;
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [vp, setVp] = useState({ width: 1024, height: 768 });
  const scrolled = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);

  // Track the target: it may appear later (after a report runs) and moves when the page scrolls.
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      const el = document.querySelector<HTMLElement>(`[data-tour="${s.target}"]`);
      const r = el && el.offsetParent !== null ? el.getBoundingClientRect() : null;
      setRect(r && r.width > 0 ? r : null);
      setVp({ width: window.innerWidth, height: window.innerHeight });
      if (el && r && !scrolled.current) {
        scrolled.current = true;
        // Phones: the tip is a bottom sheet, so bring the target up under the top bar where it stays visible.
        if (window.innerWidth < 640) window.scrollTo({ top: Math.max(0, r.top + window.scrollY - 76), behavior: "smooth" });
        else el.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    };
    const onMove = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    measure();
    const poll = setInterval(measure, 500);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => { clearInterval(poll); cancelAnimationFrame(frame); window.removeEventListener("scroll", onMove, true); window.removeEventListener("resize", onMove); };
  }, [s.target]);

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  const narrow = vp.width < 640;
  const tipStyle: React.CSSProperties = narrow || !rect
    ? { left: 12, right: 12, bottom: 12 }
    : (() => { const p = placeTip(rect, vp); return { top: p.top, left: p.left, width: 360 }; })();

  return (
    <>
      {rect && (
        <div aria-hidden="true" className="pointer-events-none fixed z-40 rounded-2xl border-2 border-accent transition-all duration-200"
          style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12, boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.55)" }} />
      )}
      <div role="dialog" aria-labelledby="tour-title" aria-describedby="tour-body"
        className={`fixed z-50 rounded-2xl border border-accent/40 bg-surface p-4 shadow-2xl ${narrow || !rect ? "sm:left-auto sm:right-4 sm:w-[380px]" : ""}`}
        style={tipStyle}>
        <div className="text-xs font-medium text-accent">Step {step + 1} of {TOUR_STEPS.length}</div>
        <h2 id="tour-title" ref={heading} tabIndex={-1} className="mt-1 font-medium outline-none">{s.title}</h2>
        <p id="tour-body" className="mt-1 text-sm text-muted">{rect || !s.waiting ? s.body : s.waiting}</p>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
          <div className="h-full rounded-full bg-accent" style={{ width: `${((step + 1) / TOUR_STEPS.length) * 100}%` }} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button className="btn" onClick={() => onGo(last ? null : step + 1)}>{last ? "Finish" : "Next"}</button>
          {step > 0 && <button className="btn-ghost" onClick={() => onGo(step - 1)}>Back</button>}
          <button className="ml-auto min-h-8 rounded-lg px-2 text-xs text-subtle hover:text-foreground" onClick={() => onGo(null)}>End tour</button>
        </div>
      </div>
    </>
  );
}
