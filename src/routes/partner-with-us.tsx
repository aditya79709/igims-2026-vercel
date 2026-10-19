import { createFileRoute } from "@tanstack/react-router";

import partnerHero from "@/assets/festival-imagery/archive-crowd-960.webp";
import { Footer } from "@/components/site/Footer";
import { Navbar } from "@/components/site/Navbar";
import { Sponsors } from "@/components/site/Sponsors";
import walletPartnerCss from "@/components/site/edition-wallet-partners.css?url";

const title = "Partner with CEREBREXIA 2026 | IGIMS Patna";
const description =
  "Explore evidence-led partnership opportunities with CEREBREXIA 2026 and start a private conversation with the organising team at IGIMS Patna.";

export const Route = createFileRoute("/partner-with-us")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "/partner-with-us" },
      { property: "og:image", content: partnerHero },
      {
        property: "og:image:alt",
        content: "CEREBREXIA 2025 audience and illuminated stage at IGIMS Patna",
      },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: partnerHero },
    ],
    links: [
      { rel: "canonical", href: "/partner-with-us" },
      { rel: "stylesheet", href: walletPartnerCss },
    ],
  }),
  component: PartnerWithUsPage,
});

function PartnerWithUsPage() {
  return (
    <div className="edition-partner-page flex min-h-screen flex-col bg-background">
      <Navbar />
      <main className="flex-1 pt-24 sm:pt-28">
        <Sponsors />
      </main>
      <Footer />
    </div>
  );
}
