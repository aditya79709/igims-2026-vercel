import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDown,
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Expand,
  Images,
  MapPin,
  X,
} from "lucide-react";

import { archive2025, archive2025Artists, archive2025Shots } from "@/data/archive2025";
import { useReducedDecorativeMotion } from "@/hooks/use-decorative-motion";

const CURATED_FRAME_INDEXES = [2, 22, 3, 17, 7, 16, 30, 33, 38, 10] as const;
const ATMOSPHERE_FRAME_INDEXES = [22, 2, 21] as const;
const LINEUP_CONTEXT_FRAME_INDEXES = [1, 22, 13, 14] as const;
const CAMPUS_MOMENT_INDEXES = [22, 16, 7, 30, 38, 2] as const;

type ArchiveFrame = (typeof archive2025Shots)[number];

type IndexedFrame = {
  frame: ArchiveFrame;
  index: number;
};

function indexedFrame(index: number): IndexedFrame {
  return { frame: archive2025Shots[index], index };
}

export function Rewind2025() {
  const reduceMotion = useReducedDecorativeMotion();
  const [expanded, setExpanded] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [filmActive, setFilmActive] = useState(false);
  const [loadedFrame, setLoadedFrame] = useState<number | null>(null);
  const [failedFrame, setFailedFrame] = useState<number | null>(null);
  const lightboxOpen = lightbox !== null;
  const sectionRef = useRef<HTMLElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const touchStartX = useRef<number | null>(null);

  const featuredArtist =
    archive2025Artists.find((artist) => artist.featured) ?? archive2025Artists[0];
  const supportingArtists = archive2025Artists.filter(
    (artist) => artist.name !== featuredArtist.name,
  );
  const visibleFrames: IndexedFrame[] = expanded
    ? archive2025Shots.map((frame, index) => ({ frame, index }))
    : CURATED_FRAME_INDEXES.map(indexedFrame);

  const openLightbox = useCallback((index: number) => {
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    setLightbox(index);
  }, []);
  const close = useCallback(() => setLightbox(null), []);
  const step = useCallback(
    (direction: number) =>
      setLightbox((index) =>
        index === null
          ? index
          : (index + direction + archive2025Shots.length) % archive2025Shots.length,
      ),
    [],
  );

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotionPreference = () => {
      if (reducedMotion.matches || reduceMotion) setFilmActive(false);
    };
    updateMotionPreference();
    reducedMotion.addEventListener("change", updateMotionPreference);

    if (reduceMotion || reducedMotion.matches || !("IntersectionObserver" in window)) {
      if (!reduceMotion && !reducedMotion.matches) setFilmActive(true);
      return () => reducedMotion.removeEventListener("change", updateMotionPreference);
    }

    const observer = new IntersectionObserver(([entry]) => setFilmActive(entry.isIntersecting), {
      rootMargin: "240px 0px",
      threshold: 0.01,
    });
    observer.observe(section);

    return () => {
      observer.disconnect();
      reducedMotion.removeEventListener("change", updateMotionPreference);
    };
  }, [reduceMotion]);

  useEffect(() => {
    if (!lightboxOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);

      if (event.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
          ),
        );
        const first = focusable[0];
        const last = focusable.at(-1);
        if (!first || !last) return;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    const frame = window.requestAnimationFrame(() => closeButtonRef.current?.focus());

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
      returnFocusRef.current?.focus();
    };
  }, [lightboxOpen, close, step]);

  return (
    <section
      ref={sectionRef}
      id="rewind"
      data-film-active={filmActive ? "true" : "false"}
      className="home-section home-rewind-section defer-paint relative isolate overflow-hidden bg-[#050507]"
    >
      <div className="rewind-opening">
        <div className="rewind-atmosphere" aria-hidden="true">
          {ATMOSPHERE_FRAME_INDEXES.map((index, order) => (
            <img
              key={archive2025Shots[index].url}
              src={archive2025Shots[index].url}
              alt=""
              loading="lazy"
              decoding="async"
              width={1280}
              height={1600}
              className={`rewind-atmosphere-frame rewind-atmosphere-frame-${order + 1}`}
            />
          ))}
          <span className="rewind-atmosphere-colour" />
          <span className="rewind-atmosphere-vignette" />
          <span className="rewind-film-grain" />
        </div>

        <div className="rewind-opening-inner mx-auto flex min-h-[86svh] max-w-7xl items-end px-5 pb-16 pt-32 sm:pb-20 lg:pb-24">
          <div className="relative z-10 w-full">
            <div className="rewind-opening-grid">
              <div>
                <p className="rewind-kicker">Last year at IGIMS</p>
                <h2 className="rewind-title">
                  CEREBREXIA
                  <span>Rewind 2025</span>
                </h2>
              </div>
              <div className="rewind-opening-copy">
                <p>
                  Return to the performances, people and shared campus energy preserved from the
                  2025 edition—before the next chapter begins.
                </p>
                <div className="rewind-opening-date">
                  <CalendarDays aria-hidden="true" />
                  <span>{archive2025.dates}</span>
                </div>
              </div>
            </div>

            <dl className="rewind-facts">
              <div>
                <dt>Original archive</dt>
                <dd>{archive2025.archiveFrames} verified frames</dd>
              </div>
              <div>
                <dt>Documented lineup</dt>
                <dd>{archive2025.documentedActs} acts</dd>
              </div>
              <div>
                <dt>Edition</dt>
                <dd>{archive2025.festivalDays} festival days</dd>
              </div>
              <span className="rewind-scroll-cue" aria-hidden="true">
                <ArrowDown />
              </span>
            </dl>
          </div>
        </div>
      </div>

      <details className="rewind-story-details">
        <summary className="rewind-story-summary">
          <span>
            <span className="rewind-story-summary-kicker">The complete original archive</span>
            <strong>Explore the full 2025 story</strong>
            <small>Headliner, documented line-up, campus moments and all 40 frames</small>
          </span>
          <ArrowDown aria-hidden="true" />
        </summary>
        <div className="rewind-story-content">
          <div className="rewind-headliner-shell mx-auto max-w-7xl px-5 pb-14 pt-24 sm:pb-16 sm:pt-28 lg:pb-20 lg:pt-36">
            <div className="rewind-chapter-heading">
              <div>
                <p className="rewind-kicker">The final night · 01</p>
                <h3 className="rewind-chapter-title">A voice across the whole campus</h3>
              </div>
              <p>
                The leading performance photograph from the original CEREBREXIA 2025 archive—kept
                full-scale, uncrowded and unmistakably central to the story.
              </p>
            </div>

            <article className="rewind-headliner mt-12">
              <figure className="rewind-headliner-media home-archive-headliner">
                <img
                  src={featuredArtist.image}
                  alt={featuredArtist.imageAlt}
                  loading="lazy"
                  decoding="async"
                  width={1300}
                  height={1816}
                />
                <span className="rewind-headliner-image-wash" />
                <figcaption>
                  <span>{featuredArtist.imageLabel}</span>
                  <span>Frame 04 / 40</span>
                </figcaption>
              </figure>

              <div className="rewind-headliner-copy">
                <p className="rewind-index" aria-hidden="true">
                  01
                </p>
                <div>
                  <p className="rewind-billing">{featuredArtist.billing}</p>
                  <h4>{featuredArtist.name}</h4>
                  <p className="rewind-role">{featuredArtist.role}</p>
                  <p className="rewind-description">{featuredArtist.description}</p>
                  <div className="rewind-venue-note">
                    <MapPin aria-hidden="true" />
                    <span>IGIMS Patna · CEREBREXIA 2025</span>
                  </div>
                </div>
                <figure id="rewind-secondary-performance" className="rewind-headliner-detail">
                  <img
                    src={archive2025Shots[21].url}
                    alt="Sonu Nigam performing under stage lights at CEREBREXIA 2025"
                    loading="lazy"
                    decoding="async"
                    width={1080}
                    height={1350}
                  />
                  <figcaption>Another view from the original performance archive</figcaption>
                </figure>
              </div>
            </article>
          </div>

          <div className="rewind-lineup-shell pb-20 pt-14 sm:pb-24 sm:pt-16 lg:pb-28 lg:pt-20">
            <div className="mx-auto max-w-7xl px-5">
              <div className="rewind-chapter-heading">
                <div>
                  <p className="rewind-kicker">The documented lineup</p>
                  <h3 className="rewind-chapter-title">More names in the 2025 story</h3>
                </div>
                <p>
                  The archive confirms five acts across playback music, comedy, live band
                  performance and a DJ set. Context photographs are labelled as stage or crowd
                  moments—not artist portraits.
                </p>
              </div>

              <div className="rewind-lineup mt-16">
                {supportingArtists.map((artist, index) => {
                  const contextFrame = archive2025Shots[LINEUP_CONTEXT_FRAME_INDEXES[index]];
                  const contextLabel =
                    index === 1 ? "Original 2025 crowd archive" : artist.imageLabel;
                  return (
                    <article key={artist.name} className="rewind-lineup-entry home-reveal-item">
                      <figure className="rewind-lineup-media">
                        <img
                          src={contextFrame.url}
                          alt={contextFrame.alt}
                          loading="lazy"
                          decoding="async"
                          width={1080}
                          height={1350}
                        />
                        <figcaption>{contextLabel} · context frame</figcaption>
                      </figure>
                      <div className="rewind-lineup-copy">
                        <span className="rewind-lineup-number" aria-hidden="true">
                          0{index + 2}
                        </span>
                        <p className="rewind-billing">{artist.billing}</p>
                        <h4>{artist.name}</h4>
                        <p className="rewind-role">{artist.role}</p>
                        <p className="rewind-description">{artist.description}</p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="rewind-moments-shell mx-auto max-w-[96rem] px-5 pb-20 pt-14 sm:pb-24 sm:pt-16 lg:pb-28 lg:pt-20">
            <div className="rewind-chapter-heading mx-auto max-w-7xl">
              <div>
                <p className="rewind-kicker">Crowd &amp; campus</p>
                <h3 className="rewind-chapter-title">The energy beyond one stage</h3>
              </div>
              <p>
                Music, cultural performance and competition lived side by side across IGIMS. These
                are original archive moments, preserved without invented captions or attendance
                claims.
              </p>
            </div>

            <div className="rewind-moments mt-16">
              {CAMPUS_MOMENT_INDEXES.map((frameIndex, index) => {
                const frame = archive2025Shots[frameIndex];
                return (
                  <figure key={frame.url} className={`rewind-moment rewind-moment-${index + 1}`}>
                    <button
                      type="button"
                      onClick={() => openLightbox(frameIndex)}
                      aria-label={`Open archive frame ${frameIndex + 1}`}
                    >
                      <img
                        src={frame.url}
                        alt={frame.alt}
                        loading="lazy"
                        decoding="async"
                        width={1080}
                        height={1350}
                      />
                      <span className="rewind-moment-shade" />
                      <span className="rewind-moment-label">
                        Frame {String(frameIndex + 1).padStart(2, "0")}
                      </span>
                      <Expand className="rewind-moment-expand" aria-hidden="true" />
                    </button>
                  </figure>
                );
              })}
            </div>
          </div>

          <div className="rewind-gallery-shell mx-auto max-w-7xl px-5 pb-20 pt-14 sm:pb-24 sm:pt-16 lg:pb-28 lg:pt-20">
            <div className="rewind-chapter-heading">
              <div>
                <p className="rewind-kicker">The contact sheet</p>
                <h3 className="rewind-chapter-title">Forty frames, one living record</h3>
              </div>
              <p>
                Start with the strongest editorial selection, or open the complete verified archive.
                Every image can be viewed full screen and navigated by keyboard or touch.
              </p>
            </div>

            <div className={`rewind-contact-sheet mt-14 ${expanded ? "is-expanded" : ""}`}>
              {visibleFrames.map(({ frame, index }, order) => (
                <figure
                  key={frame.url}
                  className={`rewind-contact-frame rewind-contact-frame-${order + 1}`}
                >
                  <button
                    type="button"
                    onClick={() => openLightbox(index)}
                    aria-label={`Open archive frame ${index + 1}`}
                  >
                    <img
                      src={frame.url}
                      alt={frame.alt}
                      loading="lazy"
                      decoding="async"
                      width={1080}
                      height={1350}
                    />
                    <span className="rewind-contact-shade" />
                    <span className="rewind-contact-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <Expand aria-hidden="true" />
                  </button>
                </figure>
              ))}
            </div>

            <div className="rewind-gallery-action">
              <button type="button" onClick={() => setExpanded((value) => !value)}>
                <Images aria-hidden="true" />
                <span>
                  {expanded
                    ? "Return to the curated edit"
                    : `Explore all ${archive2025Shots.length} archive frames`}
                </span>
                <ArrowRight aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="rewind-finale">
            <img
              src={archive2025Shots[1].url}
              alt="CEREBREXIA 2025 finale lights over the IGIMS stage"
              loading="lazy"
              decoding="async"
              width={1080}
              height={1349}
            />
            <span className="rewind-finale-shade" />
            <div className="rewind-finale-copy mx-auto max-w-7xl px-5">
              <p>26–30 November 2025 · IGIMS Patna</p>
              <h3>Five days. Countless moments. One edition that still echoes.</h3>
            </div>
          </div>
        </div>
      </details>

      {lightbox !== null &&
        createPortal(
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="rewind-lightbox-title"
            className="rewind-lightbox"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) close();
            }}
            onTouchStart={(event) => {
              touchStartX.current = event.changedTouches[0]?.clientX ?? null;
            }}
            onTouchEnd={(event) => {
              const start = touchStartX.current;
              const end = event.changedTouches[0]?.clientX;
              touchStartX.current = null;
              if (start === null || end === undefined || Math.abs(start - end) < 48) return;
              step(start > end ? 1 : -1);
            }}
          >
            <h2 id="rewind-lightbox-title" className="sr-only">
              CEREBREXIA 2025 archive viewer
            </h2>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={close}
              aria-label="Close photo viewer"
              className="rewind-lightbox-close"
            >
              <X />
            </button>

            <button
              type="button"
              aria-label="Previous archive photo"
              onClick={() => step(-1)}
              className="rewind-lightbox-previous"
            >
              <ChevronLeft />
            </button>

            <figure>
              <div className="rewind-lightbox-image" aria-busy={loadedFrame !== lightbox && failedFrame !== lightbox}>
                <img
                  key={lightbox}
                  src={archive2025Shots[lightbox].url}
                  alt={archive2025Shots[lightbox].alt}
                  decoding="async"
                  onLoad={() => { setLoadedFrame(lightbox); setFailedFrame(null); }}
                  onError={() => setFailedFrame(lightbox)}
                />
                {loadedFrame !== lightbox && failedFrame !== lightbox && <p className="rewind-lightbox-status" role="status">Loading photograph…</p>}
                {failedFrame === lightbox && (
                  <div className="rewind-lightbox-status" role="status">
                    <p>This photograph could not load.</p>
                    <button type="button" onClick={() => step(1)}>Try the next photograph <ChevronRight size={16} aria-hidden="true" /></button>
                  </div>
                )}
              </div>
              <figcaption aria-live="polite" aria-atomic="true">
                <span>CEREBREXIA 2025 · original archive</span>
                <span>
                  {String(lightbox + 1).padStart(2, "0")} / {archive2025Shots.length}
                </span>
              </figcaption>
            </figure>

            <button
              type="button"
              aria-label="Next archive photo"
              onClick={() => step(1)}
              className="rewind-lightbox-next"
            >
              <ChevronRight />
            </button>
          </div>,
          document.body,
        )}
    </section>
  );
}
