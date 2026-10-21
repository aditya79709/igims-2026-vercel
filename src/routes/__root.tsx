import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import imageryCss from "@/components/site/festival-imagery.css?url";
import editionCss from "@/components/site/edition.css?url";
import cinematicCss from "@/components/site/edition-cinematic.css?url";
import galleryCss from "@/components/site/edition-gallery.css?url";
import mobileNavCss from "@/components/site/edition-mobile-nav.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { SiteAnnouncement } from "@/components/site/SiteAnnouncement";
import { MotionOrchestrator } from "@/components/site/MotionOrchestrator";
import { getActiveSiteAnnouncements } from "@/lib/announcement.functions";
import { openingBootstrap } from "@/components/motion/opening-bootstrap";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: () => getActiveSiteAnnouncements(),
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "CEREBREXIA | Annual Fest of IGIMS Patna" },
      {
        name: "description",
        content:
          "Explore CEREBREXIA, the annual socio-cultural and academic fest of IGIMS Patna. Discover events, performances, registration, accommodation and fest announcements.",
      },
      { property: "og:site_name", content: "CEREBREXIA" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: "CEREBREXIA | Annual Fest of IGIMS Patna" },
      { name: "twitter:title", content: "CEREBREXIA | Annual Fest of IGIMS Patna" },
      {
        property: "og:description",
        content:
          "Explore CEREBREXIA, the annual socio-cultural and academic fest of IGIMS Patna. Discover events, performances, registration, accommodation and fest announcements.",
      },
      {
        name: "twitter:description",
        content:
          "Explore CEREBREXIA, the annual socio-cultural and academic fest of IGIMS Patna. Discover events, performances, registration, accommodation and fest announcements.",
      },
      {
        property: "og:image",
        content: "https://www.cognitoresources.in.net/og-royal.jpg",
      },
      {
        name: "twitter:image",
        content: "https://www.cognitoresources.in.net/og-royal.jpg",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "stylesheet", href: imageryCss },
      { rel: "stylesheet", href: editionCss },
      { rel: "stylesheet", href: cinematicCss },
      { rel: "stylesheet", href: galleryCss },
      { rel: "stylesheet", href: mobileNavCss },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "icon", href: "/favicon-royal.png", type: "image/png" },
    ],
  }),

  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: openingBootstrap }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { announcements } = Route.useLoaderData();

  return (
    <QueryClientProvider client={queryClient}>
      <MotionOrchestrator />
      <SiteAnnouncement announcements={announcements} />
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}
