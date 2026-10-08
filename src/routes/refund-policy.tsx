import { createFileRoute } from "@tanstack/react-router";

import { PolicyPage } from "@/components/site/PolicyPage";
import { fest, policies } from "@/data/festData";

const title = `Refund Policy | ${fest.name}`;

export const Route = createFileRoute("/refund-policy")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: policies.refund.intro },
      { property: "og:title", content: title },
      { property: "og:description", content: policies.refund.intro },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "/refund-policy" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/refund-policy" }],
  }),
  component: () => <PolicyPage policy={policies.refund} />,
});
