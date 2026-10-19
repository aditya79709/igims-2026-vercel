import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import type { OpeningPhase } from "@/components/motion/opening-timeline";

import { Navbar } from "@/components/site/Navbar";
import { Preloader } from "@/components/site/Preloader";
import { Hero } from "@/components/site/Hero";
import { About } from "@/components/site/About";
import { DirectorMessage } from "@/components/site/DirectorMessage";
import { Stats } from "@/components/site/Stats";
import { Pillars } from "@/components/site/Pillars";
import { EventsPreview } from "@/components/site/EventsPreview";
import { FestivalPulse } from "@/components/site/FestivalPulse";

import { StickyRegisterBar } from "@/components/site/StickyRegisterBar";

import { Rewind2025 } from "@/components/site/Rewind2025";
import { Faq } from "@/components/site/Faq";
import { Contact } from "@/components/site/Contact";
import { Footer } from "@/components/site/Footer";
import { seo } from "@/data/festData";
import "@/components/site/home-premium.css";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { visual?: "original" } => ({
    visual: search.visual === "original" ? "original" : undefined,
  }),
  head: () => ({
    meta: [
      { title: seo.title },
      { name: "description", content: seo.description },
      { name: "keywords", content: seo.keywords.join(", ") },
      { property: "og:title", content: seo.title },
      { property: "og:description", content: seo.description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "/" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/" }],
  }),
  component: Index,
});

function Index() {
  const [openingPhase, setOpeningPhase] = useState<OpeningPhase>("pending");
  const { visual } = Route.useSearch();
  const immersive = visual !== "original";
  return (
    <>
      <Preloader onPhaseChange={setOpeningPhase} />
      <Navbar />
      <main className={`royal-home home-premium edition-home ${immersive ? "edition-cinematic" : ""}`}>
        {/* Beat 1 — the emblem appears */}
        <Hero openingPhase={openingPhase} immersive={immersive} />
        {import.meta.env.DEV && (
          <div className="edition-preview-compare">
            <span>Local visual trial</span>
            <a href={immersive ? "/?visual=original" : "/"}>{immersive ? "Compare previous homepage" : "Try the new visual direction"} <span aria-hidden="true">↗</span></a>
          </div>
        )}
        <nav className="home-chapter-guide" aria-label="Explore CEREBREXIA homepage">
          <div className="home-chapter-guide-inner">
            <p className="home-chapter-guide-label">Explore the festival</p>
            <a href="#pillars">
              <span>01</span>
              <strong>The programme</strong>
            </a>
            <a href="#events-preview">
              <span>02</span>
              <strong>The line-up</strong>
            </a>
            <a href="#rewind">
              <span>03</span>
              <strong>2025 rewind</strong>
            </a>
            <a href="#about">
              <span>04</span>
              <strong>Our story</strong>
            </a>
          </div>
        </nav>
        {/* Discover the programme before the proof of last year's festival. */}
        <div>
          <Pillars cinematic={immersive} />
          <EventsPreview />
          <FestivalPulse cinematic={immersive} />
          <Stats />
          <Rewind2025 />
        </div>
        {/* The institution and the full 2025 archive remain intact below. */}
        <div>
          <About />
          <DirectorMessage />
        </div>
        <div>
          <Faq />
          <Contact />
        </div>
      </main>
      <Footer immersive />
      <StickyRegisterBar />
    </>
  );
}
