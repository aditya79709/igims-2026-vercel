import rewind14 from "@/assets/partnership/rewind-14.jpg";
import rewind2 from "@/assets/partnership/rewind-2.jpg";
import rewind23 from "@/assets/partnership/rewind-23.jpg";
import rewind30 from "@/assets/partnership/rewind-30.jpg";
import rewind39 from "@/assets/partnership/rewind-39.jpg";
import rewind4 from "@/assets/partnership/rewind-4.jpg";
import rewind5 from "@/assets/partnership/rewind-5.jpg";

export const partnershipArchive = [
  {
    id: "main-stage-crowd",
    image: rewind23,
    filename: "rewind-23.jpg",
    alt: "CEREBREXIA 2025 audience gathered before the illuminated main stage at IGIMS Patna",
    label: "Main stage",
    caption: "The CEREBREXIA 2025 audience gathered around the main stage at IGIMS Patna.",
    featured: true,
  },
  {
    id: "stage-production",
    image: rewind2,
    filename: "rewind-2.jpg",
    alt: "Live performers on the CEREBREXIA 2025 stage with production effects",
    label: "Live production",
    caption: "A live-stage moment documented during the five-day 2025 programme.",
    featured: false,
  },
  {
    id: "sonu-nigam",
    image: rewind4,
    filename: "rewind-4.jpg",
    alt: "Sonu Nigam performing on the CEREBREXIA 2025 stage at IGIMS Patna",
    label: "Final night",
    caption: "Sonu Nigam performing at IGIMS Patna on the final night of CEREBREXIA 2025.",
    featured: false,
  },
  {
    id: "cultural-performance",
    image: rewind5,
    filename: "rewind-5.jpg",
    alt: "A cultural dance performance during CEREBREXIA 2025",
    label: "Cultural stage",
    caption: "A documented cultural performance from the 2025 festival programme.",
    featured: false,
  },
  {
    id: "kabaddi",
    image: rewind30,
    filename: "rewind-30.jpg",
    alt: "Participants competing in kabaddi at CEREBREXIA 2025",
    label: "Sport",
    caption: "Kabaddi under the lights formed part of the festival's competitive programme.",
    featured: false,
  },
  {
    id: "volleyball",
    image: rewind39,
    filename: "rewind-39.jpg",
    alt: "A women's volleyball team at CEREBREXIA 2025",
    label: "Team sport",
    caption: "A women's volleyball team photographed on the CEREBREXIA 2025 ground.",
    featured: false,
  },
] as const;

export const documentedVisibility = {
  image: rewind14,
  filename: "rewind-14.jpg",
  alt: "CEREBREXIA 2025 night stage with visible integrated brand placement",
  caption:
    "A genuine 2025 stage frame documents how brand placement can sit within a high-attention live environment.",
} as const;

export const partnershipProof = [
  {
    value: "05",
    label: "Festival days",
    note: "26–30 November 2025",
  },
  {
    value: "40",
    label: "Original archive frames",
    note: "Held in the CEREBREXIA repository",
  },
  {
    value: "30K+",
    label: "Likes on the official Sonu Nigam reel",
    note: "Public count observed 9 August 2026",
  },
  {
    value: "5,968",
    label: "Official Instagram audience",
    note: "Public count observed 9 August 2026",
  },
] as const;
