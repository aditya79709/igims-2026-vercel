import { useCallback, useLayoutEffect, useRef, useState } from "react";
import avatar from "@/assets/cerebrexia-avatar-royal-384.png";
import avatarLarge from "@/assets/cerebrexia-avatar-royal-768.png";
import closedEyes from "@/assets/cerebrexia-avatar-eyes-closed-384.png";
import closedEyesLarge from "@/assets/cerebrexia-avatar-eyes-closed-768.png";
import clouds from "@/assets/guardian-black-clouds.webp";
import { fest } from "@/data/festData";
import { createFireUnveil } from "@/components/motion/opening-fire";
import { OPENING_SEEN_KEY } from "@/components/motion/opening-bootstrap";
import {
  OPENING_DURATION_MS,
  OPENING_HANDOFF_MS,
  OPENING_REVEAL_AT_MS,
  openingProgress,
  type OpeningPhase,
} from "@/components/motion/opening-timeline";
import "@/components/motion/opening-scene.css";

/** Presentation only. Never owns account, registration or payment state. */
export function Preloader({ onPhaseChange }: { onPhaseChange?: (phase: OpeningPhase) => void }) {
  const [visible, setVisible] = useState(true);
  const [decided, setDecided] = useState(false);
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
    document.documentElement.dataset.openingBoot = "ready";
    document.dispatchEvent(new Event("cerebrexia:opening-ready"));
    setVisible(false);
    onPhaseChange?.("ready");
  }, [onPhaseChange]);

  useLayoutEffect(() => {
    // StrictMode replays effect setup in local development. Remember this
    // mount's decision so our own seen-key write cannot unlock the hero early.
    if (decisionRef.current === null) {
      decisionRef.current = false;
      const boot = document.documentElement.dataset.openingBoot;
      if (
        boot !== "expired" &&
        boot !== "skip" &&
        boot !== "ready" &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches &&
        !location.hash
      ) {
        const preview =
          import.meta.env.DEV && new URLSearchParams(location.search).get("entrance") === "preview";
        try {
          decisionRef.current = preview || !sessionStorage.getItem(OPENING_SEEN_KEY);
          if (decisionRef.current) sessionStorage.setItem(OPENING_SEEN_KEY, "1");
        } catch {
          // Blocked storage must never prevent entry or break the decision.
          decisionRef.current = true;
        }
      }
    }
    onPhaseChange?.(decisionRef.current ? "playing" : "ready");
    if (!decisionRef.current) dismiss();
    setDecided(true);
  }, [onPhaseChange, dismiss]);

  useLayoutEffect(() => {
    if (!visible || !decided || !dialogRef.current) return;
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    let cancelled = false;
    let frame = 0;
    let lastProgress = -1;
    let revealing = false;
    let progressAnimation: Animation | undefined;
    let fire: ReturnType<typeof createFireUnveil> = null;
    let failSafe = 0;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const skipForMotion = () => {
      if (reduced.matches) dismiss();
    };
    document.body.style.overflow = "hidden";
    dialog.style.setProperty("--entrance-duration", `${OPENING_DURATION_MS}ms`);
    dialog.style.setProperty("--entrance-handoff", `${OPENING_HANDOFF_MS}ms`);
    dialog.style.setProperty("--entrance-tempo", String(OPENING_DURATION_MS / 6_800));
    dialog.showModal();
    document.documentElement.dataset.openingBoot = "playing";
    skipRef.current?.focus({ preventScroll: true });
    reduced.addEventListener("change", skipForMotion);
    let portraitPrepared = () => {};
    const portraitReady = new Promise<void>((resolve) => {
      portraitPrepared = () => resolve();
      if (document.querySelector('[data-avatar-prepared="true"]')) resolve();
      else document.addEventListener("cerebrexia:portrait-prepared", portraitPrepared, { once: true });
    });
    // SSR starts these requests before hydration. Decode before the portrait's
    // first beat so slow images cannot pop in halfway through the animation.
    const prepare = async () => {
      const images = Array.from(dialog.querySelectorAll("img"));
      const cloud = new Image();
      cloud.src = clouds;
      await Promise.all([portraitReady, ...[...images, cloud].map((image) => image.decode().catch(() => {}))]);
      if (cancelled) return;
      clearTimeout(failSafe);
      fire = fireRef.current ? createFireUnveil(fireRef.current) : null;
      const startedAt = performance.now();
      setPlaying(true);
      progressAnimation = progressFillRef.current?.animate(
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
      failSafe = window.setTimeout(dismiss, OPENING_DURATION_MS + 200);
    };
    // Bounded recovery for a stalled image request; no blank or trapped page.
    failSafe = window.setTimeout(dismiss, 6000);
    void prepare();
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
      document.removeEventListener("cerebrexia:portrait-prepared", portraitPrepared);
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected && previousFocus !== document.body)
        previousFocus.focus({ preventScroll: true });
    };
  }, [visible, decided, dismiss, onPhaseChange]);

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
