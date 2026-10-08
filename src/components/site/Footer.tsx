import { Link } from "@tanstack/react-router";

import logoMark from "@/assets/cerebrexia-avatar-royal-128.png";
import { contact, fest, footerLinks } from "@/data/festData";

export function Footer({ immersive = false }: { immersive?: boolean }) {
  return (
    <footer
      className={`site-footer relative overflow-hidden border-t border-border bg-background pb-32 pt-14 md:py-14 ${
        immersive ? "site-footer-home" : ""
      }`}
    >
      {immersive && (
        <div aria-hidden="true" className="site-footer-wordmark">
          CEREBREXIA
        </div>
      )}

      <div className="relative mx-auto grid max-w-7xl gap-10 px-5 md:grid-cols-[1fr_auto]">
        <div>
          <div className="flex items-center gap-3">
            <img
              src={logoMark}
              alt="CEREBREXIA crowned-brain avatar"
              loading="lazy"
              width={128}
              height={128}
              decoding="async"
              className="h-12 w-12 object-contain"
            />
            <div>
              <p className="font-display text-3xl tracking-wide text-foreground">{fest.name}</p>
              {immersive && (
                <p className="mt-1 text-[0.52rem] uppercase tracking-[0.3em] text-accent">
                  IGIMS Patna · December 18–20, 2026
                </p>
              )}
            </div>
          </div>
          <p className="mt-5 max-w-md text-sm leading-7 text-muted-foreground">
            {fest.description}
          </p>
          <a
            href={`mailto:${contact.email}`}
            className="mt-4 inline-block text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-accent"
          >
            {contact.email}
          </a>
        </div>

        <ul className="grid grid-cols-2 gap-x-10 gap-y-3 sm:grid-cols-3 md:grid-cols-2">
          {footerLinks.map((l) => (
            <li key={l.label}>
              <Link
                to={l.to}
                className="site-footer-link text-[0.62rem] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:text-primary"
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative mx-auto mt-10 flex max-w-7xl flex-col justify-between gap-3 border-t border-border px-5 pt-6 text-[0.58rem] uppercase tracking-[0.2em] text-muted-foreground sm:flex-row">
        <span>
          © {fest.name} · {fest.institution} · {fest.institutionLocation}
        </span>
        {immersive && <span>Culture · Creativity · Academics · Competition</span>}
      </div>
    </footer>
  );
}
