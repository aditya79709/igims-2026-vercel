import "./lib/error-capture";

import { randomUUID } from "node:crypto";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com https://challenges.cloudflare.com",
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://*.r2.dev https://*.lovable.app https://*.lovable.dev https://*.googleusercontent.com",
  "media-src 'self' blob: https://*.lovable.app https://*.lovable.dev",
  "connect-src 'self' https://*.supabase.co https://*.razorpay.com https://challenges.cloudflare.com",
  "frame-src https://*.razorpay.com https://challenges.cloudflare.com https://www.google.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "upgrade-insecure-requests",
].join("; ");

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

function isRetiredAdminPath(pathname: string) {
  return /^\/(?:admin|magic)\/?$/i.test(pathname);
}

function withSecurityHeaders(request: Request, response: Response) {
  const headers = new Headers(response.headers);
  const requestUrl = new URL(request.url);
  headers.set("Content-Security-Policy", contentSecurityPolicy);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set(
    "Referrer-Policy",
    requestUrl.pathname.startsWith("/pass/") || requestUrl.pathname.startsWith("/staff/") || requestUrl.pathname.startsWith("/team/")
      ? "no-referrer"
      : headers.get("Referrer-Policy") || "strict-origin-when-cross-origin",
  );
  headers.set(
    "Permissions-Policy",
    `${requestUrl.pathname === "/team/scanner" ? "camera=(self)" : "camera=()"}, microphone=(), geolocation=(), browsing-topics=()`,
  );
  headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  headers.set("Cross-Origin-Resource-Policy", "same-origin");
  headers.set("Origin-Agent-Cluster", "?1");
  headers.set("X-Permitted-Cross-Domain-Policies", "none");
  headers.set("X-XSS-Protection", "0");
  headers.set("X-Request-ID", randomUUID());
  if (process.env.NODE_ENV === "production" && requestUrl.protocol === "https:") {
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }

  const pathname = requestUrl.pathname;
  if (
    pathname === "/cerebrexia-ops" ||
    isRetiredAdminPath(pathname) ||
    pathname === "/profile" ||
    pathname === "/auth/callback" ||
    pathname.startsWith("/staff/") ||
    pathname.startsWith("/team/") ||
    pathname.startsWith("/pass/") ||
    pathname.startsWith("/_serverFn/")
  ) {
    headers.set("Cache-Control", "private, no-store, max-age=0");
  }
  if (
    pathname === "/cerebrexia-ops" ||
    isRetiredAdminPath(pathname) ||
    pathname === "/profile" ||
    pathname === "/auth/callback" ||
    pathname.startsWith("/staff/") ||
    pathname.startsWith("/team/") ||
    pathname.startsWith("/pass/")
  ) {
    headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const requestUrl = new URL(request.url);
      if (requestUrl.pathname === "/staff/scanner" || requestUrl.pathname === "/staff/scanner/") {
        return withSecurityHeaders(request, new Response(null, {
          status: 308,
          headers: { Location: `/team/scanner${requestUrl.search}` },
        }));
      }
      if (isRetiredAdminPath(new URL(request.url).pathname)) {
        return withSecurityHeaders(
          request,
          new Response("Not Found", {
            status: 404,
            headers: { "content-type": "text/plain; charset=utf-8" },
          }),
        );
      }
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return withSecurityHeaders(request, await normalizeCatastrophicSsrResponse(response));
    } catch (error) {
      console.error(error);
      return withSecurityHeaders(
        request,
        new Response(renderErrorPage(), {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
    }
  },
};
