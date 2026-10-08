import { useState } from "react";
import { AlertTriangle, BellRing, CheckCircle2, Info, X } from "lucide-react";

import type { getActiveSiteAnnouncements } from "@/lib/announcement.functions";

type Announcement = Awaited<ReturnType<typeof getActiveSiteAnnouncements>>["announcements"][number];

const toneStyles = {
  info: "border-sky-400/45 bg-sky-950/95 text-sky-50",
  important: "border-amber-400/45 bg-amber-950/95 text-amber-50",
  urgent: "border-primary/55 bg-red-950/95 text-red-50",
  success: "border-emerald-400/45 bg-emerald-950/95 text-emerald-50",
} as const;

const toneIcons = {
  info: Info,
  important: BellRing,
  urgent: AlertTriangle,
  success: CheckCircle2,
} as const;

export function SiteAnnouncement({ announcements }: { announcements: Announcement[] }) {
  const [dismissedId, setDismissedId] = useState<string | null>(null);
  const announcement = announcements.find((item) => item.id !== dismissedId);
  if (!announcement) return null;

  const tone = announcement.tone as keyof typeof toneStyles;
  const Icon = toneIcons[tone] ?? Info;

  return (
    <aside
      aria-live="polite"
      aria-label="Website announcement"
      className={`fixed inset-x-3 top-20 z-[65] mx-auto max-w-3xl rounded-xl border shadow-2xl backdrop-blur-xl sm:top-24 ${toneStyles[tone] ?? toneStyles.info}`}
    >
      <div className="flex items-start gap-3 px-4 py-3 sm:items-center sm:px-5">
        <Icon size={18} className="mt-0.5 shrink-0 sm:mt-0" aria-hidden />
        <p className="min-w-0 flex-1 text-sm leading-relaxed">
          {announcement.message}
          {announcement.link_url && announcement.link_label ? (
            <a
              href={announcement.link_url}
              className="ml-2 inline-block font-semibold underline underline-offset-4"
            >
              {announcement.link_label}
            </a>
          ) : null}
        </p>
        <button
          type="button"
          aria-label="Dismiss announcement"
          onClick={() => setDismissedId(announcement.id)}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-current/25 transition hover:bg-white/10"
        >
          <X size={16} aria-hidden />
        </button>
      </div>
    </aside>
  );
}
