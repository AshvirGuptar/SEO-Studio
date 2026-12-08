"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "./session";
import { nextPageName, parseTourState, placeTip, TOUR_PAUSED_KEY, TOUR_STEPS, TOUR_STORAGE_KEY } from "@/lib/tour";

const EVENT = "seo-studio:tour";

function readStep(): number | null {
  try { return parseTourState(sessionStorage.getItem(TOUR_STORAGE_KEY)); } catch { return null; }
}
function readPaused(): boolean {
  try { return sessionStorage.getItem(TOUR_PAUSED_KEY) === "1"; } catch { return false; }
}
/** Moving to a step (or ending) always un-pauses. */
function writeStep(step: number | null) {
  try {
    sessionStorage.removeItem(TOUR_PAUSED_KEY);
    if (step === null) sessionStorage.removeItem(TOUR_STORAGE_KEY);
    else sessionStorage.setItem(TOUR_STORAGE_KEY, String(step));
  } catch { /* private mode: the tour still runs for this page view */ }
  window.dispatchEvent(new Event(EVENT));
}
/** Esc hides the card but keeps the tour: the Resume bar brings it back. */
function setPausedFlag(paused: boolean) {
  try {
    if (paused) sessionStorage.setItem(TOUR_PAUSED_KEY, "1");
    else sessionStorage.removeItem(TOUR_PAUSED_KEY);
  } catch { /* ignore */ }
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
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const sync = () => { setStep(readStep()); setPaused(readPaused()); };
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(EVENT, sync); window.removeEventListener("storage", sync); };
  }, []);

  // Read-only clients can't use most steps (Quick report, AI tools), so the tour never shows for them.
  if (!user || user.role === "client" || step === null) return null;
  const s = TOUR_STEPS[step];
  const go = (n: number | null) => {
    writeStep(n);
    if (n !== null && TOUR_STEPS[n].path !== path) router.push(TOUR_STEPS[n].path);
  };

  if (paused || path !== s.path) {
    const resume = () => { setPausedFlag(false); if (path !== s.path) router.push(s.path); };
    return (
      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-1.5 rounded-2xl border border-border bg-surface/85 p-2 shadow-2xl backdrop-blur-sm">
        <button className="btn whitespace-nowrap" onClick={resume} aria-label={`Resume tour, step ${step + 1} of ${TOUR_STEPS.length}`}>
          Resume tour · {step + 1}/{TOUR_STEPS.length}
        </button>
        <IconButton label="Restart tour" onClick={() => go(0)}><RestartIcon /></IconButton>
        <IconButton label="End tour" onClick={() => go(null)}><CloseIcon /></IconButton>
      </div>
    );
  }
  return <Spotlight key={step} step={step} onGo={go} onPause={() => setPausedFlag(true)} />;
}

function Spotlight({ step, onGo, onPause }: { step: number; onGo: (n: number | null) => void; onPause: () => void }) {
  const leaving = nextPageName(step);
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
      // A step can mark several elements (e.g. the Run now bar and, once they exist, the results):
      // light up the area covering all the visible ones.
      const els = [...document.querySelectorAll<HTMLElement>(`[data-tour="${s.target}"]`)].filter((e) => e.offsetParent !== null);
      const el = els[0] ?? null;
      const rects = els.map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0);
      const r = rects.length ? new DOMRect(
        Math.min(...rects.map((b) => b.left)), Math.min(...rects.map((b) => b.top)),
        Math.max(...rects.map((b) => b.right)) - Math.min(...rects.map((b) => b.left)),
        Math.max(...rects.map((b) => b.bottom)) - Math.min(...rects.map((b) => b.top)),
      ) : null;
      // Only re-render when something moved (this runs on every poll tick and scroll frame).
      setRect((prev) => (prev && r && prev.x === r.x && prev.y === r.y && prev.width === r.width && prev.height === r.height) || (!prev && !r) ? prev : r);
      setVp((prev) => (prev.width === window.innerWidth && prev.height === window.innerHeight ? prev : { width: window.innerWidth, height: window.innerHeight }));
      if (el && r && !scrolled.current) {
        scrolled.current = true;
        // Phones: the tip is a bottom sheet, so bring the target up under the top bar where it stays visible.
        // Tall targets (a whole form) also start at the top, so their first box is in view.
        if (window.innerWidth < 640 || r.height > window.innerHeight * 0.6) {
          window.scrollTo({ top: Math.max(0, r.top + window.scrollY - (window.innerWidth < 640 ? 76 : 24)), behavior: "smooth" });
        } else el.scrollIntoView({ block: "center", behavior: "smooth" });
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

  // Presenter shortcuts: ← back, → next, Esc hide (Resume brings it back). Ignored while typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))) return;
      // Arrow keys belong to widgets like tab lists; Esc belongs to the phone menu while it's open.
      if (e.key.startsWith("Arrow") && t?.closest?.('[role="tablist"],[role="listbox"],[role="menu"],[role="radiogroup"],[role="slider"]')) return;
      if (e.key === "Escape" && document.getElementById("mobile-menu")) return;
      if (e.key === "ArrowRight" && !last) { e.preventDefault(); onGo(step + 1); }
      else if (e.key === "ArrowLeft" && step > 0) { e.preventDefault(); onGo(step - 1); }
      else if (e.key === "Escape") onPause();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [step, last, onGo, onPause]);

  const narrow = vp.width < 640;
  const tipStyle: React.CSSProperties = narrow
    ? { left: 12, right: 12, bottom: 12 }
    : !rect || s.placement === "corner"
      ? { right: 16, bottom: 16, width: 360 }
      : (() => { const p = placeTip(rect, vp, { width: 360, height: 280 }); return { top: p.top, left: p.left, width: 360 }; })();

  return (
    <>
      {rect && (
        <div aria-hidden="true" className="pointer-events-none fixed z-40 rounded-2xl border-2 border-accent transition-all duration-200"
          style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12, boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.55)" }} />
      )}
      <div role="dialog" aria-labelledby="tour-title" aria-describedby="tour-body"
        className={`fixed z-50 rounded-2xl border border-accent/40 bg-surface/80 p-4 shadow-2xl backdrop-blur-[2px] transition-colors duration-150 hover:bg-surface has-[:focus-visible]:bg-surface`}
        style={tipStyle}>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-accent">Step {step + 1} of {TOUR_STEPS.length}</div>
            <h2 id="tour-title" ref={heading} tabIndex={-1} className="mt-1 font-medium outline-none">{s.title}</h2>
          </div>
          {/* Shrink to the Resume bar (same as Esc): the page is fully visible and the tour waits. */}
          <button onClick={onPause} aria-label="Shrink tour to the Resume bar" title="Shrink (Esc)"
            className="-mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-lg text-subtle transition hover:bg-surface-2 hover:text-foreground">
            <MinusIcon />
          </button>
        </div>
        <p id="tour-body" className="mt-1 text-sm text-muted">{rect || !s.waiting ? s.body : s.waiting}</p>
        {leaving && <p className="mt-2 text-xs text-subtle">Next opens <span className="text-foreground">{leaving}</span>. Finish here first.</p>}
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
          <button className="btn min-h-9 gap-1 whitespace-nowrap px-3 text-sm" onClick={() => onGo(last ? null : step + 1)} aria-keyshortcuts={last ? undefined : "ArrowRight"}>
            {last ? "Finish" : <>{leaving ? "Next page" : "Next"} <ChevronIcon dir="right" /></>}
          </button>
          <span className="ml-auto hidden whitespace-nowrap text-[11px] text-subtle sm:inline" aria-hidden="true" title="← back · → next · Esc shrink">← → Esc</span>
          <IconButton label="End tour" onClick={() => onGo(null)}><CloseIcon /></IconButton>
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
function MinusIcon() { return <svg {...svg}><path d="M5 12h14" /></svg>; }
function CloseIcon() { return <svg {...svg}><path d="M6 6l12 12M18 6 6 18" /></svg>; }
const CHEVRONS = { left: "m15 18-6-6 6-6", right: "m9 18 6-6-6-6", up: "m18 15-6-6-6 6", down: "m6 9 6 6 6-6" } as const;
function ChevronIcon({ dir }: { dir: keyof typeof CHEVRONS }) { return <svg {...svg} width={14} height={14}><path d={CHEVRONS[dir]} /></svg>; }
