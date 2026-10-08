import { createFileRoute, redirect } from "@tanstack/react-router";

// Keep bookmarked links working, including client-side navigation from older pages.
export const Route = createFileRoute("/staff/scanner")({
  beforeLoad: ({ location }) => {
    throw redirect({
      href: `/team/scanner${location.searchStr}${location.hash ? `#${encodeURIComponent(location.hash)}` : ""}`,
      replace: true,
      statusCode: 308,
    });
  },
});
