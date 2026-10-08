import { Link } from "@tanstack/react-router";

import { pronites } from "@/data/festData";

export function PronitesTeaser() {
  const announced = pronites.items.filter((a) => a.announced);

  return (
    <section id="pronites-teaser" className="relative overflow-hidden border-t border-border py-24">
      <span
        aria-hidden="true"
        className="animate-spotlight pointer-events-none absolute left-1/2 top-0 h-[34rem] w-[34rem] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl"
      />
      <div className="reveal-on-scroll relative mx-auto max-w-7xl px-5">
        <p className="text-[0.65rem] uppercase tracking-[0.35em] text-primary">After dark</p>
        <h2 className="mt-4 font-display text-5xl tracking-wide text-foreground">
          {pronites.heading}
        </h2>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">{pronites.description}</p>

        {announced.length === 0 ? (
          <div className="mt-12 grid gap-5 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="flex h-64 flex-col items-center justify-center border border-dashed border-border bg-card px-6 text-center"
              >
                <span className="font-display text-2xl tracking-[0.14em] text-accent">
                  Lineup revealing soon
                </span>
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  {pronites.emptyState}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-12 grid gap-5 sm:grid-cols-3">
            {announced.slice(0, 3).map((a) => (
              <article key={a.name} className="border border-border bg-card p-7">
                <span className="text-[0.58rem] uppercase tracking-[0.28em] text-primary">
                  {a.type}
                </span>
                <h3 className="mt-3 font-display text-2xl text-foreground">{a.name}</h3>
                <p className="mt-2 text-xs text-muted-foreground">
                  {a.performanceDate ?? "Date to be announced"}
                </p>
              </article>
            ))}
          </div>
        )}

        <div className="mt-8 flex flex-wrap gap-3 text-xs text-muted-foreground">
          {pronites.pastEditions.map((p) => (
            <span key={p.edition} className="border border-border bg-card px-4 py-2">
              {p.edition}: {p.artists.slice(0, 3).join(", ")}
            </span>
          ))}
        </div>

        <div className="mt-10">
          <Link
            to="/pronites"
            className="inline-block border border-accent/50 px-8 py-3 text-[0.65rem] uppercase tracking-[0.3em] text-accent transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            Discover pronites
          </Link>
        </div>
      </div>
    </section>
  );
}
