import { createFileRoute } from "@tanstack/react-router";

import { PolicyPage } from "@/components/site/PolicyPage";
import { fest, policies } from "@/data/festData";

const title = `Terms and Conditions | ${fest.name}`;

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: policies.terms.intro },
      { property: "og:title", content: title },
      { property: "og:description", content: policies.terms.intro },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "/terms" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/terms" }],
  }),
  component: () => <PolicyPage policy={policies.terms} />,
});
