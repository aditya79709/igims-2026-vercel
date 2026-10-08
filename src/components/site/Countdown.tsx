import { useEffect, useState } from "react";

import { countdown } from "@/data/festData";

type Parts = { days: number; hours: number; minutes: number; seconds: number };

function diff(target: number): Parts | null {
  const ms = target - Date.now();
  if (ms <= 0) return null;
  return {
    days: Math.floor(ms / 86400000),
    hours: Math.floor(ms / 3600000) % 24,
    minutes: Math.floor(ms / 60000) % 60,
    seconds: Math.floor(ms / 1000) % 60,
  };
}

export function Countdown() {
  const target = new Date(countdown.targetIso).getTime();
  const [parts, setParts] = useState<Parts | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setParts(diff(target));
    setReady(true);
    const id = setInterval(() => setParts(diff(target)), 1000);
    return () => clearInterval(id);
  }, [target]);

  if (ready && !parts) {
    return (
      <div className="mx-auto max-w-xl border border-border bg-card px-6 py-5 text-center">
        <p className="font-display text-lg tracking-[0.12em] text-accent">
          {countdown.concludedTitle}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {countdown.concludedMessage}
        </p>
      </div>
    );
  }

  const cells: [string, number | undefined][] = [
    ["Days", parts?.days],
    ["Hours", parts?.hours],
    ["Minutes", parts?.minutes],
    ["Seconds", parts?.seconds],
  ];

  return (
    <div className="festival-countdown" role="timer" aria-live="off" aria-busy={!ready}>
      <div className="festival-countdown-heading">
        <span>{countdown.label}</span>
        <span>{countdown.startDisplay}</span>
      </div>
      <div className="festival-countdown-grid">
        {cells.map(([label, value]) => (
          <div key={label} className="festival-countdown-cell" data-unit={label.toLowerCase()}>
            <span className="festival-countdown-value">
              <span key={value ?? "loading"} className="festival-countdown-digits">
                {value === undefined ? "— —" : String(value).padStart(2, "0")}
              </span>
            </span>
            <span className="festival-countdown-unit">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
