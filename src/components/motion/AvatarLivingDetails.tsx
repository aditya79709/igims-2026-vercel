function EyeCovers({ className }: { className: string }) {
  return (
    <g className={className}>
      <path
        d="M423 693 C466 671 522 666 575 692 C540 727 464 732 423 693 Z"
        fill="url(#avatar-lid-colour)"
      />
      <path
        d="M431 707 C472 723 529 723 568 707"
        fill="none"
        stroke="#310810"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M679 692 C733 666 790 670 831 694 C790 732 716 729 679 692 Z"
        fill="url(#avatar-lid-colour)"
      />
      <path
        d="M688 707 C728 722 785 722 823 707"
        fill="none"
        stroke="#310810"
        strokeWidth="7"
        strokeLinecap="round"
      />
    </g>
  );
}

/** Aligned SVG details over the original artwork; no extra bitmap or video download. */
export function AvatarLivingDetails() {
  return (
    <svg
      className="avatar-living-details"
      viewBox="0 0 1254 1254"
      preserveAspectRatio="xMidYMid meet"
      focusable="false"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="avatar-lid-colour" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b0c14" />
          <stop offset="0.46" stopColor="#9e2530" />
          <stop offset="1" stopColor="#d75349" />
        </linearGradient>
        <linearGradient id="avatar-amber" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff2b9" />
          <stop offset="0.52" stopColor="#ba7935" />
          <stop offset="1" stopColor="#f2c985" />
        </linearGradient>
        <linearGradient id="avatar-ruby" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffb799" />
          <stop offset="0.4" stopColor="#c10e33" />
          <stop offset="1" stopColor="#610916" />
        </linearGradient>
        <radialGradient id="avatar-brain-light">
          <stop offset="0" stopColor="#ffad70" stopOpacity="0.46" />
          <stop offset="0.5" stopColor="#d6393e" stopOpacity="0.24" />
          <stop offset="1" stopColor="#b71928" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="avatar-necklace-aura">
          <stop offset="0" stopColor="#ffe7ae" stopOpacity="0.55" />
          <stop offset="0.28" stopColor="#ee5070" stopOpacity="0.24" />
          <stop offset="1" stopColor="#d72a4a" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse
        className="avatar-brain-light"
        cx="627"
        cy="311"
        rx="304"
        ry="181"
        fill="url(#avatar-brain-light)"
      />

      <g className="avatar-hair-glimmer">
        <path d="M276 544 C221 597 203 638 224 697 C193 736 201 777 234 811" />
        <path d="M974 541 C1034 596 1048 645 1026 696 C1059 737 1044 784 1014 817" />
        <path d="M284 884 C243 942 270 1006 325 1041" />
        <path d="M972 884 C1016 938 993 1004 936 1043" />
      </g>

      <g className="avatar-crown-base-gems">
        <circle cx="400" cy="451" r="6" fill="#fff5d4" />
        <circle cx="461" cy="437" r="6" fill="#fff3d0" />
        <circle cx="530" cy="430" r="6" fill="#fff7da" />
        <circle cx="627" cy="430" r="8" fill="#e9faff" />
        <circle cx="715" cy="430" r="6" fill="#fff2d5" />
        <circle cx="787" cy="438" r="6" fill="#fff3cf" />
        <circle cx="857" cy="452" r="6" fill="#fff2cb" />
      </g>

      <g className="avatar-crown-upper-gems">
        <circle cx="250" cy="113" r="8" fill="#fff0c1" />
        <circle cx="415" cy="126" r="5" fill="#fff6d7" />
        <circle cx="836" cy="125" r="5" fill="#fff6d7" />
        <circle cx="1001" cy="112" r="8" fill="#fff0c1" />
      </g>
      <g className="avatar-crown-apex">
        <circle cx="626" cy="39" r="8" fill="#fff5d3" />
        <path d="M626 0 L629 34 L659 39 L629 44 L626 78 L623 44 L593 39 L623 34 Z" fill="#fff2c9" />
      </g>

      <EyeCovers className="avatar-eyelid-opening" />
      <EyeCovers className="avatar-eyelid-blink" />

      <g className="avatar-eye-light">
        <ellipse cx="510" cy="702" rx="8" ry="4" fill="#ffe0c5" />
        <ellipse cx="744" cy="702" rx="8" ry="4" fill="#ffe0c5" />
      </g>

      <g className="avatar-tear-shimmer avatar-tear-left">
        <path
          d="M506 744 C515 754 515 765 506 775 C497 765 497 754 506 744 Z"
          fill="url(#avatar-ruby)"
        />
      </g>
      <g className="avatar-tear-shimmer avatar-tear-right">
        <path
          d="M743 744 C752 754 752 765 743 775 C734 765 734 754 743 744 Z"
          fill="url(#avatar-ruby)"
        />
      </g>

      <ellipse
        className="avatar-necklace-aura"
        cx="627"
        cy="1174"
        rx="93"
        ry="91"
        fill="url(#avatar-necklace-aura)"
      />
      <g className="avatar-bead-lights">
        <circle cx="476" cy="1192" r="6" fill="#ffe3b5" />
        <circle cx="468" cy="1122" r="6" fill="#ffe3b5" />
        <circle cx="462" cy="1053" r="6" fill="#ffe3b5" />
        <circle cx="778" cy="1192" r="6" fill="#ffe3b5" />
        <circle cx="786" cy="1122" r="6" fill="#ffe3b5" />
        <circle cx="792" cy="1053" r="6" fill="#ffe3b5" />
      </g>
      <g className="avatar-locket">
        <path
          d="M627 1137 L659 1173 L627 1218 L595 1173 Z"
          fill="#21090e"
          stroke="url(#avatar-amber)"
          strokeWidth="7"
        />
        <path d="M627 1148 L649 1174 L627 1205 L605 1174 Z" fill="url(#avatar-ruby)" />
        <path d="M615 1166 L625 1154 L626 1173 Z" fill="#fff4cb" opacity="0.65" />
      </g>
      <path
        className="avatar-necklace-star"
        d="M627 1131 L632 1168 L665 1174 L632 1180 L627 1218 L622 1180 L589 1174 L622 1168 Z"
        fill="#fff1c9"
      />
    </svg>
  );
}
