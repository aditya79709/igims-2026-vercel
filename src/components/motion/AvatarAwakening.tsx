import { useId, useState, type CSSProperties } from "react";
import scalpPlate from "@/assets/cerebrexia-avatar-crownless-cleanplate-v2.webp";
import { AvatarEyeDepth } from "./AvatarEyeDepth";
import "./avatar-awakening.css";

// Separate visible curl regions extend from scalp-side anchors. This flat
// artwork cannot simulate every microscopic hair without new layered assets.
const hair =
  "M0 377H205L242 425Q273 440 310 453L315 535L299 588Q294 641 325 681L376 765L367 848Q329 899 245 930H0Z";
// Only this reconstructed upper-head region uses the clean plate.
// The original face and identity below the crown remain untouched.
const crown = "M0 0H1024V455H810Q675 389 512 389Q349 389 214 455H0Z";
const curlRegions = [
  [377, 481, 312],
  [481, 550, 317],
  [550, 605, 305],
  [605, 660, 309],
  [660, 715, 331],
  [715, 780, 358],
  [780, 844, 376],
  [844, 930, 365],
];
const strands = [0, 1].flatMap((side) =>
  curlRegions.map(([start, end, anchor]) => ({
    start,
    end,
    root: [side === 0 ? anchor : 1024 - anchor, (start + end) / 2],
  })),
);
// Bottom-to-top positions of the beads already present in the artwork.
const beads = [
  [389, 1000],
  [387, 975],
  [386, 951],
  [384, 927],
  [382, 903],
  [380, 880],
  [378, 857],
  [630, 1000],
  [633, 975],
  [636, 951],
  [639, 927],
  [642, 903],
  [645, 880],
  [648, 857],
];
const rays = [
  [20, 9, -28, 0.5],
  [24, 23, -42, 0.32],
  [50, 3, 0, 0.74],
  [50, 23, 0, 0.36],
  [75, 23, 42, 0.32],
  [80, 9, 28, 0.5],
];

export function AvatarAwakening({ source }: { source: string }) {
  const id = useId().replace(/:/g, "");
  const [plateReady, setPlateReady] = useState(false);
  const ref = (name: string) => `url(#${id}-${name})`;
  const strandStyle = (index: number) =>
    ({
      "--strand-delay": `${(index % 8) * 0.045 + (index < 8 ? 0 : 0.09)}s`,
      "--strand-duration": `${14 - (index % 8) * 0.045 - (index < 8 ? 0 : 0.09)}s`,
      "--strand-extension": 1.08 + (index % 4) * 0.015,
      "--strand-angle": `${(index < 8 ? -1 : 1) * (0.3 + (index % 4) * 0.12)}deg`,
      transformOrigin: `${strands[index].root[0]}px ${strands[index].root[1]}px`,
    }) as CSSProperties;
  const side = (index: number) => (index < 8 ? "left" : "right");

  return (
    <div
      className="awakening-avatar"
      data-ready={plateReady ? "true" : "false"}
      data-sequence="royal-awakening-v2"
      aria-hidden="true"
    >
      <img
        src={scalpPlate}
        alt=""
        className="awakening-plate-probe"
        onLoad={() => setPlateReady(true)}
        onError={() => setPlateReady(false)}
      />
      <div className="awakening-rays">
        {rays.map(([x, y, angle, strength], index) => (
          <span
            key={index}
            className="awakening-ray"
            style={
              {
                left: `${x}%`,
                bottom: `${100 - y}%`,
                "--ray-angle": `${angle}deg`,
                "--ray-strength": strength,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <svg className="awakening-art" viewBox="0 0 1024 1024" focusable="false">
        <defs>
          <filter id={`${id}-feather`} x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="1.5" />
          </filter>
          <clipPath id={`${id}-left`}>
            <path d={hair} />
          </clipPath>
          <clipPath id={`${id}-right`}>
            <path d={hair} transform="translate(1024 0) scale(-1 1)" />
          </clipPath>
          <clipPath id={`${id}-crown`}>
            <path d={crown} />
          </clipPath>
          <mask
            id={`${id}-below-crown`}
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="1024"
            height="1024"
          >
            <rect width="1024" height="1024" fill="white" />
            <path d={crown} fill="black" />
          </mask>
          {strands.map((strand, index) => (
            <mask
              key={index}
              id={`${id}-strand-${index}`}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="1024"
              height="1024"
            >
              <path
                d={`M0 ${strand.start} C100 ${strand.start - 10} 260 ${strand.start + 14} 512 ${strand.start} L512 ${strand.end} C260 ${strand.end + 14} 100 ${strand.end - 10} 0 ${strand.end} Z`}
                transform={index < 8 ? undefined : "translate(1024 0) scale(-1 1)"}
                fill="white"
                filter={ref("feather")}
              />
            </mask>
          ))}
          <mask
            id={`${id}-fixed`}
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="1024"
            height="1024"
          >
            <rect width="1024" height="1024" fill="white" />
            <path d={hair} fill="black" filter={ref("feather")} />
            <path
              d={hair}
              fill="black"
              transform="translate(1024 0) scale(-1 1)"
              filter={ref("feather")}
            />
          </mask>
        </defs>
        <image
          className="awakening-scalp"
          href={scalpPlate}
          width="1024"
          height="1024"
          clipPath={ref("crown")}
        />
        <g mask={ref("below-crown")}>
          {strands.map((_, index) => (
            <g key={index} className="awakening-strand" style={strandStyle(index)}>
              <image
                href={source}
                width="1024"
                height="1024"
                mask={ref(`strand-${index}`)}
                clipPath={ref(side(index))}
              />
            </g>
          ))}
          <image
            className="awakening-face"
            href={source}
            width="1024"
            height="1024"
            mask={ref("fixed")}
          />
        </g>
        <image
          className="awakening-crown"
          href={source}
          width="1024"
          height="1024"
          clipPath={ref("crown")}
        />
        {beads.map(([cx, cy], index) => (
          <g
            key={index}
            className="awakening-bead"
            style={
              {
                "--bead-delay": `${1 + (index % 7) * 1.25}s`,
                "--bead-duration": `${13 - (index % 7) * 1.25}s`,
              } as CSSProperties
            }
          >
            <circle cx={cx} cy={cy} r="5" fill="#f56b40" opacity="0.55" />
            <circle cx={cx} cy={cy} r="2.4" fill="#fff2ce" />
          </g>
        ))}
        <g
          className="awakening-facet-current"
          fill="none"
          stroke="#ffe8db"
          strokeWidth="1.5"
          strokeLinejoin="round"
        >
          <path d="M512 202L486 236L512 266L536 236Z M512 202L511 232L486 236 M511 232L536 236 M511 232L512 266" />
          <path d="M510 85L486 124L509 157L540 123Z M510 85L511 123L486 124 M511 123L509 157 M511 123L540 123" />
        </g>
      </svg>
      <AvatarEyeDepth source={source} />
      <img src={source} alt="" className="awakening-light awakening-brain-light" />
      <img src={source} alt="" className="awakening-light awakening-crown-light" />
    </div>
  );
}
