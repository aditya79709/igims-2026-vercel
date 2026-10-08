import { directorMessage } from "@/data/festData";

export function DirectorMessage() {
  return (
    <section
      id="director"
      className="home-section home-director-section home-chapter defer-paint relative overflow-hidden border-t border-border py-24 sm:py-28 lg:py-36"
    >
      <span aria-hidden="true" className="home-director-glow" />
      <span aria-hidden="true" className="home-chapter-watermark home-chapter-watermark-right">
        Message
      </span>
      <div className="home-director-layout reveal-on-scroll relative mx-auto grid max-w-7xl gap-10 px-5 lg:grid-cols-[minmax(19rem,0.72fr)_1.45fr] lg:items-center lg:gap-16">
        <div className="home-director-portrait home-reveal-item relative">
          {directorMessage.photo ? (
            <img
              src={directorMessage.photo}
              alt={directorMessage.name}
              loading="lazy"
              decoding="async"
              width={472}
              height={660}
              className="home-director-photo h-auto w-full object-cover object-top"
            />
          ) : (
            <div className="flex h-80 w-full flex-col items-center justify-center border border-dashed border-border bg-card px-6 text-center">
              <p className="font-display text-3xl text-primary">
                {directorMessage.name
                  .split(" ")
                  .slice(-2)
                  .map((w) => w[0])
                  .join("")}
              </p>
              <p className="mt-3 text-[0.6rem] uppercase tracking-[0.2em] text-muted-foreground">
                Official photograph coming soon
              </p>
            </div>
          )}
          <div className="home-director-portrait-label absolute inset-x-5 bottom-5 border border-accent/30 bg-background/88 p-4 backdrop-blur-md">
            <p className="font-display text-2xl text-foreground">{directorMessage.name}</p>
            <p className="mt-1 text-[0.54rem] uppercase tracking-[0.22em] text-accent">
              {directorMessage.designation}
            </p>
          </div>
        </div>

        <div className="home-director-message home-reveal-item relative border-y border-border bg-card/45 px-0 py-10 sm:px-10 lg:px-14 lg:py-12">
          <div className="flex items-center justify-between gap-4">
            <p className="home-section-kicker">Director&apos;s message · Summary</p>
            <span className="text-[0.56rem] uppercase tracking-[0.24em] text-muted-foreground">
              Office of the Director · IGIMS
            </span>
          </div>
          <h2 className="mt-10 max-w-3xl font-display text-4xl leading-[1.08] tracking-wide text-foreground sm:text-5xl lg:text-6xl">
            A platform where creativity meets intellect.
          </h2>
          <p className="mt-8 max-w-3xl text-[0.95rem] leading-8 text-muted-foreground">
            {directorMessage.message}
          </p>
          <div className="mt-10 flex items-end justify-between gap-6 border-t border-border/70 pt-6">
            <div>
              <p className="font-display text-2xl text-foreground">{directorMessage.name}</p>
              <p className="mt-1 text-[0.56rem] uppercase tracking-[0.2em] text-muted-foreground">
                {directorMessage.designation}
              </p>
            </div>
            <span aria-hidden="true" className="font-display text-5xl text-primary/35">
              2026
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
