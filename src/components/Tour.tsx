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
      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-1.5 rounded-2xl border border-border bg-surface/85 p-2 shadow-2xl backdrop-blur-sm">
        <button className="btn whitespace-nowrap" onClick={() => router.push(s.path)} aria-label={`Resume tour, step ${step + 1} of ${TOUR_STEPS.length}`}>
          Resume tour · {step + 1}/{TOUR_STEPS.length}
        </button>
        <IconButton label="Restart tour" onClick={() => go(0)}><RestartIcon /></IconButton>
        <IconButton label="End tour" onClick={() => go(null)}><CloseIcon /></IconButton>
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

  // Presenter shortcuts: ← back, → next, Esc end. Ignored while typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.altKey || e.ctrlKey || e.metaKey || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))) return;
      if (e.key === "ArrowRight" && !last) { e.preventDefault(); onGo(step + 1); }
      else if (e.key === "ArrowLeft" && step > 0) { e.preventDefault(); onGo(step - 1); }
      else if (e.key === "Escape") onGo(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [step, last, onGo]);

  const narrow = vp.width < 640;
  const tipStyle: React.CSSProperties = narrow || !rect
    ? { left: 12, right: 12, bottom: 12 }
    : (() => { const p = placeTip(rect, vp, { width: 360, height: 280 }); return { top: p.top, left: p.left, width: 360 }; })();

  return (
    <>
      {rect && (
        <div aria-hidden="true" className="pointer-events-none fixed z-40 rounded-2xl border-2 border-accent transition-all duration-200"
          style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12, boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.55)" }} />
      )}
      <div role="dialog" aria-labelledby="tour-title" aria-describedby="tour-body"
        className={`fixed z-50 rounded-2xl border border-accent/40 bg-surface/80 p-4 shadow-2xl backdrop-blur-[2px] transition-colors duration-150 hover:bg-surface has-[:focus-visible]:bg-surface ${narrow || !rect ? "sm:left-auto sm:right-4 sm:w-[380px]" : ""}`}
        style={tipStyle}>
        <div className="text-xs font-medium text-accent">Step {step + 1} of {TOUR_STEPS.length}</div>
        <h2 id="tour-title" ref={heading} tabIndex={-1} className="mt-1 font-medium outline-none">{s.title}</h2>
        <p id="tour-body" className="mt-1 text-sm text-muted">{rect || !s.waiting ? s.body : s.waiting}</p>
        {/* Step dots: jump to any step. */}
        <div className="mt-3 flex items-center gap-1" role="group" aria-label="Tour steps">
          {TOUR_STEPS.map((t, i) => (
            <button key={i} onClick={() => onGo(i)} aria-label={`Go to step ${i + 1}: ${t.title}`} aria-current={i === step ? "step" : undefined}
              title={`${i + 1}. ${t.title}`} className="group grid h-6 flex-1 place-items-center">
              <span className={`h-1.5 w-full rounded-full transition-colors ${i === step ? "bg-accent" : i < step ? "bg-accent/45 group-hover:bg-accent/70" : "bg-surface-2 group-hover:bg-border"}`} />
            </button>
          ))}
        </div>
        {/* Fixed control row: every button keeps its place on every step (disabled when it doesn't apply). */}
        <div className="mt-3 flex items-center gap-1.5">
          <IconButton label="Restart tour" onClick={() => onGo(0)} disabled={step === 0}><RestartIcon /></IconButton>
          <button className={CONTROL} onClick={() => onGo(step - 1)} disabled={step === 0} aria-keyshortcuts="ArrowLeft">
            <ChevronIcon dir="left" /> Back
          </button>
          <button className="btn min-h-9 gap-1 px-3 text-sm" onClick={() => onGo(last ? null : step + 1)} aria-keyshortcuts={last ? undefined : "ArrowRight"}>
            {last ? "Finish" : <>Next <ChevronIcon dir="right" /></>}
          </button>
          <span className="ml-auto hidden text-[11px] text-subtle sm:inline" aria-hidden="true">← → Esc</span>
          <IconButton label="End tour" onClick={() => onGo(null)} keys="Escape"><CloseIcon /></IconButton>
        </div>
      </div>
    </>
  );
}

const CONTROL = "inline-flex min-h-9 items-center gap-1 rounded-xl border border-border/70 bg-surface-2/50 px-3 text-sm text-muted transition hover:bg-surface-2 hover:text-foreground disabled:pointer-events-none disabled:opacity-40";

function IconButton({ label, onClick, disabled, keys, children }: { label: string; onClick: () => void; disabled?: boolean; keys?: string; children: React.ReactNode }) {
  return (
    <button className={`${CONTROL} w-9 justify-center px-0`} onClick={onClick} disabled={disabled} aria-label={label} title={label} aria-keyshortcuts={keys}>
      {children}
    </button>
  );
}

const svg = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
function RestartIcon() { return <svg {...svg}><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg>; }
function CloseIcon() { return <svg {...svg}><path d="M6 6l12 12M18 6 6 18" /></svg>; }
function ChevronIcon({ dir }: { dir: "left" | "right" }) { return <svg {...svg} width={14} height={14}>{dir === "left" ? <path d="m15 18-6-6 6-6" /> : <path d="m9 18 6-6-6-6" />}</svg>; }
