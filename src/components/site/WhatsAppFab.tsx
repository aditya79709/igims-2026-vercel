import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";

const OPTIONS = [
  {
    label: "Academic",
    href: "https://wa.me/916200705425?text=Hi%2C%20I%20need%20help%20with%20ACADEMIC%20events",
  },
  {
    label: "Sports",
    href: "https://wa.me/916200705425?text=Hi%2C%20I%20need%20help%20with%20SPORTS%20events",
  },
  {
    label: "Cultural",
    href: "https://wa.me/916200705425?text=Hi%2C%20I%20need%20help%20with%20CULTURAL%20events",
  },
  {
    label: "Literary",
    href: "https://wa.me/916200705425?text=Hi%2C%20I%20need%20help%20with%20LITERARY%20events",
  },
  {
    label: "Informal",
    href: "https://wa.me/916200705425?text=Hi%2C%20I%20need%20help%20with%20INFORMAL%20events",
  },
] as const;

function ChatDotsMark() {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className="relative h-8 w-8 sm:h-9 sm:w-9"
      fill="none"
    >
      <path
        d="M32 10C17.1 10 6 19.2 6 30.8c0 7.2 4.3 13.5 11.1 17.2l-1.2 7.6 9.4-4.1c2.2.5 4.4.7 6.7.7 14.9 0 26-9.2 26-21.4S46.9 10 32 10Z"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <circle cx="22" cy="31" r="2.7" fill="currentColor" />
      <circle cx="32" cy="31" r="2.7" fill="currentColor" />
      <circle cx="42" cy="31" r="2.7" fill="currentColor" />
    </svg>
  );
}

export function WhatsAppEventHelp({ raisedAboveTray = false }: { raisedAboveTray?: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const closeOnOutsidePress = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("pointerdown", closeOnOutsidePress);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePress);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  return (
    <div
      ref={rootRef}
      className={`fixed right-4 z-[70] transition-[bottom] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:right-5 md:right-7 ${
        raisedAboveTray
          ? "bottom-[calc(env(safe-area-inset-bottom)+5.75rem)] md:bottom-28"
          : "bottom-[calc(env(safe-area-inset-bottom)+1rem)] md:bottom-7"
      }`}
    >
      <nav
        id="event-whatsapp-help"
        aria-label="WhatsApp event support"
        aria-hidden={!isOpen}
        className={`absolute bottom-[calc(100%+0.75rem)] right-0 w-[min(14.5rem,calc(100vw-2rem))] origin-bottom-right rounded-2xl border border-white/10 bg-[#0d0d0f]/[0.98] p-2.5 shadow-[0_22px_65px_rgba(0,0,0,0.72),0_0_24px_rgba(220,36,48,0.08)] backdrop-blur-xl transition-[opacity,translate,scale,visibility] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
          isOpen
            ? "visible translate-y-0 scale-100 opacity-100"
            : "pointer-events-none invisible translate-y-4 scale-[0.96] opacity-0"
        }`}
      >
        <p className="px-2 pb-2 pt-1 text-[0.55rem] font-semibold uppercase tracking-[0.24em] text-[#9a9aa0]">
          Choose event support
        </p>
        <div className="flex flex-col gap-1.5" role="menu">
          {OPTIONS.map((option, index) => (
            <a
              key={option.label}
              href={option.href}
              target="_blank"
              rel="noopener noreferrer"
              role="menuitem"
              tabIndex={isOpen ? 0 : -1}
              aria-label={`${option.label} event support on WhatsApp`}
              style={{ transitionDelay: isOpen ? `${35 + index * 28}ms` : "0ms" }}
              className={`group flex min-h-11 items-center justify-between gap-3 rounded-xl border px-3.5 text-[0.66rem] font-semibold uppercase tracking-[0.15em] transition-[opacity,translate,border-color,background-color,color] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2430]/70 ${
                isOpen ? "translate-y-0 opacity-100" : "translate-y-1.5 opacity-0"
              } border-white/[0.08] bg-white/[0.025] text-[#f5f2ed] hover:border-[#dc2430]/45 hover:bg-[#8b0f1a]/10`}
            >
              <span className="flex items-center gap-3">
                <span className="font-mono text-[0.55rem] text-[#dc2430]/75">
                  {String(index + 1).padStart(2, "0")}
                </span>
                {option.label}
              </span>
              <ExternalLink
                size={12}
                aria-hidden="true"
                className="shrink-0 text-[#9a9aa0] transition-[translate,color] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#dc2430]"
              />
            </a>
          ))}
        </div>
      </nav>

      <button
        type="button"
        aria-label={isOpen ? "Close WhatsApp event support" : "Open WhatsApp event support"}
        aria-controls="event-whatsapp-help"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="group relative flex h-14 w-14 items-center justify-center rounded-full bg-[#dc2430] p-[1.5px] text-[#f5f2ed] shadow-[0_14px_38px_rgba(0,0,0,0.68),0_0_20px_rgba(220,36,48,0.1)] transition-[translate,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_18px_48px_rgba(0,0,0,0.75),0_0_24px_rgba(220,36,48,0.18)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2430]/75 focus-visible:ring-offset-4 focus-visible:ring-offset-[#0d0d0f] motion-reduce:transition-none sm:h-16 sm:w-16"
      >
        <span
          aria-hidden="true"
          className="absolute inset-px rounded-full bg-[#0d0d0f] shadow-[inset_0_0_0_1px_rgba(245,242,237,0.055)]"
        />
        <ChatDotsMark />
      </button>
    </div>
  );
}
