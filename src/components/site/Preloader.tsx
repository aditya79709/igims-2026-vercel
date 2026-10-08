import { useCallback, useEffect, useRef, useState } from "react";
import avatar from "@/assets/cerebrexia-avatar-royal-1024.png";
import avatarFull from "@/assets/cerebrexia-avatar-royal.png";
import closedEyes from "@/assets/cerebrexia-avatar-eyes-closed.png";
import clouds from "@/assets/guardian-black-clouds.webp";
import { fest } from "@/data/festData";
import { LoadingOrb } from "@/components/ui/loading-orb";
import "@/components/motion/opening-scene.css";

const SEEN_KEY = "cerebrexia:entrance-seen";
const OPENING_DURATION = 3_200;

/** Presentation only. Never owns account, registration or payment state. */
export function Preloader() {
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [resourcesPending, setResourcesPending] = useState(true);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const progressFillRef = useRef<HTMLSpanElement>(null);
  const progressMeterRef = useRef<HTMLDivElement>(null);
  const dismiss = useCallback(() => setVisible(false), []);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || location.hash) return;
    const preview =
      import.meta.env.DEV && new URLSearchParams(location.search).get("entrance") === "preview";
    try {
      if (!preview && sessionStorage.getItem(SEEN_KEY)) return;
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      // A blocked storage API must never prevent entry to the website.
    }
    setVisible(true);
  }, []);

  useEffect(() => {
    if (!visible || !dialogRef.current || !canvasRef.current) return;
    const dialog = dialogRef.current;
    const canvas = canvasRef.current;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    let cancelled = false;
    let dispose: (() => void) | undefined;
    let frame = 0;
    let lastProgress = -1;
    let handoff = 0;
    const startedAt = performance.now();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const skipForMotion = () => {
      if (reduced.matches) dismiss();
    };
    document.body.style.overflow = "hidden";
    dialog.style.setProperty("--entrance-duration", `${OPENING_DURATION}ms`);
    dialog.style.setProperty("--entrance-tempo", String(OPENING_DURATION / 6_800));
    dialog.showModal();
    skipRef.current?.focus({ preventScroll: true });
    reduced.addEventListener("change", skipForMotion);
    // One clock includes effect loading: visitors never wait, then wait again.
    setPlaying(true);
    setResourcesPending(true);
    const progressAnimation = progressFillRef.current?.animate(
      [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
      { duration: OPENING_DURATION, easing: "linear", fill: "forwards" },
    );
    const tick = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startedAt;
      const fraction = Math.min(1, elapsed / OPENING_DURATION);
      const value = Math.floor(fraction * 100);
      if (!progressAnimation && progressFillRef.current)
        progressFillRef.current.style.transform = `scaleX(${fraction})`;
      if (value !== lastProgress) {
        lastProgress = value;
        if (progressRef.current) progressRef.current.textContent = String(value).padStart(2, "0");
        progressMeterRef.current?.setAttribute("aria-valuenow", String(value));
      }
      if (elapsed >= OPENING_DURATION) {
        setLeaving(true);
        handoff = window.setTimeout(dismiss, 150);
      } else {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    // Even a blocked chunk, image or GPU cannot strand a visitor.
    const failSafe = window.setTimeout(dismiss, OPENING_DURATION + 400);
    import("@/components/motion/opening-scene")
      .then(async (module) => {
        if (cancelled) return;
        dispose = await module.createOpeningScene(canvas, startedAt, OPENING_DURATION, () => {
          // Normal completion is owned by the progress clock; a graphics failure can skip it.
          if (performance.now() - startedAt < OPENING_DURATION) dismiss();
        });
        if (cancelled) dispose();
        else setResourcesPending(false);
      })
      .catch(() => {
        if (!cancelled) dismiss();
      });
    return () => {
      cancelled = true;
      clearTimeout(failSafe);
      clearTimeout(handoff);
      cancelAnimationFrame(frame);
      progressAnimation?.cancel();
      dispose?.();
      reduced.removeEventListener("change", skipForMotion);
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected && previousFocus !== document.body)
        previousFocus.focus({ preventScroll: true });
    };
  }, [visible, dismiss]);

  if (!visible) return null;
  return (
    <dialog
      ref={dialogRef}
      className="site-preloader awakening-entrance"
      data-playing={playing}
      data-leaving={leaving}
      data-scene-ready={!resourcesPending}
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
            srcSet={`${avatar} 1024w, ${avatarFull} 1254w`}
            sizes="(max-width: 767px) 52vw, 360px"
            width={1254}
            height={1254}
            alt="CEREBREXIA crowned-brain avatar"
            decoding="async"
            fetchPriority="high"
          />
          <img
            className="awakening-entrance-eyes"
            src={closedEyes}
            width={1254}
            height={1254}
            alt=""
            aria-hidden="true"
          />
          <img
            className="awakening-entrance-jewels"
            src={avatar}
            width={1024}
            height={1024}
            alt=""
            aria-hidden="true"
          />
        </div>
        <div className="awakening-entrance-copy">
          <h2 id="awakening-title" className="wordmark">
            {fest.name}
          </h2>
          <span>{fest.dateDisplay}</span>
        </div>
      </div>
      <canvas ref={canvasRef} className="awakening-entrance-canvas" aria-hidden="true" />
      <span className="awakening-entrance-ignition" aria-hidden="true" />
      <div className="awakening-entrance-controls">
        <div className="awakening-entrance-sequence">
          <div className="awakening-entrance-sequence-label">
            <span className="inline-flex items-center gap-1.5">
              {resourcesPending ? <LoadingOrb /> : null}Your festival awaits
            </span>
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
