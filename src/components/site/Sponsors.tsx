import { useCallback, useState, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeIndianRupee,
  Building2,
  CalendarDays,
  CheckCircle2,
  CircleDot,
  ExternalLink,
  FileText,
  GraduationCap,
  HeartPulse,
  Images,
  Mail,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  UsersRound,
} from "lucide-react";

import { SponsorTurnstile } from "@/components/security/SponsorTurnstile";
import { LoadingOrb } from "@/components/ui/loading-orb";
import { contact } from "@/data/festData";
import { programmeImage } from "@/lib/programme-imagery";
import { documentedVisibility, partnershipArchive, partnershipProof } from "@/data/partnerEvidence";
import { confirmed2026Partners } from "@/data/partnerData";
import {
  sponsorBudgetRanges,
  sponsorInterests,
  submitSponsorInquiry,
} from "@/lib/sponsor.functions";

const interestLabels: Record<(typeof sponsorInterests)[number], string> = {
  title: "Title partnership",
  event: "Event or programme partnership",
  hospitality: "Hospitality partnership",
  media: "Media partnership",
  community: "Community partnership",
  other: "Another collaboration",
};

const partnerStage = programmeImage("archive-crowd");

const budgetLabels: Record<(typeof sponsorBudgetRanges)[number], string> = {
  "under-50000": "Under ₹50,000",
  "50000-100000": "₹50,000–₹1,00,000",
  "100000-250000": "₹1,00,000–₹2,50,000",
  "250000-plus": "₹2,50,000+",
  discuss: "Prefer to discuss",
};

const whyCerebrexia = [
  {
    icon: HeartPulse,
    title: "Medicine meets culture",
    copy: "A medical-institute setting where academic life, performance, creativity and campus culture share one programme.",
  },
  {
    icon: GraduationCap,
    title: "Student-led attention",
    copy: "Partnership ideas are designed around meaningful interaction with a focused medical-student community.",
  },
  {
    icon: Trophy,
    title: "Multiple programme worlds",
    copy: "Academic, cultural, literary and sporting moments create distinct, context-aware ways to participate.",
  },
  {
    icon: UsersRound,
    title: "On-ground and digital",
    copy: "Live experiences can be supported by approved digital acknowledgements and documented festival storytelling.",
  },
] as const;

const partnershipPossibilities = [
  {
    title: "Title Partnership",
    copy: "Festival-wide association shaped through a mutually approved visibility and engagement plan.",
  },
  {
    title: "Powered By Partnership",
    copy: "A prominent supporting association across selected, agreed festival touchpoints.",
  },
  {
    title: "Healthcare Partnership",
    copy: "Responsible knowledge, wellbeing or healthcare engagement aligned with the institute context.",
  },
  {
    title: "Education Partnership",
    copy: "Student-focused learning, skills, career or knowledge-session possibilities.",
  },
  {
    title: "Technology Partnership",
    copy: "Useful, demonstrable technology experiences designed for the campus environment.",
  },
  {
    title: "Hospitality Partnership",
    copy: "Approved hospitality support across guest, artist or participant-facing moments.",
  },
  {
    title: "Food & Beverage",
    copy: "Ethical sampling, curated stalls or refreshment support subject to institute approval.",
  },
  {
    title: "Merchandise Partnership",
    copy: "Co-created festival utility or merchandise with clear brand and production guidelines.",
  },
  {
    title: "Media Partnership",
    copy: "Editorial, broadcast or digital storytelling built around verified festival material.",
  },
  {
    title: "Event-Specific Partnership",
    copy: "Focused association with a relevant competition, workshop, stage or programme category.",
  },
] as const;

const partnershipJourney = [
  ["01", "Introduce", "Tell us about your organisation and the audience you want to reach."],
  ["02", "Align", "Discuss shared objectives, relevance and institutional requirements."],
  ["03", "Design", "Shape an activation around the right programme and touchpoints."],
  ["04", "Confirm", "Document deliverables, permissions and the final communication plan."],
  ["05", "Launch", "Execute the approved partnership with the organising team."],
  ["06", "Review", "Close with documented outcomes and a clear post-event conversation."],
] as const;

const inputClass =
  "mt-2 min-h-12 w-full min-w-0 rounded-xl border border-white/12 bg-black/35 px-4 text-sm text-[#f3efe8] outline-none transition placeholder:text-white/35 focus:border-[#d8b878]/65 focus:shadow-[0_0_0_3px_rgba(216,184,120,0.12)]";

export function Sponsors() {
  const coordinator = contact.coordinators.find((person) => person.name === "Raj Bhardwaj");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [challengeKey, setChallengeKey] = useState(0);
  const [submissionIntentId, setSubmissionIntentId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ tone: "success" | "error"; message: string } | null>(null);
  const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() ?? "";

  const onChallengeToken = useCallback((token: string) => setTurnstileToken(token), []);
  const onChallengeError = useCallback(
    (message: string) => setStatus({ tone: "error", message }),
    [],
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!turnstileToken || submitting) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    if (values.get("consent") !== "on") {
      setStatus({ tone: "error", message: "Please accept the enquiry privacy consent." });
      return;
    }

    const activeSubmissionIntent = submissionIntentId || crypto.randomUUID();
    if (!submissionIntentId) setSubmissionIntentId(activeSubmissionIntent);
    setSubmitting(true);
    setStatus(null);

    const objective = String(values.get("message") ?? "").trim();
    const website = String(values.get("website") ?? "").trim();
    const preferredContact = String(values.get("preferredContact") ?? "Email");
    const message = [
      `Partnership objective:\n${objective}`,
      `Organisation website: ${website || "Not supplied"}`,
      `Preferred contact: ${preferredContact}`,
      `Partnership deck requested: ${values.get("deckRequest") === "on" ? "Yes" : "No"}`,
    ].join("\n\n");

    try {
      const result = await submitSponsorInquiry({
        data: {
          organisation: String(values.get("organisation") ?? ""),
          contactName: String(values.get("contactName") ?? ""),
          workEmail: String(values.get("workEmail") ?? ""),
          phone: String(values.get("phone") ?? ""),
          interest: String(values.get("interest") ?? "title") as (typeof sponsorInterests)[number],
          budgetRange:
            (String(values.get("budgetRange") ?? "") as (typeof sponsorBudgetRanges)[number]) ||
            undefined,
          message,
          consent: true,
          turnstileToken,
          submissionIntentId: activeSubmissionIntent,
        },
      });
      setStatus({ tone: result.ok ? "success" : "error", message: result.message });
      if (result.ok) {
        form.reset();
        setSubmissionIntentId("");
      }
    } catch {
      setStatus({
        tone: "error",
        message: "The enquiry could not be submitted. Please contact us directly.",
      });
    } finally {
      setSubmitting(false);
      setTurnstileToken("");
      setChallengeKey((current) => current + 1);
    }
  }

  const whatsappNumber = coordinator?.phone.replace(/\D/g, "") ?? "916200705425";
  const whatsappMessage = encodeURIComponent(
    "Hello Raj, I would like to discuss a partnership opportunity with CEREBREXIA 2026.",
  );

  return (
    <section id="sponsors" className="partnership-page relative overflow-hidden bg-[#070606] pb-24">
      <div className="partnership-hero-shell relative mx-auto max-w-[92rem] px-3 sm:px-5 lg:px-8">
        <div className="partnership-hero relative min-h-[42rem] overflow-hidden rounded-[1.5rem] border border-white/10 sm:min-h-[48rem] sm:rounded-[2rem] lg:min-h-[51rem]">
          <figure className="edition-partner-hero-image">
          <img
            src={partnerStage.src}
            srcSet={partnerStage.srcSet}
            sizes="100vw"
            alt="The CEREBREXIA 2025 audience facing the illuminated stage at IGIMS Patna"
            decoding="async"
            width={1800}
            height={1200}
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover object-[54%_center]"
          />
            <figcaption><span>From the festival archive</span><strong>CEREBREXIA 2025 · IGIMS Patna</strong></figcaption>
          </figure>

          <div className="edition-partner-hero-copy relative z-10 flex min-h-[42rem] flex-col justify-between p-5 sm:min-h-[48rem] sm:p-9 lg:min-h-[51rem] lg:p-14">
            <div className="flex flex-wrap items-center justify-between gap-3 text-[0.58rem] font-semibold uppercase tracking-[0.22em] text-white/65">
              <span className="inline-flex items-center gap-2">
                <CircleDot size={13} className="text-[#d8b878]" /> Partnerships
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/14 bg-black/30 px-3 py-2 backdrop-blur-sm">
                CEREBREXIA 2026 · IGIMS Patna
              </span>
            </div>

            <div className="max-w-4xl pb-28 sm:pb-24 lg:pb-20">
              <p className="partnership-kicker mb-6 text-[0.62rem] font-semibold uppercase tracking-[0.28em] text-[#d8b878]">
                Medicine · Culture · Campus engagement
              </p>
              <h1
                aria-label="Partner with CEREBREXIA"
                className="max-w-4xl font-display text-[clamp(3.35rem,8.2vw,8.4rem)] leading-[0.78] tracking-[-0.035em] text-[#f3efe8]"
              >
                Partner with
                <span className="edition-partner-wordmark block text-[#d8b878]">CEREBREXIA.</span>
              </h1>
              <p className="mt-8 max-w-2xl text-sm leading-7 text-white/72 sm:text-base sm:leading-8">
                Be part of the annual festival at IGIMS Patna. Explore campus experiences,
                programme partnerships and stories that connect your organisation with a
                medical-student community.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <a
                  href={`mailto:${contact.email}?subject=CEREBREXIA%202026%20Partnership%20Deck%20Request`}
                  className="partnership-primary-action inline-flex min-h-13 items-center justify-between gap-5 rounded-full bg-[#f3efe8] px-6 text-[0.62rem] font-bold uppercase tracking-[0.17em] text-[#16090b] transition hover:bg-[#d8b878]"
                >
                  Request deck by email <FileText size={16} />
                </a>
                <a
                  href="#sponsor-enquiry"
                  className="inline-flex min-h-13 items-center justify-between gap-5 rounded-full border border-white/20 bg-black/30 px-6 text-[0.62rem] font-bold uppercase tracking-[0.17em] text-[#f3efe8] backdrop-blur-sm transition hover:border-[#d8b878]/70"
                >
                  Speak with our team <ArrowRight size={16} />
                </a>
              </div>
            </div>

            <div className="edition-partner-hero-facts absolute inset-x-5 bottom-5 grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:inset-x-9 sm:bottom-8 sm:grid-cols-3 lg:inset-x-14">
              <div className="bg-black/65 px-4 py-4 backdrop-blur-md sm:px-5">
                <span className="flex items-center gap-2 text-[0.56rem] uppercase tracking-[0.2em] text-white/45">
                  <MapPin size={13} className="text-[#d8b878]" /> Institution
                </span>
                <strong className="mt-2 block text-sm font-medium text-[#f3efe8]">
                  IGIMS Patna
                </strong>
              </div>
              <div className="hidden bg-black/65 px-5 py-4 backdrop-blur-md sm:block">
                <span className="flex items-center gap-2 text-[0.56rem] uppercase tracking-[0.2em] text-white/45">
                  <CalendarDays size={13} className="text-[#d8b878]" /> Documented edition
                </span>
                <strong className="mt-2 block text-sm font-medium text-[#f3efe8]">
                  26–30 November 2025
                </strong>
              </div>
              <div className="hidden bg-black/65 px-5 py-4 backdrop-blur-md sm:block">
                <span className="flex items-center gap-2 text-[0.56rem] uppercase tracking-[0.2em] text-white/45">
                  <Images size={13} className="text-[#d8b878]" /> Visual record
                </span>
                <strong className="mt-2 block text-sm font-medium text-[#f3efe8]">
                  Original 2025 archive
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-5">
        <nav className="edition-partner-jump" aria-label="Partnership page sections">
          <a href="#possibilities-heading">Partnership formats <ArrowRight size={15} aria-hidden="true" /></a>
          <a href="#sponsor-enquiry">Make an enquiry <ArrowRight size={15} aria-hidden="true" /></a>
          <a href="#partnership-opportunity-heading">Why partner <ArrowRight size={15} aria-hidden="true" /></a>
          <a href="#rewind-partnership-heading">Festival archive <ArrowRight size={15} aria-hidden="true" /></a>
        </nav>
        <section className="pb-24 sm:pb-32" aria-labelledby="possibilities-heading">
          <div className="grid gap-10 lg:grid-cols-[0.72fr_1.28fr] lg:gap-16">
            <header className="reveal-on-scroll lg:sticky lg:top-28 lg:self-start">
              <p className="partnership-kicker text-[0.6rem] font-semibold uppercase tracking-[0.28em] text-[#d8b878]">
                Partnership possibilities
              </p>
              <h2 id="possibilities-heading" className="mt-5 font-display text-5xl leading-[0.92] tracking-[-0.02em] text-[#f3efe8] sm:text-6xl">
                Start with the objective. Build the right format.
              </h2>
              <p className="mt-6 max-w-md text-sm leading-7 text-white/48">
                These are conversation formats, not fixed commercial promises. Scope, permissions
                and deliverables are confirmed individually.
              </p>
              <a href="#sponsor-enquiry" className="mt-6 inline-flex min-h-11 items-center gap-3 text-sm text-[#d8b878]">Discuss a partnership <ArrowRight size={16} aria-hidden="true" /></a>
            </header>
            <div className="border-t border-white/12">
              {partnershipPossibilities.map((possibility, index) => (
                <article key={possibility.title} className="partnership-possibility-row group grid gap-3 border-b border-white/10 py-6 sm:grid-cols-[3rem_0.8fr_1.2fr] sm:items-start sm:gap-6">
                  <span className="font-mono text-[0.58rem] tracking-[0.18em] text-[#d8b878]/55">{String(index + 1).padStart(2, "0")}</span>
                  <h3 className="text-xl normal-case tracking-normal text-[#f3efe8] transition group-hover:text-[#d8b878]">{possibility.title}</h3>
                  <p className="text-sm leading-6 text-white/45">{possibility.copy}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section className="py-24 sm:py-32" aria-labelledby="partnership-opportunity-heading">
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <header className="reveal-on-scroll lg:sticky lg:top-28 lg:self-start">
              <p className="partnership-kicker text-[0.6rem] font-semibold uppercase tracking-[0.28em] text-[#d8b878]">
                Why CEREBREXIA
              </p>
              <h2
                id="partnership-opportunity-heading"
                className="mt-5 max-w-xl font-display text-5xl leading-[0.92] tracking-[-0.02em] text-[#f3efe8] sm:text-6xl"
              >
                A shared stage for medicine and culture.
              </h2>
              <p className="mt-6 max-w-lg text-sm leading-7 text-white/55 sm:text-base sm:leading-8">
                CEREBREXIA brings academic life, live culture, sport and creativity together at
                IGIMS Patna. Find a programme and audience that suit your organisation.
              </p>
            </header>

            <div className="grid gap-px overflow-hidden rounded-[1.5rem] border border-white/10 bg-white/10 sm:grid-cols-2">
              {whyCerebrexia.map(({ icon: Icon, title, copy }, index) => (
                <article
                  key={title}
                  className="partnership-proof-card reveal-on-scroll relative min-h-64 bg-[#0d0a0a] p-6 sm:p-8"
                >
                  <div className="flex items-start justify-between gap-5">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#d8b878]/25 bg-[#d8b878]/7 text-[#d8b878]">
                      <Icon size={19} />
                    </span>
                    <span className="font-mono text-[0.56rem] tracking-[0.18em] text-white/28">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="mt-12 text-2xl normal-case tracking-normal text-[#f3efe8]">
                    {title}
                  </h3>
                  <p className="mt-4 text-sm leading-7 text-white/48">{copy}</p>
                </article>
              ))}
            </div>
          </div>

          <div className="mt-20 grid border-y border-white/10 sm:grid-cols-2 lg:grid-cols-4">
            {partnershipProof.map((proof) => (
              <article
                key={proof.label}
                className="border-b border-white/10 px-2 py-8 last:border-b-0 sm:px-6 sm:nth-[2]:border-l lg:border-b-0 lg:border-l lg:first:border-l-0"
              >
                <strong className="font-display text-5xl font-normal tracking-[-0.03em] text-[#d8b878] sm:text-6xl">
                  {proof.value}
                </strong>
                <p className="mt-4 text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-[#f3efe8]">
                  {proof.label}
                </p>
                <p className="mt-2 text-xs leading-5 text-white/38">{proof.note}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="pb-24 sm:pb-32" aria-labelledby="rewind-partnership-heading">
          <header className="reveal-on-scroll flex flex-col gap-7 border-t border-white/10 pt-8 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="partnership-kicker text-[0.6rem] font-semibold uppercase tracking-[0.28em] text-[#d8b878]">
                The festival in photographs
              </p>
              <h2
                id="rewind-partnership-heading"
                className="mt-4 max-w-3xl font-display text-5xl leading-[0.9] tracking-[-0.02em] text-[#f3efe8] sm:text-7xl"
              >
                CEREBREXIA Rewind 2025
              </h2>
            </div>
            <p className="max-w-md text-sm leading-7 text-white/50">
              On stage, in the crowd and on the ground. Original photographs from
              the CEREBREXIA 2025 archive.
            </p>
          </header>

          <div className="partnership-archive mt-12 grid auto-rows-[12rem] gap-3 sm:auto-rows-[15rem] sm:grid-cols-2 lg:auto-rows-[17rem] lg:grid-cols-12">
            {partnershipArchive.map((shot, index) => (
              <figure
                key={shot.id}
                className={`partnership-archive-card reveal-on-scroll group relative overflow-hidden rounded-2xl border border-white/10 ${index === 0 ? "sm:row-span-2 lg:col-span-7" : index === 1 ? "lg:col-span-5" : index === 2 ? "sm:row-span-2 lg:col-span-5" : index === 3 ? "lg:col-span-7" : "lg:col-span-6"}`}
              >
                <img
                  src={shot.image}
                  alt={shot.alt}
                  width={1400}
                  height={1000}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.025]"
                />
                <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_38%,rgba(5,4,4,0.94)_100%)]" />
                <figcaption className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                  <span className="text-[0.55rem] font-semibold uppercase tracking-[0.21em] text-[#d8b878]">
                    {shot.label} · 2025
                  </span>
                  <p className="mt-2 max-w-xl text-xs leading-5 text-white/72 sm:text-sm">
                    {shot.caption}
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>

          <div className="mt-5 flex justify-end">
            <a
              href="https://www.instagram.com/igimsfest/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-2 text-[0.6rem] font-semibold uppercase tracking-[0.17em] text-white/58 transition hover:text-[#d8b878]"
            >
              View the official archive <ExternalLink size={14} />
            </a>
          </div>
        </section>

        <section className="pb-24 sm:pb-32" aria-labelledby="visibility-heading">
          <div className="overflow-hidden rounded-[1.5rem] border border-white/10 bg-[#110b0c] lg:grid lg:grid-cols-[1.25fr_0.75fr]">
            <figure className="relative min-h-[25rem] overflow-hidden lg:min-h-[38rem]">
              <img
                src={documentedVisibility.image}
                alt={documentedVisibility.alt}
                width={1600}
                height={1100}
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent_55%,rgba(17,11,12,0.78)_100%)]" />
              <span className="absolute left-5 top-5 rounded-full border border-white/15 bg-black/55 px-3 py-2 text-[0.54rem] font-semibold uppercase tracking-[0.18em] text-white/68 backdrop-blur-md">
                Original frame · {documentedVisibility.filename}
              </span>
            </figure>
            <div className="flex flex-col justify-between p-6 sm:p-9 lg:p-12">
              <div>
                <p className="partnership-kicker text-[0.6rem] font-semibold uppercase tracking-[0.28em] text-[#d8b878]">
                  Documented visibility
                </p>
                <h2
                  id="visibility-heading"
                  className="mt-5 font-display text-4xl leading-[0.94] tracking-[-0.015em] text-[#f3efe8] sm:text-5xl"
                >
                  Designed into the live environment.
                </h2>
                <p className="mt-6 text-sm leading-7 text-white/52">
                  {documentedVisibility.caption} Every future placement remains subject to an
                  approved partnership plan and institute requirements.
                </p>
              </div>
              <div className="mt-12 border-t border-white/10 pt-6">
                <p className="text-xs leading-6 text-white/38">
                  This image documents visible brand placement. It is not presented as evidence of a
                  formally confirmed partnership category.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="pb-24 sm:pb-32" aria-labelledby="confirmed-partners-heading">
          <div className="rounded-[1.5rem] border border-[#d8b878]/18 bg-[linear-gradient(135deg,rgba(181,18,43,0.12),rgba(216,184,120,0.04)_55%,rgba(255,255,255,0.02))] p-6 sm:p-10 lg:p-14">
            <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="partnership-kicker text-[0.6rem] font-semibold uppercase tracking-[0.28em] text-[#d8b878]">
                  The 2026 record
                </p>
                <h2
                  id="confirmed-partners-heading"
                  className="mt-5 max-w-3xl font-display text-5xl leading-[0.92] tracking-[-0.02em] text-[#f3efe8] sm:text-6xl"
                >
                  Confirmed partners appear only after the official announcement.
                </h2>
              </div>
              <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#d8b878]/25 px-4 py-2 text-[0.57rem] font-semibold uppercase tracking-[0.18em] text-[#d8b878]">
                <ShieldCheck size={14} /> Official announcements
              </span>
            </div>

            {confirmed2026Partners.length ? (
              <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {confirmed2026Partners.map((partner) => (
                  <a
                    key={partner.id}
                    href={partner.officialWebsite ?? partner.announcementSource}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-h-36 flex-col justify-between rounded-2xl border border-white/10 bg-black/28 p-5 transition hover:border-[#d8b878]/45"
                  >
                    {partner.officialLogo ? (
                      <img
                        src={partner.officialLogo}
                        alt={partner.logoAltText}
                        width={220}
                        height={90}
                        loading="lazy"
                        className="h-14 w-auto max-w-full object-contain object-left"
                      />
                    ) : (
                      <strong className="text-lg text-[#f3efe8]">{partner.organisationName}</strong>
                    )}
                    <span className="mt-6 flex items-center justify-between gap-3 text-[0.56rem] uppercase tracking-[0.17em] text-white/42">
                      {partner.partnershipTier} <ArrowUpRight size={14} />
                    </span>
                  </a>
                ))}
              </div>
            ) : (
              <div className="mt-10 flex flex-col gap-5 border-t border-white/10 pt-8 sm:flex-row sm:items-center sm:justify-between">
                <p className="max-w-2xl text-base leading-7 text-white/56">
                  CEREBREXIA 2026 partnership announcements will be revealed here.
                </p>
                <a
                  href="#sponsor-enquiry"
                  className="inline-flex min-h-11 items-center gap-2 text-[0.6rem] font-semibold uppercase tracking-[0.17em] text-[#d8b878]"
                >
                  Start a conversation <ArrowRight size={15} />
                </a>
              </div>
            )}
          </div>
        </section>

        <section className="pb-24 sm:pb-32" aria-labelledby="partnership-journey-heading">
          <header className="reveal-on-scroll max-w-3xl">
            <p className="partnership-kicker text-[0.6rem] font-semibold uppercase tracking-[0.28em] text-[#d8b878]">
              Partnership journey
            </p>
            <h2
              id="partnership-journey-heading"
              className="mt-5 font-display text-5xl leading-[0.92] tracking-[-0.02em] text-[#f3efe8] sm:text-6xl"
            >
              Clear from introduction to review.
            </h2>
          </header>
          <ol className="mt-12 grid gap-px overflow-hidden rounded-[1.5rem] border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
            {partnershipJourney.map(([number, title, copy]) => (
              <li key={number} className="min-h-56 bg-[#0d0a0a] p-6 sm:p-8">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[0.58rem] tracking-[0.2em] text-[#d8b878]">
                    {number}
                  </span>
                  <Target size={17} className="text-white/22" />
                </div>
                <h3 className="mt-12 text-2xl normal-case tracking-normal text-[#f3efe8]">
                  {title}
                </h3>
                <p className="mt-3 text-sm leading-6 text-white/43">{copy}</p>
              </li>
            ))}
          </ol>
        </section>

        <section
          id="sponsor-enquiry"
          className="scroll-mt-28 overflow-hidden rounded-[1.5rem] border border-white/10 bg-[#0d0a0a]"
          aria-labelledby="sponsor-enquiry-heading"
        >
          <div className="grid xl:grid-cols-[0.72fr_1.28fr]">
            <div className="relative overflow-hidden border-b border-white/10 p-6 sm:p-9 xl:border-b-0 xl:border-r xl:p-12">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_5%,rgba(181,18,43,0.22),transparent_38%),radial-gradient(circle_at_90%_85%,rgba(216,184,120,0.1),transparent_36%)]" />
              <div className="relative flex h-full flex-col">
                <p className="partnership-kicker text-[0.6rem] font-semibold uppercase tracking-[0.28em] text-[#d8b878]">
                  Direct partnership desk
                </p>
                <h2
                  id="sponsor-enquiry-heading"
                  className="mt-5 font-display text-5xl leading-[0.92] tracking-[-0.02em] text-[#f3efe8]"
                >
                  Bring us the objective.
                </h2>
                <p className="mt-6 max-w-md text-sm leading-7 text-white/50">
                  Share the organisation, audience and outcome you have in mind. The team will
                  discuss a relevant format directly—without treating one package as a universal
                  answer.
                </p>

                <div className="mt-10 space-y-3">
                  <a
                    href={`mailto:${contact.email}?subject=CEREBREXIA%202026%20Partnership%20Enquiry`}
                    className="group flex min-w-0 items-center gap-3 rounded-2xl border border-white/10 bg-black/24 p-4 transition hover:border-[#d8b878]/35"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#d8b878]/20 text-[#d8b878]">
                      <Mail size={17} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <small className="block text-[0.55rem] uppercase tracking-[0.16em] text-white/35">
                        Email
                      </small>
                      <strong className="mt-1 block truncate text-sm font-medium text-[#f3efe8]">
                        {contact.email}
                      </strong>
                    </span>
                    <ArrowUpRight
                      size={15}
                      className="text-white/25 transition group-hover:text-[#d8b878]"
                    />
                  </a>
                  <a
                    href={`https://wa.me/${whatsappNumber}?text=${whatsappMessage}`}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex min-w-0 items-center gap-3 rounded-2xl border border-white/10 bg-black/24 p-4 transition hover:border-emerald-500/35"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-500/20 text-emerald-400">
                      <MessageCircle size={17} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <small className="block text-[0.55rem] uppercase tracking-[0.16em] text-white/35">
                        WhatsApp
                      </small>
                      <strong className="mt-1 block text-sm font-medium text-[#f3efe8]">
                        Raj Bhardwaj · +91 62007 05425
                      </strong>
                    </span>
                    <ArrowUpRight
                      size={15}
                      className="text-white/25 transition group-hover:text-emerald-400"
                    />
                  </a>
                </div>

                <div className="mt-auto pt-12">
                  <div className="flex items-start gap-3 border-t border-white/10 pt-6">
                    <Sparkles className="mt-0.5 shrink-0 text-[#d8b878]" size={17} />
                    <p className="text-xs leading-6 text-white/38">
                      Enquiries are stored privately and are visible only inside the authenticated
                      organiser workflow.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <form onSubmit={submit} className="p-5 sm:p-9 lg:p-12">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-[#d8b878]">
                    Private enquiry
                  </p>
                  <h3 className="mt-2 text-3xl normal-case tracking-normal text-[#f3efe8] sm:text-4xl">
                    Tell us about your organisation
                  </h3>
                </div>
                <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-[0.56rem] uppercase tracking-[0.15em] text-emerald-400">
                  <ShieldCheck size={13} /> Admin-only
                </span>
              </div>

              <div className="mt-8 grid gap-5 sm:grid-cols-2">
                <label className="text-xs font-semibold uppercase tracking-[0.14em] text-white/48">
                  Organisation
                  <input
                    className={inputClass}
                    name="organisation"
                    autoComplete="organization"
                    minLength={2}
                    maxLength={120}
                    required
                    placeholder="Company or organisation"
                  />
                </label>
                <label className="text-xs font-semibold uppercase tracking-[0.14em] text-white/48">
                  Contact person
                  <input
                    className={inputClass}
                    name="contactName"
                    autoComplete="name"
                    minLength={2}
                    maxLength={100}
                    required
                    placeholder="Your full name"
                  />
                </label>
                <label className="text-xs font-semibold uppercase tracking-[0.14em] text-white/48">
                  Official email
                  <input
                    className={inputClass}
                    name="workEmail"
                    type="email"
                    autoComplete="email"
                    maxLength={255}
                    required
                    placeholder="name@company.com"
                  />
                </label>
                <label className="text-xs font-semibold uppercase tracking-[0.14em] text-white/48">
                  Phone / WhatsApp
                  <input
                    className={inputClass}
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    minLength={7}
                    maxLength={20}
                    required
                    placeholder="+91 98765 43210"
                  />
                </label>
                <label className="text-xs font-semibold uppercase tracking-[0.14em] text-white/48 sm:col-span-2">
                  Organisation website{" "}
                  <span className="normal-case tracking-normal">(optional)</span>
                  <input
                    className={inputClass}
                    name="website"
                    type="url"
                    autoComplete="url"
                    maxLength={255}
                    placeholder="https://organisation.com"
                  />
                </label>
                <label className="text-xs font-semibold uppercase tracking-[0.14em] text-white/48">
                  Partnership area
                  <select className={inputClass} name="interest" defaultValue="title" required>
                    {sponsorInterests.map((value) => (
                      <option key={value} value={value}>
                        {interestLabels[value]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold uppercase tracking-[0.14em] text-white/48">
                  Indicative budget <span className="normal-case tracking-normal">(optional)</span>
                  <select className={inputClass} name="budgetRange" defaultValue="">
                    <option value="">Select a range</option>
                    {sponsorBudgetRanges.map((value) => (
                      <option key={value} value={value}>
                        {budgetLabels[value]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold uppercase tracking-[0.14em] text-white/48 sm:col-span-2">
                  Preferred contact method
                  <select
                    className={inputClass}
                    name="preferredContact"
                    defaultValue="Email"
                    required
                  >
                    <option value="Email">Email</option>
                    <option value="Phone">Phone</option>
                    <option value="WhatsApp">WhatsApp</option>
                  </select>
                </label>
              </div>

              <label className="mt-5 block text-xs font-semibold uppercase tracking-[0.14em] text-white/48">
                Proposed idea or objective
                <textarea
                  className={`${inputClass} min-h-36 resize-y py-3 leading-6`}
                  name="message"
                  minLength={10}
                  maxLength={1500}
                  required
                  placeholder="Tell us about your campaign objective, audience or collaboration idea."
                />
              </label>

              <label className="mt-5 flex items-start gap-3 rounded-2xl border border-white/10 bg-black/24 p-4 text-xs leading-5 text-white/48">
                <input
                  type="checkbox"
                  name="deckRequest"
                  className="mt-1 h-4 w-4 shrink-0 accent-[#d8b878]"
                />
                <span>Include a request for the CEREBREXIA partnership deck.</span>
              </label>

              <label className="mt-3 flex items-start gap-3 rounded-2xl border border-white/10 bg-black/24 p-4 text-xs leading-5 text-white/48">
                <input
                  type="checkbox"
                  name="consent"
                  required
                  className="mt-1 h-4 w-4 shrink-0 accent-[#d8b878]"
                />
                <span>
                  I agree that the CEREBREXIA organising team may use these details only to respond
                  to this partnership enquiry.
                </span>
              </label>

              <div className="mt-5 rounded-2xl border border-white/10 bg-black/24 p-3">
                {turnstileSiteKey ? (
                  <SponsorTurnstile
                    key={challengeKey}
                    siteKey={turnstileSiteKey}
                    onToken={onChallengeToken}
                    onError={onChallengeError}
                  />
                ) : (
                  <p className="p-3 text-xs leading-5 text-white/42">
                    Secure online enquiries are being configured. Email or WhatsApp the partnership
                    desk directly.
                  </p>
                )}
              </div>

              {status ? (
                <p
                  role="status"
                  className={`mt-5 flex items-start gap-2 rounded-xl border p-4 text-sm leading-6 ${status.tone === "success" ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-400" : "border-amber-500/30 bg-amber-500/5 text-amber-400"}`}
                >
                  {status.tone === "success" ? (
                    <CheckCircle2 className="mt-0.5 shrink-0" size={17} />
                  ) : (
                    <Building2 className="mt-0.5 shrink-0" size={17} />
                  )}
                  {status.message}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={!turnstileToken || submitting}
                className="mt-5 inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-[#f3efe8] px-5 text-[0.65rem] font-bold uppercase tracking-[0.17em] text-[#16090b] transition hover:bg-[#d8b878] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {submitting ? "Sending securely…" : "Send partnership enquiry"}{" "}
                {submitting ? <LoadingOrb theme="light" /> : <BadgeIndianRupee size={16} />}
              </button>
            </form>
          </div>
        </section>

        <div className="mt-8 flex flex-col gap-4 border-t border-white/10 pt-6 text-xs leading-5 text-white/35 sm:flex-row sm:items-center sm:justify-between">
          <p>Partnership information is discussed privately and remains subject to approval.</p>
          <a
            href="https://www.instagram.com/igimsfest/reel/DRsaF_mk_Kq/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 transition hover:text-[#d8b878]"
          >
            Verify the public 2025 performance record <ExternalLink size={13} />
          </a>
        </div>
      </div>
    </section>
  );
}
