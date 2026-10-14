import { useCallback, useEffect, useRef, useState } from "react";
import avatar from "@/assets/cerebrexia-avatar-royal-384.png";
import avatarLarge from "@/assets/cerebrexia-avatar-royal-768.png";
import closedEyes from "@/assets/cerebrexia-avatar-eyes-closed-384.png";
import closedEyesLarge from "@/assets/cerebrexia-avatar-eyes-closed-768.png";
import clouds from "@/assets/guardian-black-clouds.webp";
import { fest } from "@/data/festData";
import { createFireUnveil } from "@/components/motion/opening-fire";
import {
  OPENING_DURATION_MS,
  OPENING_HANDOFF_MS,
  OPENING_REVEAL_AT_MS,
  openingProgress,
  type OpeningPhase,
} from "@/components/motion/opening-timeline";
import "@/components/motion/opening-scene.css";

const SEEN_KEY = "cerebrexia:entrance-seen";

/** Presentation only. Never owns account, registration or payment state. */
export function Preloader({ onPhaseChange }: { onPhaseChange?: (phase: OpeningPhase) => void }) {
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fireRef = useRef<HTMLCanvasElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const progressFillRef = useRef<HTMLSpanElement>(null);
  const progressMeterRef = useRef<HTMLDivElement>(null);
  const decisionRef = useRef<boolean | null>(null);
  const dismiss = useCallback(() => {
    setVisible(false);
    onPhaseChange?.("ready");
  }, [onPhaseChange]);

  useEffect(() => {
    // StrictMode replays effect setup in local development. Remember this
    // mount's decision so our own seen-key write cannot unlock the hero early.
    if (decisionRef.current === null) {
      decisionRef.current = false;
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches && !location.hash) {
        const preview =
          import.meta.env.DEV && new URLSearchParams(location.search).get("entrance") === "preview";
        try {
          decisionRef.current = preview || !sessionStorage.getItem(SEEN_KEY);
          if (decisionRef.current) sessionStorage.setItem(SEEN_KEY, "1");
        } catch {
          // Blocked storage must never prevent entry or break the decision.
          decisionRef.current = true;
        }
      }
    }
    onPhaseChange?.(decisionRef.current ? "playing" : "ready");
    if (decisionRef.current) setVisible(true);
  }, [onPhaseChange]);

  useEffect(() => {
    if (!visible || !dialogRef.current) return;
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    let cancelled = false;
    let frame = 0;
    let lastProgress = -1;
    let revealing = false;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const skipForMotion = () => {
      if (reduced.matches) dismiss();
    };
    document.body.style.overflow = "hidden";
    dialog.style.setProperty("--entrance-duration", `${OPENING_DURATION_MS}ms`);
    dialog.style.setProperty("--entrance-handoff", `${OPENING_HANDOFF_MS}ms`);
    dialog.style.setProperty("--entrance-tempo", String(OPENING_DURATION_MS / 6_800));
    dialog.showModal();
    const fire = fireRef.current ? createFireUnveil(fireRef.current) : null;
    skipRef.current?.focus({ preventScroll: true });
    const startedAt = performance.now();
    reduced.addEventListener("change", skipForMotion);
    // Fire is selected before the clock starts. Cloud motion, the veil and
    // progress stay on one timeline, without a late scene-readiness switch.
    setPlaying(true);
    const progressAnimation = progressFillRef.current?.animate(
      [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
      { duration: OPENING_DURATION_MS, easing: "linear", fill: "forwards" },
    );
    const tick = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startedAt;
      const fraction = Math.min(1, elapsed / OPENING_DURATION_MS);
      fire?.draw(fraction);
      const value = openingProgress(elapsed);
      if (!progressAnimation && progressFillRef.current)
        progressFillRef.current.style.transform = `scaleX(${fraction})`;
      if (value !== lastProgress) {
        lastProgress = value;
        // Mutate the existing text node instead of replacing children and
        // waking every homepage dialog/overlay MutationObserver each frame.
        if (progressRef.current?.firstChild)
          progressRef.current.firstChild.nodeValue = String(value).padStart(2, "0");
        progressMeterRef.current?.setAttribute("aria-valuenow", String(value));
      }
      if (!revealing && elapsed >= OPENING_REVEAL_AT_MS) {
        revealing = true;
        setLeaving(true);
        onPhaseChange?.("revealing");
      }
      if (elapsed >= OPENING_DURATION_MS) dismiss();
      else {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    // Hidden tabs, blocked images or a suspended frame loop never trap entry.
    const failSafe = window.setTimeout(dismiss, OPENING_DURATION_MS + 200);
    const onVisibility = () => {
      if (document.hidden) dismiss();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      clearTimeout(failSafe);
      cancelAnimationFrame(frame);
      progressAnimation?.cancel();
      fire?.dispose();
      document.removeEventListener("visibilitychange", onVisibility);
      reduced.removeEventListener("change", skipForMotion);
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected && previousFocus !== document.body)
        previousFocus.focus({ preventScroll: true });
    };
  }, [visible, dismiss, onPhaseChange]);

  if (!visible) return null;
  return (
    <dialog
      ref={dialogRef}
      className="site-preloader awakening-entrance"
      data-playing={playing}
      data-leaving={leaving}
      aria-labelledby="awakening-title"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      <div
        className="awakening-entrance-room"
        aria-hidden="true"
        style={{ backgroundImage: `url(${clouds})` }}
      />
      <div className="awakening-entrance-content">
        <p className="awakening-entrance-kicker">{fest.institution} presents</p>
        <div className="awakening-entrance-portrait">
          <span className="awakening-entrance-rays" aria-hidden="true" />
          <img
            src={avatar}
            srcSet={`${avatar} 384w, ${avatarLarge} 768w`}
            sizes="(max-width: 767px) 52vw, 340px"
            width={1254}
            height={1254}
            alt="CEREBREXIA crowned-brain avatar"
            decoding="async"
            fetchPriority="high"
          />
          <img
            className="awakening-entrance-eyes"
            src={closedEyes}
            srcSet={`${closedEyes} 384w, ${closedEyesLarge} 768w`}
            sizes="(max-width: 767px) 52vw, 340px"
            width={1254}
            height={1254}
            alt=""
            aria-hidden="true"
            decoding="async"
          />
          <img
            className="awakening-entrance-jewels"
            src={avatar}
            srcSet={`${avatar} 384w, ${avatarLarge} 768w`}
            sizes="(max-width: 767px) 52vw, 340px"
            width={768}
            height={768}
            alt=""
            aria-hidden="true"
            decoding="async"
          />
        </div>
        <div className="awakening-entrance-copy">
          <h2 id="awakening-title" className="wordmark">
            {fest.name}
          </h2>
          <span>{fest.dateDisplay}</span>
        </div>
      </div>
      <span className="awakening-entrance-ignition" aria-hidden="true" />
      <canvas ref={fireRef} className="awakening-entrance-fire" aria-hidden="true" />
      <div
        className="awakening-entrance-room awakening-entrance-cloud-front"
        aria-hidden="true"
        style={{ backgroundImage: `url(${clouds})` }}
      />
      <div className="awakening-entrance-controls">
        <div className="awakening-entrance-sequence">
          <div className="awakening-entrance-sequence-label">
            <span>Your festival awaits</span>
            <span className="awakening-entrance-number" aria-hidden="true">
              <span ref={progressRef}>00</span>
              <small> / 100</small>
            </span>
          </div>
          <div
            ref={progressMeterRef}
            className="awakening-entrance-meter"
            role="progressbar"
            aria-label="Opening animation progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={0}
          >
            <span ref={progressFillRef} />
          </div>
        </div>
        <button ref={skipRef} type="button" onClick={dismiss} aria-label="Skip opening animation">
          Skip intro <span aria-hidden="true">↗</span>
        </button>
      </div>
    </dialog>
  );
}
