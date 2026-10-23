import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  Handshake,
  History,
  Mic2,
  Music2,
  Sparkles,
  TicketCheck,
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
    eyebrow: "For partners",
    icon: Handshake,
  },
  {
    label: "My Pass",
    to: "/profile",
    eyebrow: "Your tickets",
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
  const [menuInstant, setMenuInstant] = useState(false);
  const [pronitesOpen, setPronitesOpen] = useState(false);
  const [desktopPronitesOpen, setDesktopPronitesOpen] = useState(false);
  const navigationHidden = hidden && !open && !desktopPronitesOpen;
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const keyboardMenuActivationRef = useRef(false);
  const brandRef = useRef<HTMLAnchorElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const desktopPronitesRef = useRef<HTMLLIElement>(null);
  const desktopPronitesButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const header = headerRef.current;
    // SVG backdrop filters are not interoperable. Other engines retain native glass.
    const chromium = /(?:Chrome|Chromium|Edg)\//.test(navigator.userAgent) && !/(?:iPhone|iPad|iPod)/.test(navigator.userAgent);
    if (header && chromium && CSS.supports("backdrop-filter", 'url("#cerebrexia-nav-liquid-prism")')) {
      header.dataset.glassRefraction = "active";
    }
    return () => { if (header) delete header.dataset.glassRefraction; };
  }, []);

  useEffect(() => {
    setOpen(false);
    setPronitesOpen(false);
    setDesktopPronitesOpen(false);
  }, [pathname]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1280px)");
    const onBreakpoint = () => {
      if (desktop.matches) {
        setOpen(false);
        setPronitesOpen(false);
      } else setDesktopPronitesOpen(false);
    };
    desktop.addEventListener("change", onBreakpoint);
    return () => desktop.removeEventListener("change", onBreakpoint);
  }, []);

  useEffect(() => {
    if (!desktopPronitesOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!desktopPronitesRef.current?.contains(event.target as Node)) setDesktopPronitesOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setDesktopPronitesOpen(false);
      desktopPronitesButtonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [desktopPronitesOpen]);

  useEffect(() => {
    document.documentElement.dataset.navigationHidden = String(navigationHidden);
    return () => {
      delete document.documentElement.dataset.navigationHidden;
    };
  }, [navigationHidden]);

  useEffect(() => {
    document.addEventListener("click", captureRegistrationLaunch, true);
    return () => document.removeEventListener("click", captureRegistrationLaunch, true);
  }, []);

  useEffect(() => {
    let frame = 0;
    // Rebase on navigation/menu changes; never hide an active menu or keyboard focus.
    let state: NavigationScrollState = {
      anchor: Math.max(0, window.scrollY),
      hidden: false,
      scrolled: window.scrollY > 64,
    };
    setScrolled(state.scrolled);
    setCompact(state.scrolled);
    setHidden(false);
    const update = () => {
      frame = 0;
      const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const next = nextNavigationScroll(state, window.scrollY, maxY);
      if (open || desktopPronitesOpen || headerRef.current?.querySelector(":focus-visible")) {
        next.hidden = false;
        next.anchor = Math.min(maxY, Math.max(0, window.scrollY));
      }
      setHidden(next.hidden);
      // React updates only when material states change, never every frame.
      if (next.scrolled !== state.scrolled) {
        setScrolled(next.scrolled);
        setCompact(next.scrolled);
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
      setCompact(state.scrolled);
      setScrolled(state.scrolled);
      setHidden(false);
    };
    const onFocus = () => {
      if (!headerRef.current?.querySelector(":focus-visible")) return;
      state = { ...state, anchor: Math.max(0, window.scrollY), hidden: false };
      setHidden(false);
    };
    window.addEventListener("resize", onResize, { passive: true });
    const header = headerRef.current;
    header?.addEventListener("focusin", onFocus);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      header?.removeEventListener("focusin", onFocus);
    };
  }, [pathname, open, desktopPronitesOpen]);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const panel = mobileMenuRef.current;
    const menuButton = menuButtonRef.current;
    const background: Array<{ element: HTMLElement; inert: boolean }> = [];
    const makeInert = (element: HTMLElement) => {
      background.push({ element, inert: element.inert });
      element.inert = true;
    };
    // Keep the single top Close control interactive while isolating the rest of the page.
    headerRef.current?.querySelectorAll<HTMLElement>(".site-navbar-brand, .site-desktop-command, .site-navbar-register").forEach(makeInert);
    // Inert siblings at each level, never an ancestor of the active dialog.
    let branch: HTMLElement | null = headerRef.current;
    while (branch?.parentElement) {
      for (const sibling of Array.from(branch.parentElement.children)) {
        if (sibling !== branch && sibling instanceof HTMLElement && !sibling.matches("script,style,link")) makeInert(sibling);
      }
      if (branch.parentElement === document.body) break;
      branch = branch.parentElement;
    }
    const focusableSelector = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusFirstControl = window.requestAnimationFrame(() => {
      panel?.querySelector<HTMLElement>(focusableSelector)?.focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuInstant(true);
        setPronitesOpen(false);
        setOpen(false);
        return;
      }

      const dialog = headerRef.current;
      if (event.key !== "Tab" || !dialog) return;
      const controls = Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector)).filter(
        (control) => control.tabIndex >= 0 && control.offsetParent !== null && !control.closest("[inert]"),
      );
      if (controls.length === 0) return;

      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!dialog.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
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
      background.forEach(({ element, inert }) => { element.inert = inert; });
      const returnTarget = window.matchMedia("(min-width: 1280px)").matches ? brandRef.current : menuButton;
      returnTarget?.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (open || !pronitesOpen) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finishReducedExit = () => { if (reduced.matches) setPronitesOpen(false); };
    finishReducedExit();
    reduced.addEventListener("change", finishReducedExit);
    return () => reduced.removeEventListener("change", finishReducedExit);
  }, [open, pronitesOpen]);

  const closeMobileMenu = () => {
    setMenuInstant(false);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motionPreference === "reduced") setPronitesOpen(false);
    setOpen(false);
  };

  const closeMobileMenuAfterNavigation = () => {
    window.setTimeout(closeMobileMenu, 0);
  };

  return (
    <header
      ref={headerRef}
      role={open ? "dialog" : undefined}
      aria-modal={open ? true : undefined}
      aria-label={open ? "Site navigation" : undefined}
      data-scroll-hidden={navigationHidden}
      data-glass-compact={compact}
      data-menu-open={open}
      data-menu-instant={menuInstant}
      className={`site-header liquid-navigation fixed inset-x-0 top-0 z-50 ${scrolled ? "is-scrolled" : ""}`}
    >
      {/* Adapted from Web Squadron, Apple Liquid Glass Code 1: https://learn.websquadron.co.uk/codes/#apple-liquid-glass */}
      <svg width="0" height="0" aria-hidden="true" focusable="false" className="liquid-nav-filters">
        <defs>
          <filter id="cerebrexia-nav-liquid-prism" x="0%" y="0%" width="100%" height="100%" filterUnits="objectBoundingBox">
            <feTurbulence type="fractalNoise" baseFrequency="0.001 0.005" numOctaves="1" seed="17" result="turbulence" />
            <feGaussianBlur in="turbulence" stdDeviation="3" result="softMap" />
            <feDisplacementMap in="SourceGraphic" in2="softMap" scale="200" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>
      <nav
        aria-label="Main navigation"
        className={`site-navbar-dock relative z-20 mx-auto flex max-w-7xl items-center justify-between px-5 ${
          scrolled ? "py-2.5" : "py-4"
        }`}
      >
        <span className="liquid-nav-reflection" aria-hidden="true" />
        <Link
          ref={brandRef}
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
                  ref={desktopPronitesRef}
                  key={link.to}
                  className="group/pronites nav-item-in relative"
                  style={{ animationDelay: `${index * 60}ms` }}
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node)) setDesktopPronitesOpen(false);
                  }}
                >
                  <div className="site-pronites-trigger-row">
                  <Link
                    to={link.to}
                    activeProps={{ className: "is-active" }}
                    className="nav-link site-desktop-nav-link inline-flex items-center gap-1.5 text-[0.68rem] font-medium uppercase tracking-[0.16em] text-muted-foreground hover:text-primary"
                  >
                    <span>{link.label}</span>
                  </Link>
                  <button
                    ref={desktopPronitesButtonRef}
                    type="button"
                    aria-label="Show Pronites sections"
                    aria-expanded={desktopPronitesOpen}
                    aria-controls="desktop-pronites-menu"
                    className="site-pronites-toggle"
                    onClick={() => setDesktopPronitesOpen((value) => !value)}
                  >
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-200 ${desktopPronitesOpen ? "rotate-180" : ""}`}
                      aria-hidden="true"
                    />
                  </button>
                  </div>

                  <div id="desktop-pronites-menu" hidden={!desktopPronitesOpen} className="site-pronites-dropdown absolute left-1/2 top-full w-[23rem] -translate-x-1/2 pt-3">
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
                              onClick={() => setDesktopPronitesOpen(false)}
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
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-site-menu"
            onPointerDown={() => { keyboardMenuActivationRef.current = false; }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") keyboardMenuActivationRef.current = true;
            }}
            onClick={() => {
              setMenuInstant(keyboardMenuActivationRef.current);
              if (keyboardMenuActivationRef.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPronitesOpen(false);
              keyboardMenuActivationRef.current = false;
              setOpen(!open);
            }}
            className="site-menu-trigger inline-flex items-center justify-center text-foreground transition-transform duration-300 active:scale-95 xl:hidden"
          >
            <span className="site-menu-trigger-label">{open ? "Close" : "Menu"}</span>
            <span className="site-menu-trigger-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                <line className="site-menu-icon-line" x1="4" y1="6" x2="20" y2="6" />
                <line className="site-menu-icon-line" x1="4" y1="12" x2="20" y2="12" />
                <line className="site-menu-icon-line" x1="4" y1="18" x2="20" y2="18" />
              </svg>
            </span>
          </button>
        </div>
      </nav>

      <button type="button" tabIndex={-1} aria-hidden="true" inert={!open} className="site-menu-backdrop" onClick={closeMobileMenu} />

      <div
        ref={mobileMenuRef}
        id="mobile-site-menu"
        role="navigation"
        aria-label="Festival guide"
        aria-hidden={!open}
        inert={!open}
        onTransitionEnd={(event) => {
          if (!open && event.target === event.currentTarget && event.propertyName === "transform") setPronitesOpen(false);
        }}
        className={`site-mobile-menu xl:hidden ${open ? "is-open" : "is-closed"}`}
      >
        <div className="site-mobile-menu-heading">
          <div>
            <p>CEREBREXIA 2026</p>
            <span>Festival guide</span>
          </div>
          <span className="site-mobile-menu-date">
            <CalendarDays aria-hidden="true" />
            18–20 Dec
          </span>
        </div>
        <div className="site-menu-layout">
          <ul className="site-mobile-menu-list">
            {primaryNavLinks.map((link, index) => (
              <li key={link.to} className="site-mobile-menu-item">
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
                        <span className="site-mobile-nav-mask"><span className="site-mobile-nav-label">{link.label}</span></span>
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
                    <span className="site-mobile-nav-mask"><span className="site-mobile-nav-label">{link.label}</span></span>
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
              className="site-mobile-utilities"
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
                    className={`site-mobile-utility animate-menu-row ${isPass ? "site-mobile-utility-pass" : ""} ${isPartner ? "site-mobile-utility-partner" : ""}`}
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
        </div>
      </div>
    </header>
  );
}
