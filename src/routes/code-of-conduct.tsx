import { createFileRoute } from "@tanstack/react-router";

import { PolicyPage } from "@/components/site/PolicyPage";
import { fest, policies } from "@/data/festData";

const title = `Code of Conduct | ${fest.name}`;

export const Route = createFileRoute("/code-of-conduct")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: policies.conduct.intro },
      { property: "og:title", content: title },
      { property: "og:description", content: policies.conduct.intro },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "/code-of-conduct" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/code-of-conduct" }],
  }),
  component: () => <PolicyPage policy={policies.conduct} />,
});
