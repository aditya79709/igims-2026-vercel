import type { Tables } from "@/integrations/supabase/types";
import { createPublicReadCache } from "@/lib/public-read-cache";

type PublicAnnouncement = Pick<
  Tables<"site_announcements">,
  "id" | "message" | "tone" | "link_label" | "link_url" | "ends_at" | "created_at"
>;
const read = createPublicReadCache<PublicAnnouncement[]>({
  ttlMs: 30_000,
  retryMs: 3_000,
  fallback: [],
});

export async function loadPublicAnnouncements() {
  const rows = await read(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date().toISOString();
    const { data, error } = await supabaseAdmin
      .from("site_announcements")
      .select("id, message, tone, link_label, link_url, ends_at, created_at")
      .eq("is_active", true)
      .lte("starts_at", now)
      .or(`ends_at.is.null,ends_at.gt.${now}`)
      .order("created_at", { ascending: false })
      .limit(1)
      .abortSignal(AbortSignal.timeout(1500));
    if (error) {
      console.warn("[Announcements] Optional message unavailable", error.code);
      throw new Error("Public announcement unavailable");
    }
    return data ?? [];
  });
  // A cached announcement must not survive its scheduled expiry.
  return rows.filter((row) => !row.ends_at || new Date(row.ends_at).getTime() > Date.now());
}
