import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Pause, Play } from "lucide-react";

import partyAvatar from "@/assets/cerebrexia-avatar-royal.png";
import partyAvatarLarge from "@/assets/cerebrexia-avatar-royal-1024.png";
import partyAvatarMedium from "@/assets/cerebrexia-avatar-royal-768.png";
import partyAvatarSmall from "@/assets/cerebrexia-avatar-royal-384.png";
import closedEyesAvatar from "@/assets/cerebrexia-avatar-eyes-closed.png";
import closedEyesAvatarMedium from "@/assets/cerebrexia-avatar-eyes-closed-768.png";
import closedEyesAvatarSmall from "@/assets/cerebrexia-avatar-eyes-closed-384.png";
import { GuardianScene } from "@/components/motion/GuardianScene";
import { AvatarAwakening } from "@/components/motion/AvatarAwakening";
import "@/components/motion/festival-cinematics.css";
import "@/components/motion/royal-home.css";
import "@/components/motion/guardian-awakening.css";

import { Countdown } from "@/components/site/Countdown";
import { additionalCtas, fest, heroActivities } from "@/data/festData";

export function Hero() {
  const [active, setActive] = useState(false);
  const [motionPaused, setMotionPaused] = useState(false);
  const [artLoaded, setArtLoaded] = useState(false);
  const [artSource, setArtSource] = useState("");
  const [awakened, setAwakened] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const emblemStageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const images = Array.from(
      emblemStageRef.current?.querySelectorAll<HTMLImageElement>(".hero-avatar-frame") ?? [],
    );
    if (!images.length) return;
    const markLoaded = () => {
      if (images.every((image) => image.complete && image.naturalWidth > 0)) {
        setArtSource(
          images.find((image) => image.classList.contains("hero-avatar-open"))?.currentSrc ?? "",
        );
        setArtLoaded(true);
      }
    };
    markLoaded();
    images.forEach((image) => image.addEventListener("load", markLoaded));
    return () => images.forEach((image) => image.removeEventListener("load", markLoaded));
  }, []);

  useEffect(() => {
    if (!active || !artLoaded || awakened) return;
    let timer = 0;
    const startAfterEntrance = () => {
      if (document.querySelector(".site-preloader")) return;
      observer.disconnect();
      timer = window.setTimeout(() => setAwakened(true), 120);
    };
    const observer = new MutationObserver(startAfterEntrance);
    observer.observe(document.body, { childList: true, subtree: true });
    startAfterEntrance();
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [active, artLoaded, awakened]);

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

  return (
    <section
      ref={heroRef}
      id="hero"
      data-motion={active && !motionPaused ? "active" : "paused"}
      data-motion-paused={motionPaused}
      data-awakened={awakened ? "true" : "false"}
      className="hero-gothic hero-cinematic hero-guardian royal-hero relative flex min-h-[100svh] flex-col justify-center gap-6 overflow-hidden bg-background pb-36 pt-24 sm:gap-8 sm:pb-24"
    >
      <GuardianScene heroRef={heroRef} stageRef={emblemStageRef} paused={motionPaused} />

      <div className="royal-hero-masthead relative z-10 flex flex-col items-center px-5 text-center animate-fade-up">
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
          {fest.name}
        </h1>
      </div>

      <div className="royal-hero-grid guardian-content relative z-10 mx-auto w-full max-w-7xl px-4">
        <div className="royal-hero-portrait">
          <div
            ref={emblemStageRef}
            className={`hero-emblem-stage is-static-art relative flex shrink-0 items-center justify-center ${artLoaded ? "is-art-loaded" : ""}`}
          >
            <div className="hero-guardian-art">
              <span className="guardian-awakening-halo" aria-hidden="true" />
              <div className="royal-avatar-float">
                <img
                  src={closedEyesAvatar}
                  srcSet={`${closedEyesAvatarSmall} 384w, ${closedEyesAvatarMedium} 768w, ${closedEyesAvatar} 1254w`}
                  sizes="(max-width: 767px) 75vw, (max-width: 1280px) 44vw, 576px"
                  alt=""
                  width={1254}
                  height={1254}
                  decoding="async"
                  aria-hidden="true"
                  className="hero-emblem-poster hero-avatar-frame hero-avatar-closed absolute inset-0 h-full w-full object-contain"
                />
                <img
                  src={partyAvatar}
                  srcSet={`${partyAvatarSmall} 384w, ${partyAvatarMedium} 768w, ${partyAvatarLarge} 1024w, ${partyAvatar} 1254w`}
                  sizes="(max-width: 767px) 75vw, (max-width: 1280px) 44vw, 576px"
                  alt="CEREBREXIA crowned-brain avatar"
                  width={1254}
                  height={1254}
                  fetchPriority="high"
                  decoding="async"
                  className="hero-emblem-poster hero-avatar-frame hero-avatar-open absolute inset-0 h-full w-full object-contain"
                />
                {artSource && <AvatarAwakening source={artSource} />}
              </div>
            </div>
          </div>
        </div>

        <div className="royal-hero-copy">
          <h2 className="hero-story-heading">{fest.hero.heading}</h2>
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
              <ArrowUpRight aria-hidden="true" />
            </Link>
            <Link
              to={fest.hero.secondaryCta.to}
              className="royal-hero-action royal-hero-action-secondary"
            >
              <span className="royal-hero-action-copy">
                <strong>{fest.hero.secondaryCta.label}</strong>
              </span>
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className="royal-hero-decision">
          <p className="hero-edition-label">The next chapter</p>
          <p className="hero-edition-date">
            18—20 <span>December 2026</span>
          </p>
          <div className="royal-hero-countdown mt-8 w-full max-w-4xl">
            <Countdown />
          </div>
          <button
            type="button"
            className="hero-motion-control"
            onClick={() => setMotionPaused((paused) => !paused)}
            aria-pressed={motionPaused}
            aria-label={motionPaused ? "Play homepage animations" : "Pause homepage animations"}
          >
            {motionPaused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
            {motionPaused ? "Play animation" : "Pause animation"}
          </button>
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
