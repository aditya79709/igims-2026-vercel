import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { ArrowRight } from "lucide-react";
import bat from "@/assets/registration-bat-silhouette.png";
import { registrationSwarmPath } from "@/components/motion/registration-corner-flight";
import { RegistrationWeather } from "@/components/registration/RegistrationWeather";
import { fest } from "@/data/festData";
import {
  REGISTRATION_STORM_DURATION_MS,
  registrationBatTiming,
  registrationWriting,
} from "@/components/motion/registration-storm-timeline";
import "@/components/motion/festival-cinematics.css";
import {
  consumeRegistrationLaunch,
  REGISTRATION_LAUNCH_EVENT,
  type RegistrationLaunch,
} from "@/components/motion/registration-launch";

const wingExtended =
  "M0 0 C-6 -3 -15 -11 -30 -12 C-25 -6 -23 -2 -23 5 C-18 0 -14 2 -13 8 C-8 3 -5 5 -3 11 L0 5 Z";
const wingFolded =
  "M0 0 C-5 0 -10 -3 -17 -3 C-14 1 -13 3 -13 8 C-10 5 -8 6 -8 12 C-5 8 -4 8 -3 12 L0 5 Z";
const ribsExtended = "M-1 1 L-30 -12 M-2 3 L-23 5 M-3 5 L-13 8";
const ribsFolded = "M-1 1 L-17 -3 M-2 3 L-13 8 M-3 5 L-8 12";

function FlyingBat({ index }: { index: number }) {
  const beat = {
    keyTimes: "0;0.1;0.2;0.3;0.4;0.5;0.6;1",
    calcMode: "spline" as const,
    keySplines: Array(7).fill("0.45 0 0.55 1").join(";"),
    dur: `${1.8 + (index % 4) * 0.13}s`,
    begin: `${-index * 0.11}s`,
    repeatCount: "indefinite",
  };
  // Three soft wingbeats followed by a glide, with an independent phase per bat.
  const beats = (extended: string, folded: string) =>
    [extended, folded, extended, folded, extended, folded, extended, extended].join(";");
  return (
    <svg className="bat-welcome-bird" viewBox="-32 -15 64 32" focusable="false">
      <defs>
        <linearGradient id={`bat-wing-${index}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9a969e" />
          <stop offset="46%" stopColor="#65616b" />
          <stop offset="100%" stopColor="#302d35" />
        </linearGradient>
      </defs>
      {[1, -1].map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          <path d={wingExtended} fill={`url(#bat-wing-${index})`}>
            <animate attributeName="d" values={beats(wingExtended, wingFolded)} {...beat} />
          </path>
          <path d={ribsExtended} className="bat-welcome-wing-ribs">
            <animate attributeName="d" values={beats(ribsExtended, ribsFolded)} {...beat} />
          </path>
        </g>
      ))}
      <path
        className="bat-welcome-bird-body"
        d="M-2 1 L-3 -5 L0 -2 L3 -5 L2 1 Q5 8 0 13 Q-5 8 -2 1Z"
      />
    </svg>
  );
}

function WelcomeEntrance({
  origin,
  onFinish,
}: {
  origin: RegistrationLaunch;
  onFinish: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const [viewport, setViewport] = useState<{
    width: number;
    height: number;
    startedAt: number;
  } | null>(null);
  const finishRef = useRef(onFinish);
  const finishedRef = useRef(false);
  finishRef.current = onFinish;
  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (dialogRef.current?.open) dialogRef.current.close();
    finishRef.current();
  }, []);
  const batCount = viewport && viewport.width < 768 ? 10 : 16;
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    finishedRef.current = false;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches || document.hidden) {
      finish();
      return;
    }
    dialog.showModal();
    skipRef.current?.focus({ preventScroll: true });
    const position = () => {
      const { width, height } = dialog.getBoundingClientRect();
      setViewport({ width, height, startedAt: performance.now() });
    };
    position();
    const onHidden = () => {
      if (document.hidden) finish();
    };
    const onReduced = () => {
      if (reduced.matches) finish();
    };
    const timer = window.setTimeout(finish, REGISTRATION_STORM_DURATION_MS);
    document.addEventListener("visibilitychange", onHidden);
    reduced.addEventListener("change", onReduced);
    window.addEventListener("resize", finish, { passive: true });
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onHidden);
      reduced.removeEventListener("change", onReduced);
      window.removeEventListener("resize", finish);
      if (dialog.open) dialog.close();
    };
  }, [origin, finish]);

  return createPortal(
    <dialog
      ref={dialogRef}
      className="bat-welcome"
      aria-labelledby="bat-welcome-title"
      aria-describedby="bat-welcome-description"
      onCancel={(event) => {
        event.preventDefault();
        finish();
      }}
    >
      <div className="bat-welcome-atmosphere" aria-hidden="true" />
      {viewport && <RegistrationWeather startedAt={viewport.startedAt} />}
      {viewport && (
        <div className="bat-welcome-swarm" aria-hidden="true">
          {Array.from({ length: batCount }, (_, index) => {
            const { duration, delay } = registrationBatTiming(index);
            return (
              <span
                className="bat-welcome-bat"
                key={index}
                style={
                  {
                    offsetPath: registrationSwarmPath(viewport.width, viewport.height, index),
                    "--flight-delay": `${delay}s`,
                    "--flight-duration": `${duration}s`,
                    "--bat-scale": [0.62, 0.8, 1][index % 3],
                    "--bat-opacity": [0.4, 0.62, 0.82][index % 3],
                    "--bank-direction": index % 2 ? -1 : 1,
                  } as CSSProperties
                }
              >
                <FlyingBat index={index} />
              </span>
            );
          })}
        </div>
      )}
      <div className="bat-welcome-center" aria-hidden="true">
        <div className="bat-welcome-emblem" aria-hidden="true">
          <img src={bat} alt="" width={640} height={360} />
          <span className="bat-welcome-metal" style={{ maskImage: `url("${bat}")` }} />
        </div>
      </div>
      <div className="bat-welcome-brand">
        <p className="bat-welcome-eyebrow">IGIMS presents</p>
        <h2 id="bat-welcome-title" className="bat-welcome-wordmark">
          <span className="sr-only">CEREBREXIA</span>
          <svg viewBox="0 0 680 160" aria-hidden="true" focusable="false">
            <defs>
              <linearGradient
                id="bat-welcome-ink"
                gradientUnits="userSpaceOnUse"
                x1="0"
                y1="34"
                x2="0"
                y2="104"
              >
                <stop offset="0%" stopColor="#fffdf5" />
                <stop offset="100%" stopColor="#f1e4cf" />
              </linearGradient>
              <linearGradient id="bat-welcome-reflection-fade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="white" />
                <stop offset="100%" stopColor="black" />
              </linearGradient>
              <mask
                id="bat-welcome-reflection-mask"
                maskUnits="userSpaceOnUse"
                x="0"
                y="108"
                width="680"
                height="52"
              >
                <rect
                  x="0"
                  y="108"
                  width="680"
                  height="52"
                  fill="url(#bat-welcome-reflection-fade)"
                />
              </mask>
            </defs>
            <g className="bat-welcome-handwriting">
              {registrationWriting.map(({ letter, x, strokes }, index) => (
                <g key={letter + index} transform={`translate(${x} 0)`}>
                  {strokes.map(({ path, begin, duration }, stroke) => (
                    <g
                      key={stroke}
                      style={
                        {
                          "--ink-begin": `${begin}s`,
                          "--ink-duration": `${duration}s`,
                        } as CSSProperties
                      }
                    >
                      <path d={path} pathLength={1} className="bat-welcome-ink-stroke" />
                      <circle
                        r={2}
                        className="bat-welcome-pen"
                        style={{ offsetPath: `path("${path}")` }}
                      />
                    </g>
                  ))}
                </g>
              ))}
            </g>
            <g className="bat-welcome-reflection" mask="url(#bat-welcome-reflection-mask)">
              <g transform="translate(0 212) scale(1 -1)">
                {registrationWriting.map(({ x, strokes }, index) => (
                  <g key={index} transform={`translate(${x} 0)`}>
                    {strokes.map(({ path }, stroke) => (
                      <path key={stroke} d={path} className="bat-welcome-reflected-stroke" />
                    ))}
                  </g>
                ))}
              </g>
            </g>
          </svg>
        </h2>
        <p id="bat-welcome-description">Welcome to the world of CEREBREXIA.</p>
        <p className="bat-welcome-date">
          {fest.dateDisplay} · {fest.institution}
        </p>
      </div>
      <button ref={skipRef} type="button" className="bat-welcome-skip" onClick={finish}>
        Skip intro <ArrowRight size={16} aria-hidden="true" />
      </button>
    </dialog>,
    document.body,
  );
}

export function RegistrationBatArrival() {
  const [origin, setOrigin] = useState<RegistrationLaunch | null>(null);
  const readOnce = useRef(false);
  useEffect(() => {
    const launch = () => {
      const saved = consumeRegistrationLaunch();
      if (saved && !matchMedia("(prefers-reduced-motion: reduce)").matches) setOrigin(saved);
    };
    if (!readOnce.current) {
      readOnce.current = true;
      // Local replay only. Normal direct visits and production never show an
      // unsolicited cinematic, including refreshes and OAuth returns.
      if (import.meta.env.DEV && new URLSearchParams(location.search).get("entrance") === "preview")
        setOrigin({ x: innerWidth / 2, y: innerHeight / 2, capturedAt: Date.now() });
      else launch();
    }
    window.addEventListener(REGISTRATION_LAUNCH_EVENT, launch);
    return () => window.removeEventListener(REGISTRATION_LAUNCH_EVENT, launch);
  }, []);
  // Direct visits, refreshes and OAuth returns stay immediate. The animation is
  // strictly decorative and never alters checkout, account or payment state.
  return origin ? (
    <WelcomeEntrance key={origin.capturedAt} origin={origin} onFinish={() => setOrigin(null)} />
  ) : null;
}
