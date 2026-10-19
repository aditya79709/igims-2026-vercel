import type { ReactNode } from "react";

import { Navbar } from "@/components/site/Navbar";
import { Footer } from "@/components/site/Footer";

export function PageShell({
  eyebrow,
  title,
  description,
  mastheadVisual,
  mastheadActions,
  children,
  editorial = false,
  edition = false,
  className = "",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  mastheadVisual?: ReactNode;
  mastheadActions?: ReactNode;
  children?: ReactNode;
  editorial?: boolean;
  edition?: boolean;
  className?: string;
}) {
  const mastheadCopy = (
    <>
      {eyebrow && (
        <p className="festival-page-eyebrow text-[0.65rem] uppercase tracking-[0.35em] text-primary">
          {eyebrow}
        </p>
      )}
      <h1 className="festival-page-title mt-4 font-display text-5xl tracking-wide text-foreground sm:text-6xl">
        {title}
      </h1>
      {description && (
        <p className="festival-page-description mt-5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}
      {mastheadActions && <div className="festival-page-actions">{mastheadActions}</div>}
    </>
  );

  return (
    <div
      className={`festival-page-shell flex min-h-screen flex-col ${edition ? "edition-page" : ""} ${editorial ? "festival-page-shell--editorial" : ""} ${className}`}
    >
      <Navbar />
      <main className="flex-1">
        <section
          className={`festival-page-masthead border-b border-border bg-secondary/40 px-5 pb-16 pt-36 ${mastheadVisual ? "festival-page-masthead--with-visual" : ""}`}
        >
          <div
            className={`festival-page-masthead-inner mx-auto max-w-7xl animate-fade-up ${mastheadVisual ? "festival-page-masthead-inner--with-visual" : ""}`}
          >
            {edition ? <div className="edition-masthead-copy">{mastheadCopy}</div> : mastheadCopy}
            {mastheadVisual && (
              <div className="festival-page-masthead-visual">{mastheadVisual}</div>
            )}
          </div>
        </section>

        <div className="festival-page-content mx-auto max-w-7xl px-5 py-16">{children}</div>
      </main>
      <Footer />
    </div>
  );
}

export function ComingSoon({ message, note }: { message: string; note?: string }) {
  return (
    <div className="flex flex-col items-center justify-center border border-dashed border-border bg-card px-6 py-20 text-center">
      <p className="font-display text-3xl text-foreground sm:text-4xl">{message}</p>
      {note && <p className="mt-4 max-w-xl text-sm text-muted-foreground">{note}</p>}
    </div>
  );
}

export function InfoCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border border-border bg-card p-7">
      <p className="font-display text-2xl text-foreground">{title}</p>
      <div className="mt-4 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </div>
  );
}

export function TodoBadge({ label }: { label: string }) {
  return (
    <span className="inline-block border border-dashed border-primary/50 px-3 py-1 text-[0.6rem] uppercase tracking-[0.2em] text-primary">
      Pending confirmation — {label}
    </span>
  );
}

export function Bullets({ items }: { items: readonly string[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i} className="border-l-2 border-primary pl-4 text-sm text-muted-foreground">
          {i}
        </li>
      ))}
    </ul>
  );
}
