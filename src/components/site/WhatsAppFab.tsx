import { useEffect, useRef, useState } from "react";
import { ExternalLink, MessageCircle, X } from "lucide-react";
import "./event-support.css";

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

export function WhatsAppEventHelp({ raisedAboveTray = false }: { raisedAboveTray?: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const outside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    const frame = requestAnimationFrame(() => rootRef.current?.querySelector<HTMLAnchorElement>("nav a")?.focus());
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [isOpen]);

  return (
    <div ref={rootRef} className="event-support" data-raised={raisedAboveTray} data-open={isOpen}>
      <nav id="event-whatsapp-help" className="event-support-panel"
        aria-label="WhatsApp event support" aria-hidden={!isOpen} inert={!isOpen}>
        <p>How can we help?</p>
        <span>Choose your event category to chat on WhatsApp.</span>
        {OPTIONS.map(option => (
          <a key={option.label} href={option.href} target="_blank" rel="noopener noreferrer"
            aria-label={`${option.label} event support on WhatsApp`}>
            {option.label}<ExternalLink size={15} aria-hidden="true" />
          </a>
        ))}
      </nav>
      <button ref={triggerRef} type="button" className="event-support-bubble"
        aria-label={isOpen ? "Close WhatsApp event support" : "Open WhatsApp event support"}
        aria-controls="event-whatsapp-help" aria-expanded={isOpen}
        onClick={() => setIsOpen(open => !open)}>
        {isOpen ? <X aria-hidden="true" /> : <MessageCircle aria-hidden="true" />}
      </button>
    </div>
  );
}
