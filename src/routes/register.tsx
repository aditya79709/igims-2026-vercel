import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { Footer } from "@/components/site/Footer";
import { Navbar } from "@/components/site/Navbar";
import { RegistrationForm } from "@/components/site/RegistrationForm";
import { RegistrationBatArrival } from "@/components/registration/RegistrationBatArrival";
import { fest } from "@/data/festData";
import "@/components/registration/checkout-design.css";

const title = `Registration | ${fest.name}`;
const description = `Build your Delegate Pass, individual event registration, or both for ${fest.name}, the annual fest of ${fest.institution}.`;

export const Route = createFileRoute("/register")({
  validateSearch: z.object({
    preview: z.literal("builder").optional(),
    new: z.literal("pass").optional(),
  }),
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "/register" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://www.cognitoresources.in.net/register" }],
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const search = Route.useSearch();

  return (
    <div className="checkout-design-page flex min-h-screen flex-col bg-background">
      <RegistrationBatArrival />
      <Navbar />
      <main className="relative min-h-[100svh] flex-1 overflow-x-clip">
        <section
          id="registration-form"
          className="relative scroll-mt-24 px-4 pb-16 pt-24 sm:px-5 sm:pb-20 sm:pt-28 lg:pb-24"
        >
          <div className="mx-auto max-w-[74rem]">
            <RegistrationForm
              localPreview={import.meta.env.DEV && search.preview === "builder"}
              startNewPass={search.new === "pass"}
            />
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
