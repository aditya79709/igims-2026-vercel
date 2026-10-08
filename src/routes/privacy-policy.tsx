import { createFileRoute } from "@tanstack/react-router";

import { PolicyPage } from "@/components/site/PolicyPage";
import { fest, policies } from "@/data/festData";

const title = `Privacy Policy | ${fest.name}`;

export const Route = createFileRoute("/privacy-policy")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: policies.privacy.intro },
      { property: "og:title", content: title },
      { property: "og:description", content: policies.privacy.intro },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "/privacy-policy" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/privacy-policy" }],
  }),
  component: () => <PolicyPage policy={policies.privacy} />,
});
