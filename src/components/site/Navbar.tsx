import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  Handshake,
  History,
  Menu,
  Mic2,
  Music2,
  Sparkles,
  TicketCheck,
  X,
} from "lucide-react";
import { Link, useLocation } from "@tanstack/react-router";
import { nextNavigationScroll, type NavigationScrollState } from "@/lib/navigation-scroll";

import logoMark from "@/assets/cerebrexia-avatar-royal-128.png";
import { fest, navLinks } from "@/data/festData";
import { captureRegistrationLaunch } from "@/components/motion/registration-launch";
import "./liquid-navigation.css";
import "./liquid-glass.css";

const pronitesMenu = [
  {
    label: "Pronites overview",
    note: "The story, access and lineup",
    hash: "overview",
    icon: Sparkles,
  },
  {
    label: "Opening Night",
    note: "18 December 2026",
    hash: "opening-night",
    icon: Music2,
  },
  {
    label: "Star Night",
    note: "19 December 2026",
    hash: "star-night",
    icon: Mic2,
  },
  {
    label: "Pro Night",
    note: "20 December 2026",
    hash: "pro-night",
    icon: Music2,
  },
  {
    label: "CEREBREXIA 2025",
    note: "Artists and the complete rewind",
    hash: "cerebrexia-2025",
    icon: History,
  },
] as const;

const primaryNavLinks = navLinks.filter(
  (link) => link.to !== "/partner-with-us" && link.to !== "/profile",
);

const utilityNavLinks = [
  {
    label: "Partner With Us",
    to: "/partner-with-us",
    eyebrow: "Collaborate",
    icon: Handshake,
  },
  {
    label: "My Pass",
    to: "/profile",
    eyebrow: "Delegate wallet",
    icon: TicketCheck,
  },
] as const;

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [compact, setCompact] = useState(false);
  const [hidden, setHidden] = useState(false);
  const pathname = useLocation({ select: (location) => location.pathname });
  const headerRef = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const [pronitesOpen, setPronitesOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.dataset.navigationHidden = String(hidden && !open && !pronitesOpen);
    return () => {
      delete document.documentElement.dataset.navigationHidden;
    };
  }, [hidden, open, pronitesOpen]);

  useEffect(() => {
    document.addEventListener("click", captureRegistrationLaunch, true);
    return () => document.removeEventListener("click", captureRegistrationLaunch, true);
  }, []);

  useEffect(() => {
    let frame = 0;
    // Restored positions and route changes start visible. Only subsequent movement hides it.
    let state: NavigationScrollState = {
      anchor: Math.max(0, window.scrollY),
      hidden: false,
      scrolled: window.scrollY > 64,
    };
    setHidden(false);
    setScrolled(state.scrolled);
    setCompact(state.scrolled);
    const update = () => {
      frame = 0;
      const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const next = nextNavigationScroll(state, window.scrollY, maxY);
      const focused = document.activeElement;
      const keyboardInNav =
        !!focused && !!headerRef.current?.contains(focused) && focused.matches(":focus-visible");
      if (open || pronitesOpen || keyboardInNav) {
        next.hidden = false;
        next.anchor = Math.max(0, Math.min(window.scrollY, maxY));
      }
      // React updates only when visibility/material states change, never every frame.
      if (next.scrolled !== state.scrolled) {
        setScrolled(next.scrolled);
        setCompact(next.scrolled);
      }
      if (next.hidden !== state.hidden) {
        setHidden(next.hidden);
      }
      state = next;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    let viewportWidth = window.innerWidth,
      viewportHeight = window.innerHeight;
    const onResize = () => {
      const meaningful =
        window.innerWidth !== viewportWidth || Math.abs(window.innerHeight - viewportHeight) > 160;
      viewportWidth = window.innerWidth;
      viewportHeight = window.innerHeight;
      if (!meaningful) return; // Mobile browser address-bar motion is not an orientation change.
      state = { anchor: Math.max(0, window.scrollY), hidden: false, scrolled: window.scrollY > 64 };
      setHidden(false);
      setCompact(state.scrolled);
      setScrolled(state.scrolled);
    };
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [open, pronitesOpen, pathname]);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const panel = mobileMenuRef.current;
    const menuButton = menuButtonRef.current;
    const focusableSelector = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusFirstControl = window.requestAnimationFrame(() => {
      panel?.querySelector<HTMLElement>(focusableSelector)?.focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setPronitesOpen(false);
        setOpen(false);
        return;
      }

      if (event.key !== "Tab" || !panel) return;
      const controls = Array.from(panel.querySelectorAll<HTMLElement>(focusableSelector)).filter(
        (control) => control.offsetParent !== null,
      );
      if (controls.length === 0) return;

      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFirstControl);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      menuButton?.focus();
    };
  }, [open]);

  const closeMobileMenu = () => {
    setOpen(false);
    setPronitesOpen(false);
  };

  const closeMobileMenuAfterNavigation = () => {
    window.setTimeout(closeMobileMenu, 0);
  };

  return (
    <header
      ref={headerRef}
      data-scroll-hidden={hidden && !open && !pronitesOpen}
      data-glass-compact={compact && !open}
      data-menu-open={open}
      className={`site-header liquid-navigation fixed inset-x-0 top-0 z-50 ${scrolled ? "is-scrolled" : ""}`}
    >
      <nav
        aria-label="Main navigation"
        className={`site-navbar-dock relative z-20 mx-auto flex max-w-7xl items-center justify-between px-5 ${
          scrolled ? "py-2.5" : "py-4"
        }`}
      >
        <span className="liquid-nav-reflection" aria-hidden="true" />
        <Link
          to="/"
          resetScroll
          aria-label="Go to CEREBREXIA home"
          onClick={() => {
            closeMobileMenu();
            if (window.location.pathname === "/") {
              window.scrollTo({ top: 0, behavior: "smooth" });
            }
          }}
          className="site-navbar-brand group flex items-center gap-2.5 text-foreground"
        >
          <span className="site-navbar-logo-frame">
            <img
              src={logoMark}
              alt="CEREBREXIA crowned-brain avatar"
              width={128}
              height={128}
              fetchPriority="high"
              decoding="async"
              className={`site-navbar-logo object-contain drop-shadow-[0_0_16px_color-mix(in_oklab,var(--party-light)_55%,transparent)] transition-transform duration-200 ${
                scrolled ? "h-9 w-9" : "h-11 w-11"
              }`}
            />
          </span>
          <span className="site-navbar-brand-copy">
            <span className="wordmark text-lg transition-transform duration-200 group-hover:translate-x-0.5 sm:text-xl">
              {fest.name}
            </span>
            <span className="site-navbar-edition">IGIMS Patna · 2026</span>
          </span>
        </Link>

        <div className="site-desktop-command hidden items-center xl:flex">
          <ul className="site-desktop-navigation flex items-center">
            {primaryNavLinks.map((link, index) =>
              link.to === "/pronites" ? (
                <li
                  key={link.to}
                  className="group/pronites nav-item-in relative"
                  style={{ animationDelay: `${index * 60}ms` }}
                >
                  <Link
                    to={link.to}
                    activeProps={{ className: "is-active" }}
                    className="nav-link site-desktop-nav-link inline-flex items-center gap-1.5 text-[0.68rem] font-medium uppercase tracking-[0.16em] text-muted-foreground hover:text-primary"
                    aria-haspopup="true"
                  >
                    <span>{link.label}</span>
                    <ChevronDown
                      className="h-3.5 w-3.5 transition-transform duration-300 group-hover/pronites:rotate-180 group-focus-within/pronites:rotate-180"
                      aria-hidden="true"
                    />
                  </Link>

                  <div className="pointer-events-none invisible absolute left-1/2 top-full w-[23rem] -translate-x-1/2 translate-y-2 pt-5 opacity-0 transition-[translate,opacity] duration-200 group-hover/pronites:pointer-events-auto group-hover/pronites:visible group-hover/pronites:translate-y-0 group-hover/pronites:opacity-100 group-focus-within/pronites:pointer-events-auto group-focus-within/pronites:visible group-focus-within/pronites:translate-y-0 group-focus-within/pronites:opacity-100">
                    <div className="site-pronites-panel overflow-hidden border border-border bg-background/95 p-2 shadow-[0_30px_80px_-25px_rgba(0,0,0,0.9)] backdrop-blur-xl">
                      <div className="border-b border-border px-4 py-3">
                        <p className="text-[0.55rem] uppercase tracking-[0.28em] text-accent">
                          After dark
                        </p>
                        <p className="mt-1 font-display text-xl text-foreground">
                          Three nights. One pulse.
                        </p>
                      </div>
                      <div className="py-1">
                        {pronitesMenu.map((item) => {
                          const Icon = item.icon;
                          return (
                            <Link
                              key={item.hash}
                              to="/pronites"
                              hash={item.hash}
                              className={`group/item flex items-center gap-3 px-3 py-3 transition-colors hover:bg-primary/10 ${
                                item.hash === "cerebrexia-2025" ? "mt-1 border-t border-border" : ""
                              }`}
                            >
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-border text-muted-foreground transition-colors group-hover/item:border-primary/50 group-hover/item:text-primary">
                                <Icon className="h-4 w-4" aria-hidden="true" />
                              </span>
                              <span>
                                <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-foreground">
                                  {item.label}
                                </span>
                                <span className="mt-0.5 block text-[0.68rem] text-muted-foreground">
                                  {item.note}
                                </span>
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </li>
              ) : (
                <li
                  key={link.to}
                  className="nav-item-in"
                  style={{ animationDelay: `${index * 60}ms` }}
                >
                  <Link
                    to={link.to}
                    activeProps={{ className: "is-active" }}
                    className="nav-link site-desktop-nav-link text-[0.68rem] font-medium uppercase tracking-[0.16em] text-muted-foreground hover:text-primary"
                  >
                    <span>{link.label}</span>
                    {link.to === "/schedule" && (
                      <span className="site-schedule-status" aria-label="Schedule to be announced">
                        Soon
                      </span>
                    )}
                  </Link>
                </li>
              ),
            )}
          </ul>

          <div
            className="site-navbar-utilities"
            role="group"
            aria-label="Delegate and partnership actions"
          >
            {utilityNavLinks.map((link, index) => {
              const isPass = link.to === "/profile";
              const isPartner = link.to === "/partner-with-us";
              const Icon = link.icon;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  activeProps={{ className: "is-active" }}
                  className={`site-navbar-utility nav-item-in ${isPass ? "site-navbar-utility-pass" : ""} ${isPartner ? "site-navbar-utility-partner" : ""}`}
                  style={{ animationDelay: `${(primaryNavLinks.length + index) * 60}ms` }}
                >
                  <span className="site-navbar-utility-icon" aria-hidden="true">
                    <Icon />
                  </span>
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="site-navbar-actions flex items-center gap-3">
          <Link
            to={fest.hero.primaryCta.to}
            className="site-navbar-register group relative hidden overflow-hidden bg-primary px-5 py-2 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-primary-foreground transition-transform duration-200 sm:inline-flex"
          >
            <span className="relative z-10">{fest.hero.primaryCta.label}</span>
            <ArrowRight className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
            <span className="absolute inset-0 -translate-x-full bg-[linear-gradient(110deg,transparent,color-mix(in_oklab,var(--accent)_65%,transparent),transparent)] transition-transform duration-700 group-hover:translate-x-full" />
          </Link>
          <button
            ref={menuButtonRef}
            type="button"
            aria-label="Toggle menu"
            aria-expanded={open}
            aria-controls="mobile-site-menu"
            onClick={() => {
              if (open) setPronitesOpen(false);
              setOpen(!open);
            }}
            className="site-menu-trigger inline-flex items-center justify-center text-foreground transition-transform duration-300 active:scale-95 xl:hidden"
          >
            <span className="site-menu-trigger-label">{open ? "Close" : "Menu"}</span>
            <span
              className={`site-menu-trigger-icon block transition-transform duration-300 ${open ? "rotate-90" : "rotate-0"}`}
            >
              {open ? <X size={22} /> : <Menu size={22} />}
            </span>
          </button>
        </div>
      </nav>

      <div
        ref={mobileMenuRef}
        id="mobile-site-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Site navigation"
        aria-hidden={!open}
        inert={!open}
        className={`site-mobile-menu xl:hidden ${open ? "is-open" : "is-closed"}`}
      >
        <div className="site-mobile-menu-heading">
          <div>
            <p>CEREBREXIA 2026</p>
            <span>Navigate the festival</span>
          </div>
          <span className="site-mobile-menu-date">
            <CalendarDays aria-hidden="true" />
            18–20 Dec
          </span>
        </div>
        <div className="site-menu-layout">
          <ul className="site-mobile-menu-list">
            {primaryNavLinks.map((link, index) => (
              <li key={link.to} className="animate-menu-row">
                {link.to === "/pronites" ? (
                  <div className="border-y border-border/70 py-1">
                    <div className="flex items-center justify-between gap-3">
                      <Link
                        to="/pronites"
                        hash="overview"
                        onClick={closeMobileMenuAfterNavigation}
                        activeProps={{ className: "is-active" }}
                        className="site-mobile-nav-link nav-link inline-flex py-2.5 text-xs uppercase tracking-[0.18em] text-muted-foreground hover:text-primary"
                      >
                        <span>0{index + 1}</span>
                        <span>{link.label}</span>
                      </Link>
                      <button
                        type="button"
                        aria-label="Show Pronites sections"
                        aria-expanded={pronitesOpen}
                        aria-controls="mobile-pronites-menu"
                        onClick={() => setPronitesOpen((value) => !value)}
                        className="flex h-10 w-10 items-center justify-center text-muted-foreground transition-colors hover:text-primary"
                      >
                        <ChevronDown
                          className={`h-4 w-4 transition-transform duration-300 ${pronitesOpen ? "rotate-180" : ""}`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                    {pronitesOpen && (
                      <div
                        id="mobile-pronites-menu"
                        className="grid gap-1 pb-3 pt-1 sm:grid-cols-2"
                      >
                        {pronitesMenu.slice(1).map((item) => {
                          const Icon = item.icon;
                          return (
                            <Link
                              key={item.hash}
                              to="/pronites"
                              hash={item.hash}
                              onClick={closeMobileMenuAfterNavigation}
                              className="flex items-center gap-3 border border-border bg-card px-3 py-3 text-foreground transition-colors hover:border-primary/45"
                            >
                              <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                              <span>
                                <span className="block text-[0.67rem] font-semibold uppercase tracking-[0.12em]">
                                  {item.label}
                                </span>
                                <span className="mt-0.5 block text-[0.62rem] text-muted-foreground">
                                  {item.note}
                                </span>
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <Link
                    to={link.to}
                    onClick={closeMobileMenuAfterNavigation}
                    activeProps={{ className: "is-active" }}
                    className="site-mobile-nav-link nav-link inline-flex py-2.5 text-xs uppercase tracking-[0.18em] text-muted-foreground hover:text-primary"
                  >
                    <span>0{index + 1}</span>
                    <span>{link.label}</span>
                    {link.to === "/schedule" && (
                      <span
                        className="site-mobile-schedule-status"
                        aria-label="Schedule to be announced"
                      >
                        Soon
                      </span>
                    )}
                    {link.to !== "/schedule" && (
                      <ArrowRight className="site-mobile-nav-arrow" aria-hidden="true" />
                    )}
                  </Link>
                )}
              </li>
            ))}
          </ul>
          <div className="site-menu-actions">
            <div
              className="site-mobile-utilities animate-menu-row"
              role="group"
              aria-label="Delegate and partnership actions"
            >
              {utilityNavLinks.map((link) => {
                const isPass = link.to === "/profile";
                const isPartner = link.to === "/partner-with-us";
                const Icon = link.icon;
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={closeMobileMenuAfterNavigation}
                    activeProps={{ className: "is-active" }}
                    className={`site-mobile-utility ${isPass ? "site-mobile-utility-pass" : ""} ${isPartner ? "site-mobile-utility-partner" : ""}`}
                  >
                    <span className="site-mobile-utility-icon" aria-hidden="true">
                      <Icon />
                    </span>
                    <span>
                      <small>{link.eyebrow}</small>
                      <strong>{link.label}</strong>
                    </span>
                  </Link>
                );
              })}
            </div>
            <Link
              to={fest.hero.primaryCta.to}
              onClick={() => {
                closeMobileMenuAfterNavigation();
              }}
              className="site-mobile-register animate-menu-row mt-3 block bg-primary px-5 py-3 text-center text-[0.65rem] font-semibold uppercase tracking-[0.25em] text-primary-foreground"
            >
              <span>{fest.hero.primaryCta.label}</span>
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className="site-mobile-menu-footer">
          <span>IGIMS Patna</span>
          <span>Three days · One campus</span>
        </div>
      </div>
    </header>
  );
}
