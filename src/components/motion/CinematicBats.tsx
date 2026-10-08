import type { CSSProperties } from "react";
import bat from "@/assets/registration-bat-silhouette.png";
import "./festival-cinematics.css";

type Point = { x: number; y: number };
export type Flight = {
  origin: Point;
  destination: Point;
  width: number;
  height: number;
  compact: boolean;
};
const lanes = [
  [0.08, 0.28],
  [0.9, 0.2],
  [0.2, 0.75],
  [0.85, 0.68],
  [0.34, 0.12],
  [0.7, 0.88],
  [0.05, 0.54],
  [0.95, 0.45],
  [0.46, 0.06],
  [0.57, 0.94],
  [0.25, 0.43],
  [0.75, 0.34],
];

export function CinematicBats({ flight, home = false }: { flight: Flight; home?: boolean }) {
  return (
    <div className={`cinema-flock ${home ? "cinema-flock--home" : ""}`} aria-hidden="true">
      {lanes.slice(0, flight.compact ? 8 : 12).map(([x, y], index) => {
        const side = index % 2 ? 1 : -1;
        const outer = { x: x * flight.width, y: y * flight.height };
        const style = {
          "--flight-start-x": `${flight.origin.x}px`,
          "--flight-start-y": `${flight.origin.y}px`,
          "--flight-arc-x": `${flight.origin.x * 0.45 + outer.x * 0.55}px`,
          "--flight-arc-y": `${flight.origin.y * 0.4 + outer.y * 0.6 - 30}px`,
          "--flight-out-x": `${outer.x}px`,
          "--flight-out-y": `${outer.y}px`,
          "--flight-back-x": `${outer.x * 0.35 + flight.destination.x * 0.65 + side * 22}px`,
          "--flight-back-y": `${outer.y * 0.25 + flight.destination.y * 0.75 + 22}px`,
          "--flight-end-x": `${flight.destination.x}px`,
          "--flight-end-y": `${flight.destination.y}px`,
          "--flight-tilt": `${side * (12 + index * 2)}deg`,
          "--flight-delay": `${index * 32}ms`,
          "--flight-size": `${(flight.compact ? 30 : 40) + (index % 3) * 8}px`,
        } as CSSProperties;
        return (
          <span className="cinema-bat" style={style} key={index}>
            <img src={bat} width={640} height={360} alt="" draggable={false} />
          </span>
        );
      })}
    </div>
  );
}
