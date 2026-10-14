type MessageWindow = { is_active: boolean; starts_at: string; ends_at: string | null };

/** Match the public message window without changing stored dates or flags. */
export function messageDisplayStatus(message: MessageWindow, now = Date.now()) {
  const starts = Date.parse(message.starts_at);
  const ends = message.ends_at === null ? null : Date.parse(message.ends_at);
  if (!Number.isFinite(starts) || (ends !== null && (!Number.isFinite(ends) || ends < starts)))
    return "Schedule unavailable";
  if (ends !== null && ends <= now) return "Expired";
  if (!message.is_active) return "Inactive";
  if (starts > now) return "Scheduled";
  return "Live";
}

export function canEnableMessage(message: MessageWindow, now = Date.now()) {
  return messageDisplayStatus({ ...message, is_active: true }, now) === "Live";
}
