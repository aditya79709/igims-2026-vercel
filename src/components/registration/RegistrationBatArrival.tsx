import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight } from "lucide-react";
import bat from "@/assets/registration-bat-silhouette.png";
import { CinematicBats, type Flight } from "@/components/motion/CinematicBats";
import {
  consumeRegistrationLaunch,
  REGISTRATION_LAUNCH_EVENT,
  type RegistrationLaunch,
} from "@/components/motion/registration-launch";

function WelcomeEntrance({
  origin,
  onFinish,
}: {
  origin: RegistrationLaunch;
  onFinish: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [flight, setFlight] = useState<Flight | null>(null);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) {
      finishRef.current();
      return;
    }
    dialog.showModal();
    const position = () => {
      const { width, height } = dialog.getBoundingClientRect();
      setFlight({
        origin: {
          x: Math.max(0, Math.min(width, origin.x)),
          y: Math.max(0, Math.min(height, origin.y)),
        },
        destination: { x: width / 2, y: height * 0.4 },
        width,
        height,
        compact: width < 768,
      });
    };
    position();
    const finish = () => finishRef.current();
    const onHidden = () => {
      if (document.hidden) finish();
    };
    const onReduced = () => {
      if (reduced.matches) finish();
    };
    const timer = window.setTimeout(finish, 4_800);
    document.addEventListener("visibilitychange", onHidden);
    reduced.addEventListener("change", onReduced);
    window.addEventListener("resize", finish, { passive: true });
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onHidden);
      reduced.removeEventListener("change", onReduced);
      window.removeEventListener("resize", finish);
      dialog.close();
    };
  }, [origin]);

  return createPortal(
    <dialog
      ref={dialogRef}
      className="bat-welcome"
      aria-labelledby="bat-welcome-title"
      aria-describedby="bat-welcome-description"
      onCancel={() => onFinish()}
    >
      <div className="bat-welcome-atmosphere" aria-hidden="true" />
      {flight && <CinematicBats flight={flight} />}
      <div className="bat-welcome-center">
        <div className="bat-welcome-emblem" aria-hidden="true">
          <img src={bat} alt="" width={640} height={360} />
        </div>
        <p className="bat-welcome-eyebrow">Welcome to</p>
        <h2 id="bat-welcome-title">CEREBREXIA</h2>
        <p id="bat-welcome-description">Your story begins here.</p>
        <span className="bat-welcome-rule" aria-hidden="true" />
      </div>
      <button type="button" className="bat-welcome-skip" onClick={onFinish}>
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
      launch();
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
