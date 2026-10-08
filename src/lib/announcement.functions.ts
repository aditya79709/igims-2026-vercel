import { createServerFn } from "@tanstack/react-start";
import { setResponseHeaders } from "@tanstack/react-start/server";

export const getActiveSiteAnnouncements = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeaders(
    new Headers({
      "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=300",
    }),
  );

  try {
    const { loadPublicAnnouncements } = await import("@/lib/announcement.server");
    return { announcements: await loadPublicAnnouncements() };
  } catch (error) {
    console.error("[Announcements] Website message service unavailable", error);
    return { announcements: [] };
  }
});
