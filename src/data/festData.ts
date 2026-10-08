import directorPhoto from "@/assets/director-bindey-kumar-igims.jpg";
import { DELEGATE_REGISTRATION_FEE_INR } from "@/config/delegate-registration";

/**
 * Centralized CEREBREXIA fest data.
 * Every section of the site reads from this file — do not hardcode fest
 * content inside components.
 *
 * TODO markers indicate information that must be confirmed by the
 * organizing committee before publishing.
 */

export const fest = {
  name: "CEREBREXIA",
  shortName: "CRB",
  archivedEditionName: "CEREBREXIA'25",
  institution: "IGIMS Patna",
  institutionFullName: "Indira Gandhi Institute of Medical Sciences, Patna",
  institutionLocation: "Sheikhpura, Patna – 800014, Bihar, India",
  type: "Annual socio-cultural and academic college festival",
  /** Verified: Med College Darshan (12 Oct 2025) */
  archivedDates: "November 26–30, 2025",
  currentYear: 2026 as number | null,
  currentDates: "December 18–20, 2026" as string | null,
  dateDisplay: "December 18–20, 2026",
  title: "CEREBREXIA — The Annual Fest of IGIMS Patna",
  description:
    "The annual student festival of the Indira Gandhi Institute of Medical Sciences, Patna — culture, creativity, academics, competition and unforgettable nights.",
  officialWebsite: "https://cerebrexiaigims.com",
  instituteWebsite: "https://www.igims.org",
  firstEditionYear: 2017,
  hero: {
    heading: "Enter the World of CEREBREXIA",
    subheading:
      "Talent, knowledge, culture and celebration come together at the annual fest of IGIMS Patna.",
    primaryCta: { label: "Register as a Delegate", to: "/register" },
    secondaryCta: { label: "Explore Events", to: "/events" },
    /** TODO — add the current official fest poster, teaser video or cinematic background */
    media: null as string | null,
    /** TODO — add the official transparent CEREBREXIA logo */
    festLogo: null as string | null,
    /** TODO — add the official IGIMS Patna logo */
    collegeLogo: null as string | null,
  },
} as const;

/** Verified institutional facts about IGIMS Patna (sources: igims.org, Wikipedia, WHO SEARO). */
export const institute = {
  name: "Indira Gandhi Institute of Medical Sciences (IGIMS)",
  shortName: "IGIMS Patna",
  established: "19 November 1983",
  statute: "Autonomous institute of the Government of Bihar under the IGIMS Act, 1984",
  status: "Autonomous institute and statutory university, modelled on AIIMS New Delhi",
  campusSize: "131 acres, Sheikhpura (Bailey Road), Patna",
  beds: "Approximately 1,070 hospital beds, including a 100-bed Regional Cancer Institute",
  expansion:
    "An additional 500-bed hospital and a 200-bed Regional Institute of Ophthalmology are under construction.",
  courses: [
    "MBBS (150 seats, NMC recognised)",
    "MD and MS postgraduate programmes",
    "DM and MCh super-speciality programmes",
    "DNB programmes",
    "PhD and research programmes",
    "Nursing and paramedical programmes",
  ],
  facts: [
    { label: "Established", value: "19 November 1983" },
    { label: "Campus", value: "131 acres, Sheikhpura, Patna" },
    { label: "Hospital", value: "≈1,070 beds" },
    { label: "MBBS seats", value: "150 per year" },
    { label: "Governance", value: "Autonomous — Government of Bihar" },
  ],
  helplines: ["0612-2297631", "0612-2297099", "+91 94731 91807"],
  fax: "0612-2297225",
  directorEmail: "director@igims.org",
  website: "https://www.igims.org",
  coordinates: { lat: 25.6079917, lng: 85.1675167 },
  mapsUrl:
    "https://www.google.com/maps/search/?api=1&query=Indira+Gandhi+Institute+of+Medical+Sciences+Sheikhpura+Patna+800014",
} as const;

/** Indicative activity categories shown in the hero word rotator.
 *  TODO — replace with the official 2026 event categories once released. */
export const heroActivities = [
  "Fashion Show",
  "Drama",
  "Singing",
  "Dance",
  "Battle of Bands",
  "Stand-up Comedy",
  "Quizzing",
  "Debate",
  "Photography",
  "Art & Painting",
  "Sports",
  "Pronites",
] as const;

/** Countdown target for the current edition. Derived from the confirmed
 *  fest dates; when the date has passed the UI shows a concluded state. */
export const countdown = {
  label: "Countdown to CEREBREXIA",
  /** December 18, 2026, 18:30 IST — confirmed by the organiser. */
  targetIso: "2026-12-18T18:30:00+05:30",
  startDisplay: "18 Dec · 6:30 PM IST",
  concludedTitle: "This edition has concluded",
  concludedMessage:
    "Dates for the next edition of CEREBREXIA will be announced through the official website and social-media channels.",
};

/** Indicative fest pillars shown on the homepage.
 *  TODO — replace with the official 2026 event verticals once released. */
export const pillars = {
  heading: "Three Days, Six Worlds",
  note: "Explore the published programme across academic, art, cultural, informal, literary and sports experiences.",
  items: [
    {
      title: "Cultural",
      blurb: "Dance, music, drama, fashion and the stages that turn a campus into a carnival.",
    },
    {
      title: "Academic",
      blurb: "Quizzing, debates, paper and poster presentations across medical disciplines.",
    },
    {
      title: "Sports",
      blurb: "Indoor and outdoor tournaments played across the 131-acre IGIMS campus.",
    },
    {
      title: "Pronites",
      blurb: "Headline evenings of live music, comedy and DJ sets under open skies.",
    },
    {
      title: "Workshops",
      blurb: "Skill sessions and hands-on clinical and creative workshops.",
    },
    {
      title: "Informals",
      blurb: "Open challenges, street games and spontaneous campus-wide fun.",
    },
  ],
};

export const additionalCtas = [
  { label: "View Schedule", to: "/schedule" },
  { label: "Discover Pronites", to: "/pronites" },
  { label: "Accommodation Details", to: "/accommodation" },
] as const;

export const navLinks = [
  { label: "Home", to: "/" },
  { label: "Events", to: "/events" },
  { label: "Pronites", to: "/pronites" },
  { label: "Accommodation", to: "/accommodation" },
  { label: "Schedule", to: "/schedule" },
  { label: "Partner With Us", to: "/partner-with-us" },
  { label: "My Pass", to: "/profile" },
] as const;

export const footerLinks = [
  { label: "Home", to: "/" },
  { label: "Events", to: "/events" },
  { label: "Schedule", to: "/schedule" },
  { label: "Delegate Registration", to: "/register" },
  { label: "Profile", to: "/profile" },
  { label: "Privacy Policy", to: "/privacy-policy" },
  { label: "Terms and Conditions", to: "/terms" },
  { label: "Code of Conduct", to: "/code-of-conduct" },
  { label: "Refund Policy", to: "/refund-policy" },
] as const;

export const about = {
  heading: "About CEREBREXIA",
  body: "CEREBREXIA is the annual socio-cultural and academic festival of the Indira Gandhi Institute of Medical Sciences, Patna — an autonomous institute of the Government of Bihar founded in 1983 and spread across a 131-acre campus at Sheikhpura. Since its first formal edition in 2017, the fest has brought together medical and non-medical students through academics, culture, sport and creative competition.",
  supportingLine: "A journey of talent, knowledge, creativity and celebration.",
};

export const directorMessage = {
  name: "Prof. (Dr.) Bindey Kumar",
  designation: "Director, IGIMS Patna",
  message:
    "The Director describes CEREBREXIA as a platform where creativity meets intellect and students demonstrate excellence, collaboration and innovation. He expresses pride in the organizing team and extends his best wishes to every participant.",
  photo: directorPhoto as string | null,
};

export const stats = {
  heading: "The CEREBREXIA Community",
  note: "Official participant, footfall and participating-college totals are pending confirmation from the organising committee and are not estimated here.",
};

export const sponsorCategories = [
  "Exclusive Title Sponsor",
  "Power Sponsors",
  "Co-Sponsors",
  "Associate Sponsors",
  "Community and Media Partners",
] as const;

export type SponsorCategory = (typeof sponsorCategories)[number];

export type Sponsor = {
  name: string;
  category: SponsorCategory | null;
  logo: string | null;
  websiteUrl: string | null;
  description: string | null;
  displayOrder: number;
  featured: boolean;
};

export const sponsors = {
  heading: "Our Sponsors and Partners",
  emptyState: "Partnership announcements coming soon.",
  /**
   * "BSACS" appears on the archived site but its category is unconfirmed,
   * so no sponsor is published yet.
   */
  items: [] as Sponsor[],
  unconfirmed: ["BSACS — sponsor category not confirmed"],
};

export type FestEvent = {
  id: string;
  name: string;
  tagline: string | null;
  category: string;
  description: string;
  image: string | null;
  venue: string | null;
  date: string | null;
  startTime: string | null;
  endTime: string | null;
  teamSizeMin: number | null;
  teamSizeMax: number | null;
  registrationFee: number | null;
  prizeDetails: string | null;
  registrationOpensOn: string | null;
  registrationClosesOn: string | null;
  coordinators: { name: string; phone: string }[];
  eligibility: string | null;
  rules: string[];
  rulebookPdfUrl: string | null;
  registrationStatus: "not-open" | "open" | "closed" | "full";
  availableSlots: number | null;
  instagramRequired: boolean;
  teamNameRequired: boolean;
  submissionLinkRequired: boolean;
};

export const events = {
  heading: "Explore the Events",
  description:
    "Discover cultural, academic, creative, performance and competitive experiences across CEREBREXIA.",
  emptyState: "Event catalogue launching soon.",
  categories: [] as string[],
  items: [] as FestEvent[],
};

export type Artist = {
  name: string;
  type: string;
  photo: string | null;
  performanceDate: string | null;
  performanceTime: string | null;
  stage: string | null;
  bio: string | null;
  instagramUrl: string | null;
  musicUrl: string | null;
  headliner: boolean;
  announced: boolean;
};

export const pronites = {
  heading: "Stellar Nights",
  description: "Get ready for unforgettable evenings of music, performances and celebration.",
  emptyState: "The expected 2026 artist slate is listed while the final visual reveal is prepared.",
  /** TODO — add hero artist image only after official announcement */
  heroImage: null as string | null,
  items: [] as Artist[],

  /** Verified 2025 line-up — archived reference only. */
  pastEditions: [
    {
      edition: "CEREBREXIA 2025",
      dates: "November 26–30, 2025",
      artists: [
        "Sonu Nigam",
        "Mohammad Irfan",
        "Gaurav Kapoor (stand-up comedy)",
        "Ablaze Band",
        "Aryan Gala",
      ],
    },
  ],
};

export const registration = {
  heading: "Three-Day Delegate Pass",
  benefits: [
    "General audience access across all three CEREBREXIA 2026 days",
    "Access to official fest transportation services",
    "Eligibility to apply for accommodation",
    "Complimentary access to Opening Night, Star Night and Pro Night",
    "Eligibility for official CEREBREXIA goodies",
    "A personalised Delegate ID and QR entry pass",
  ],
  clarification:
    "The Three-Day Delegate Pass provides general audience entry from 18–20 December 2026. Competition and workshop participation costs ₹199 or ₹299 per listed event and is registered separately. Transportation is subject to announced routes, timings and availability. Accommodation is separately charged and subject to application, payment, availability and allotment. Night entry is subject to security checks and venue capacity. Goodies are subject to availability and organiser eligibility criteria.",
  fields: [
    "Google account",
    "Completed delegate profile",
    "Participant mobile number",
    "Three-Day Delegate Pass review",
    "Payment confirmation",
  ],
  price: DELEGATE_REGISTRATION_FEE_INR,
  /** Help copy shown on the registration page */
  issues: [
    "If something goes wrong on our end and your payment is deducted without a confirmed registration, please don't worry. Share your payment reference with us, and we'll verify and resolve the issue.",
    "If you do not receive your Delegate ID or QR pass, contact us and our team will reissue it.",
    "If you are charged twice or notice an incorrect transaction, let us know and we'll review it and arrange the appropriate refund.",
    "If the website or registration form does not work properly, send us a screenshot and we'll assist you in completing the registration.",
  ],
  issuesNote:
    "For any issue, email us or message us on WhatsApp. Our team is always here to help and will resolve it as quickly as possible.",

  successMessage:
    "Your registration has been received. Keep your Delegate ID safe; entry is confirmed after successful payment verification.",
};

export const accommodation = {
  heading: "Accommodation Portal",
  eligibility:
    "A confirmed Delegate Registration makes the user eligible to apply for accommodation. Accommodation is separately charged, subject to availability and not guaranteed.",
  referenceNote:
    "The room formats below are a planning reference based on earlier fest arrangements. Final CEREBREXIA 2026 buildings, capacity, pricing and allocations will be published only after institutional confirmation.",
  archivedPrice: { amount: 1000, unit: "per person per night", confirmed: false },
  bookingType: "Individual booking",
  checkInRequirements: [
    "Valid government or college identification",
    "Registration QR code",
    "Accommodation confirmation",
  ],
  male: {
    title: "Men’s Accommodation",
    points: [
      "Dormitory-style rooms",
      "Approximately 4–6 participants per room",
      "Mattress and pillow provided",
      "Lockable personal storage",
      "Participant should bring a lock",
      "Shared washrooms",
      "Security and warden supervision",
    ],
    coordinator: { name: "Men’s Accommodation Desk", phone: "+91 62007 05425" },
  },
  female: {
    title: "Women’s Accommodation",
    points: [
      "Dormitory-style rooms",
      "Approximately 3–4 participants per room",
      "Mattress and pillow provided",
      "Lockable personal storage",
      "Participant should bring a lock",
      "Female warden and security",
      "Controlled entry and exit timings",
    ],
    coordinator: { name: "Women’s Accommodation Desk", phone: "+91 62007 05425" },
  },
  formFields: [
    "Full name",
    "Email",
    "Phone number",
    "College name",
    "Gender",
    "Check-in date",
    "Check-out date",
    "Number of nights",
    "Total amount",
  ],
  rules: [
    "All guests must adhere to the instructions of coordinators and security staff.",
    "Consumption of alcohol, tobacco, or any illicit substances is strictly prohibited.",
    "Guests are responsible for their belongings. Please use the provided lockers and bring your own padlock.",
    "Any damage to property will result in fines and/or disciplinary action.",
    "Please maintain cleanliness and decorum. Loud music and disturbances will not be tolerated, especially during quiet hours (11 PM–7 AM).",
    "The organizing committee reserves the right to cancel accommodation for any participant found violating the rules, without any refund.",
  ],
};

export type ScheduleItem = {
  dayNumber: number;
  date: string;
  eventName: string;
  eventId: string;
  category: string;
  venue: string;
  startTime: string;
  endTime: string;
  description: string;
  featured: boolean;
  registrationLink: string | null;
};

export const schedule = {
  heading: "CEREBREXIA Schedule",
  emptyState: "The complete fest timeline will be announced soon.",
  items: [] as ScheduleItem[],
  filters: { days: [] as number[], categories: [] as string[], venues: [] as string[] },
};

export const profile = {
  heading: "My CEREBREXIA Profile",
  fields: [
    "Google profile image",
    "Full name",
    "Email",
    "College or institution",
    "Year of study",
    "City",
  ],
  /** Identifier format: CRB-[YEAR]-XXXXXX — year filled once confirmed. */
  idFormat: (year: number | string = "YEAR") => `CRB-${year}-XXXXXX`,
  sections: [
    "Profile information",
    "Registration status",
    "Delegate ID and QR pass",
    "Edit profile",
    "Sign out",
  ],
};

export const faqs = [
  {
    q: "When will CEREBREXIA take place?",
    a: `CEREBREXIA 2026 takes place ${fest.dateDisplay} at IGIMS Patna. Schedule updates will be published on the official website and social-media channels.`,
  },
  {
    q: "How can I register?",
    a: "Sign in with Google, complete your CEREBREXIA profile, confirm the participant mobile number, then build your registration with a Three-Day Delegate Pass, individual events, or both.",
  },
  {
    q: "Is there a participation fee?",
    a: "The optional Three-Day Delegate Pass costs ₹1,199. Individual competitions or workshops cost ₹199 or ₹299 per participant as shown, and may be selected with or without the Delegate Pass.",
  },
  {
    q: "Can participants enter multiple events?",
    a: "Yes, participants may register for multiple eligible events, subject to schedule availability and individual event rules.",
  },
  {
    q: "Who can participate?",
    a: "Participation is generally open to students currently enrolled in recognized colleges or universities. Individual events may have additional eligibility rules.",
  },
  {
    q: "Will participants receive certificates?",
    a: "Certificates may be issued to eligible participants and winners according to the rules of each event.",
  },
  {
    q: "Is accommodation available?",
    a: "A confirmed Delegate Registration makes the user eligible to apply for accommodation. Accommodation is separately charged, subject to availability and not guaranteed.",
  },
  {
    q: "Are Pronites included with Delegate Registration?",
    a: "Opening Night, Star Night and Pro Night are included with the Three-Day Delegate Pass. Event-only registration covers only the selected competitions or workshops and does not automatically include Pronite admission. Entry requires an active personal QR pass and valid identity card and remains subject to security checks and venue capacity.",
  },
];

export const contact = {
  /** Official enquiry address supplied by the CEREBREXIA organiser. */
  email: "cognitoresources@gmail.com",
  /** Archived support address — ownership unconfirmed, not published. */
  archivedEmail: { address: "support@cerebrexia25.com", confirmed: false },
  coordinators: [{ name: "Raj Bhardwaj", phone: "+91 62007 05425" }],
  instituteHelplines: ["0612-2297631", "0612-2297099"],
  address: [
    "Indira Gandhi Institute of Medical Sciences",
    "Sheikhpura, Bailey Road",
    "Patna – 800014, Bihar, India",
  ],
  social: {
    instagram: "https://www.instagram.com/igimsfest/",
    facebook: null as string | null,
    youtube: null as string | null,
    linkedin: null as string | null,
    twitter: null as string | null,
  },
  mapsUrl:
    "https://www.google.com/maps/search/?api=1&query=Indira+Gandhi+Institute+of+Medical+Sciences+Sheikhpura+Patna+800014",
};

export const seo = {
  title: "CEREBREXIA | Annual Fest of IGIMS Patna",
  description:
    "Explore CEREBREXIA, the annual socio-cultural and academic fest of IGIMS Patna. Discover events, performances, registration, accommodation and fest announcements.",
  keywords: [
    "CEREBREXIA",
    "IGIMS Patna fest",
    "college fest Patna",
    "medical college fest",
    "cultural fest Bihar",
    "college events Patna",
    "IGIMS events",
  ],
};

export const policies = {
  privacy: {
    title: "Privacy Policy",
    intro:
      "This policy explains how CEREBREXIA handles account, profile, registration and payment information submitted through the official fest website.",
    sections: [
      {
        heading: "Information we collect",
        body: "We receive basic Google identity information such as your name, profile photo and email address, and collect the profile details you provide, including institution, year of study and city.",
      },
      {
        heading: "Account and profile",
        body: "Your profile is linked to your authenticated Google user ID so your registration status, Delegate ID and QR pass remain available securely across supported devices.",
      },
      {
        heading: "Payments",
        body: "Payments are processed by the approved third-party payment provider. CEREBREXIA stores payment references and verification status but does not store card or banking credentials.",
      },
      {
        heading: "Cookies and analytics",
        body: "The website may use cookies and analytics tools to understand usage and improve the experience.",
      },
      {
        heading: "Use of information",
        body: "Information is used to manage your profile, Delegate Registration, payment verification, entry pass, accommodation eligibility, support and essential fest communication.",
      },
      {
        heading: "Communication preferences",
        body: "Participants may opt out of non-essential fest communication at any time.",
      },
      {
        heading: "Data security",
        body: "Access controls are used so signed-in users can access only their own profile and Delegate Registration. Sensitive personal information is not placed directly inside the QR code.",
      },
      {
        heading: "Privacy requests",
        body: "Privacy questions and data requests can be sent to the official fest email address.",
      },
    ],
  },
  terms: {
    title: "Terms and Conditions",
    intro:
      "These terms govern CEREBREXIA Delegate Registration, general fest entry and use of the personalised Delegate Pass.",
    sections: [
      {
        heading: "Delegate Registration",
        body: "A confirmed registration provides only the products shown in its final review. The Three-Day Delegate Pass provides general audience access; an event-only registration covers only the selected competitions or workshops.",
      },
      {
        heading: "Account and fest edition",
        body: "An authenticated Google account may securely manage multiple separate passes for a fest edition. Every completed booking receives its own Delegate ID and QR, while repeated submits for the same checkout are kept idempotent.",
      },
      {
        heading: "Event participation",
        body: "Competition and workshop participation is optional and charged per participant at the fee shown for that event. Selected event add-ons appear as separate line items and are included in the final Registration Builder total.",
      },
      {
        heading: "Pronites and venue entry",
        body: "Opening Night, Star Night and Pro Night access is included only when the confirmed registration contains the Three-Day Delegate Pass, subject to identity and security verification, venue rules and capacity. Event-only registration does not include Pronite access.",
      },
      {
        heading: "Transportation, accommodation and goodies",
        body: "Transportation is subject to announced routes, timings and availability. Accommodation requires a separate application and payment and is not guaranteed. Goodies remain subject to availability and organiser eligibility criteria.",
      },
      {
        heading: "Identification",
        body: "Delegates must carry valid government or college identification along with their personalised Delegate Pass.",
      },
      {
        heading: "Non-transferable",
        body: "A Delegate Registration, Delegate ID and QR pass are personal and cannot be transferred, shared or resold.",
      },
      {
        heading: "Entry and removal",
        body: "Organizers may refuse entry or remove any participant who violates fest rules.",
      },
      {
        heading: "Participant responsibility",
        body: "Participants are responsible for their own belongings, conduct and safety.",
      },
      {
        heading: "Intellectual property",
        body: "Fest names, logos, designs and media remain the property of the organizers.",
      },
      {
        heading: "Limitation of liability",
        body: "Organizers are not liable for loss, injury or damage beyond the limits permitted by law.",
      },
    ],
  },
  conduct: {
    title: "Code of Conduct",
    intro: "CEREBREXIA is committed to a safe and inclusive environment for every participant.",
    sections: [
      {
        heading: "Respect and inclusion",
        body: "Treat every participant, volunteer, staff member and performer with respect.",
      },
      {
        heading: "No harassment",
        body: "Harassment of any form is not tolerated at any fest venue.",
      },
      {
        heading: "No intimidation or stalking",
        body: "Following, intimidating or persistently contacting another participant is prohibited.",
      },
      {
        heading: "Photography consent",
        body: "Do not photograph or record any participant without their consent.",
      },
      {
        heading: "No disruption",
        body: "Deliberate disruption of events, performances or venues is prohibited.",
      },
      {
        heading: "Prohibited items",
        body: "Illegal substances, weapons and outside alcohol are strictly prohibited.",
      },
      {
        heading: "Reporting",
        body: "Incidents can be reported to any coordinator, volunteer or the official fest email address.",
      },
      {
        heading: "Enforcement",
        body: "Violations may result in removal from the venue and disqualification without refund.",
      },
    ],
  },
  refund: {
    title: "Refund Policy",
    intro:
      "This policy explains refund handling for the Three-Day Delegate Pass, selected event add-ons and separately arranged accommodation.",
    sections: [
      {
        heading: "Delegate Registration fee",
        body: "A confirmed Delegate Registration fee is generally non-refundable unless the organisers announce otherwise or a verified duplicate or incorrect charge occurred.",
      },
      {
        heading: "Event participation fees",
        body: "Competition and workshop fees appear as separate line items in the Registration Builder and follow the refund terms published for that specific event.",
      },
      {
        heading: "Non-attendance",
        body: "Participant non-attendance does not qualify for a refund.",
      },
      {
        heading: "Payment issues",
        body: "A failed or cancelled payment does not create a confirmed Delegate Pass. Duplicate or incorrect charges should be reported with the payment reference so they can be verified.",
      },
      {
        heading: "Accommodation",
        body: "Accommodation is separately charged and follows the cancellation and refund terms communicated during accommodation allotment.",
      },
    ],
  },
};

export const missingAssets = [
  "Current fest logo",
  "IGIMS Patna logo",
  "Favicon",
  "Hero poster",
  "Hero video",
  "Mobile hero image",
  "Artist photographs",
  "Artist announcement posters",
  "Event posters",
  "Event rulebook PDFs",
  "Sponsor logos",
  "Sponsor website links",

  "Accommodation photographs",
  "Venue map",
  "Social-media icons and links",
  "Open Graph sharing image",
  "Registration QR design",
  "Payment gateway keys",
  "Analytics configuration",
];
