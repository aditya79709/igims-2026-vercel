import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight } from "lucide-react";

import { GuardianScene } from "@/components/motion/GuardianScene";
import { RoyalAvatar } from "@/components/motion/RoyalAvatar";
import type { OpeningPhase } from "@/components/motion/opening-timeline";
import "@/components/motion/festival-cinematics.css";
import "@/components/motion/royal-home.css";
import "@/components/motion/guardian-awakening.css";

import { Countdown } from "@/components/site/Countdown";
import { additionalCtas, fest, heroActivities } from "@/data/festData";
import { useReducedDecorativeMotion } from "@/hooks/use-decorative-motion";

export function Hero({ openingPhase = "ready", immersive = false }: { openingPhase?: OpeningPhase; immersive?: boolean }) {
  const reduceMotion = useReducedDecorativeMotion();
  const [active, setActive] = useState(false);
  const [overlayOpen, setOverlayOpen] = useState(true);
  const [artLoaded, setArtLoaded] = useState(false);
  const [awakened, setAwakened] = useState(false);
  const [stormSource, setStormSource] = useState(false);
  const [stormPlaying, setStormPlaying] = useState(false);
  const stormVideoRef = useRef<HTMLVideoElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const emblemStageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const sync = () => {
      frame = 0;
      setOverlayOpen(
        Boolean(
          document.querySelector(
            '.site-preloader, .site-mobile-menu.is-open, [role="dialog"][data-state="open"], dialog[open]',
          ),
        ),
      );
    };
    const observer = new MutationObserver(() => {
      if (!frame) frame = requestAnimationFrame(sync);
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "open", "data-state"],
    });
    sync();
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, []);

  useEffect(() => {
    const images = Array.from(
      emblemStageRef.current?.querySelectorAll<HTMLImageElement>(".hero-avatar-frame") ?? [],
    );
    if (!images.length) return;
    const markLoaded = () => {
      if (images.every((image) => image.complete && image.naturalWidth > 0)) {
        setArtLoaded(true);
      }
    };
    markLoaded();
    images.forEach((image) => image.addEventListener("load", markLoaded));
    return () => images.forEach((image) => image.removeEventListener("load", markLoaded));
  }, []);

  useEffect(() => {
    if (active && artLoaded && !awakened && openingPhase === "ready") setAwakened(true);
  }, [active, artLoaded, awakened, openingPhase]);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    let inView = false;
    const sync = () => setActive(inView && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        sync();
      },
      { threshold: 0.15 },
    );
    observer.observe(hero);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  useEffect(() => {
    if (!immersive) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const sync = () => {
      const run = active && !overlayOpen && openingPhase === "ready" && !document.hidden && !reduceMotion && !reduced.matches && !connection?.saveData;
      const video = stormVideoRef.current;
      if (active && openingPhase !== "pending" && !reduceMotion && !reduced.matches && !connection?.saveData && !stormSource)
        setStormSource(true);
      if (!run) video?.pause();
      else if (!stormSource) setStormSource(true);
      else void video?.play().catch(() => { /* The poster remains if autoplay is unavailable. */ });
    };
    reduced.addEventListener("change", sync);
    sync();
    return () => {
      reduced.removeEventListener("change", sync);
      stormVideoRef.current?.pause();
    };
  }, [active, overlayOpen, openingPhase, immersive, stormSource, reduceMotion]);

  return (
    <section
      ref={heroRef}
      id="hero"
      data-opening-phase={openingPhase}
      data-motion={active && !reduceMotion && !overlayOpen && openingPhase === "ready" ? "active" : "paused"}
      data-awakened={awakened ? "true" : "false"}
      className="hero-gothic hero-cinematic hero-guardian royal-hero relative flex min-h-[100svh] flex-col justify-center gap-6 overflow-hidden bg-background pb-36 pt-24 sm:gap-8 sm:pb-24"
    >
      {immersive && (
        <div className="edition-stage-backdrop" aria-hidden="true" data-video-ready={stormPlaying}>
          <img className="edition-stage-photo" src="/media/storm-clouds-poster.webp" width={1440} height={810} alt="" decoding="async" />
          <video
            ref={stormVideoRef}
            className="edition-storm-video"
            src={stormSource ? "/media/storm-clouds-loop.mp4" : undefined}
            muted loop playsInline preload={stormSource ? "auto" : "none"} disablePictureInPicture
            onPlaying={() => setStormPlaying(true)}
            onError={() => setStormPlaying(false)}
            tabIndex={-1}
          />
          <div className="edition-stage-scrim" />
        </div>
      )}
      <GuardianScene
        heroRef={heroRef}
        stageRef={emblemStageRef}
        paused={openingPhase !== "ready" || overlayOpen || reduceMotion}
      />

      <div className="royal-hero-masthead relative z-10 flex flex-col items-center px-5 text-center">
        <p className="guardian-institution text-[0.6rem] font-medium uppercase tracking-[0.5em] text-accent">
          {fest.institution} presents
        </p>
        <p className="guardian-dateline mt-4 border border-primary/50 px-5 py-2 text-[0.58rem] uppercase tracking-[0.34em] text-primary">
          {fest.dateDisplay}
        </p>
        <h1
          className="hero-guardian-heading wordmark"
          aria-label={fest.name}
          data-wordmark={fest.name}
        >
          {immersive ? Array.from(fest.name).map((letter, index) => (
            <span
              key={`${letter}-${index}`}
              className="hero-wordmark-letter"
              data-letter={letter}
              aria-hidden="true"
              style={{ "--letter-index": index } as CSSProperties}
            >
              {letter}
            </span>
          )) : fest.name}
        </h1>
      </div>

      <div className="royal-hero-grid guardian-content relative z-10 mx-auto w-full max-w-7xl px-4">
        <div className="royal-hero-portrait">
          {immersive && (
            <div className="edition-storm-bolts" aria-hidden="true">
              <svg className="edition-storm-bolt edition-storm-bolt-left" viewBox="0 0 160 440" fill="none">
                <path d="m66 0 4 15-3 8 8 6-1 12 8 5-12 17 2 8-8 6 5 9-2 7 11 11-4 9 7 14-2 7 9 12-5 12 9 7-4 8 9 10-1 10 8 9-6 13 4 9-8 10 6 14-2 8 10 10-5 13 9 13-4 10 6 7-7 13 5 11-3 9 10 12-3 10 8 12-2 8 9 8-5 11 5 13-3 7 12 15-4 12 8 9-2 9 10 16 M79 127l-14 6-4 8-13 3 3 11-7 9 2 12-10 6-5 10-14 8 M97 249l-13 7-6 12-10 3 4 12-5 10-11 7-2 10-7 6 M69 77l-13 4-3 8-12 4-4 10-12 5" />
              </svg>
              <svg className="edition-storm-bolt edition-storm-bolt-right" viewBox="0 0 160 440" fill="none">
                <path d="m110 0-6 13-8 6 1 9-9 7 5 11-1 10 7 10-8 12-2 9-10 7 5 9-1 10 7 10-9 13-3 10-10 7 5 12-2 8 7 10-5 9 4 10-10 11-2 9-8 8 5 12-2 9 8 12-9 10-2 10-10 9 5 10-3 11 7 10-8 11-1 10-11 11 6 10-2 9 7 12-8 10-3 13-8 7 2 12-5 11-3 12 M80 95l15 5 5 8 14 3-2 10 7 8 1 9 12 6 8 12 M57 219l15 5 7 9 12 4-3 10 4 9-6 9 10 7 3 11 13 12 M40 283l-12 5-2 7-11 5 7 8-2 12" />
              </svg>
            </div>
          )}
          <div
            ref={emblemStageRef}
            className={`hero-emblem-stage is-static-art relative flex shrink-0 items-center justify-center ${artLoaded ? "is-art-loaded" : ""}`}
          >
            <div className="hero-guardian-art">
              <RoyalAvatar
                enabled={openingPhase !== "pending" && !reduceMotion}
                paused={openingPhase !== "ready" || overlayOpen || !active || !awakened || reduceMotion}
                onArtLoad={() => setArtLoaded(true)}
              />
            </div>
          </div>
        </div>

        <div className="royal-hero-copy">
          <p className="edition-hero-eyebrow">The annual festival of IGIMS Patna</p>
          <h2 className="hero-story-heading">Where talent<br />takes the stage.</h2>
          <p className="hero-activity-line">
            <span className="hero-activity-prefix">Three days of</span>
            <span className="hero-activity-words" aria-hidden="true">
              {heroActivities.map((activity, index) => (
                <span
                  key={activity}
                  className="hero-activity-word"
                  style={{ "--activity-index": index } as CSSProperties}
                >
                  {activity}
                </span>
              ))}
            </span>
            <span className="sr-only">{heroActivities.join(", ")}.</span>
          </p>
          <p className="royal-hero-description mt-3 max-w-2xl text-[0.8rem] leading-relaxed text-muted-foreground sm:text-sm">
            {fest.hero.subheading}
          </p>
          <div className="royal-hero-actions flex w-full flex-col items-stretch gap-3">
            <Link
              to={fest.hero.primaryCta.to}
              className="royal-hero-action royal-hero-action-primary hero-primary-cta"
            >
              <span className="royal-hero-action-copy">
                <strong>{fest.hero.primaryCta.label}</strong>
              </span>
              <span className="hero-action-icon"><ArrowUpRight aria-hidden="true" /></span>
            </Link>
            <Link
              to={fest.hero.secondaryCta.to}
              className="royal-hero-action royal-hero-action-secondary"
            >
              <span className="royal-hero-action-copy">
                <strong>{fest.hero.secondaryCta.label}</strong>
              </span>
              <span className="hero-action-icon"><ArrowRight aria-hidden="true" /></span>
            </Link>
          </div>
        </div>
        <div className={`royal-hero-decision${immersive ? " edition-date-panel" : ""}`}>
          {immersive ? (
            <div className="edition-festival-date">
              <p className="edition-date-caption">Save the dates</p>
              <p className="edition-date-range" aria-label="December 18 to 20, 2026">
                <time dateTime="2026-12-18">18</time>
                <span aria-hidden="true">—</span>
                <time dateTime="2026-12-20">20</time>
              </p>
              <p className="edition-date-month">December <span>2026</span></p>
              <p className="edition-hero-location">
                <span>IGIMS, Sheikhpura</span><span aria-hidden="true"> · </span><span>Patna, Bihar</span>
              </p>
            </div>
          ) : (
            <>
              <p className="hero-edition-label">Save the dates</p>
              <p className="hero-edition-date">18—20 <span>December 2026</span></p>
            </>
          )}
          <div className="royal-hero-countdown mt-8 w-full max-w-4xl">
            <Countdown />
          </div>
          {!immersive && <p className="edition-hero-location">IGIMS, Sheikhpura<br />Patna, Bihar</p>}
        </div>
      </div>


      <nav className="hero-practical-links" aria-label="Plan your festival">
        <span>Plan your festival</span>
        {additionalCtas.map((cta) => (
          <Link key={cta.to} to={cta.to}>
            {cta.label}
            <ArrowUpRight aria-hidden="true" />
          </Link>
        ))}
      </nav>
    </section>
  );
}
