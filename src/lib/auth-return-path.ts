const ALLOWED_AUTH_RETURN_PATHS = new Set(["/profile", "/register", "/team/scanner", "/staff/scanner"]);

export function safeAuthReturnPath(value: string | null | undefined, origin: string) {
  const candidate = value?.trim() || "/profile";

  try {
    if (
      !candidate.startsWith("/") ||
      candidate.startsWith("//") ||
      candidate.includes("\\") ||
      /%5c/i.test(candidate)
    ) {
      return "/profile";
    }

    const destination = new URL(candidate, origin);
    if (destination.origin !== origin || !ALLOWED_AUTH_RETURN_PATHS.has(destination.pathname)) {
      return "/profile";
    }

    const pathname = destination.pathname === "/staff/scanner" ? "/team/scanner" : destination.pathname;
    return `${pathname}${destination.search}`;
  } catch {
    return "/profile";
  }
}
