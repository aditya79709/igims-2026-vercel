import { PageShell } from "@/components/site/PageShell";

type Policy = {
  title: string;
  intro: string;
  sections: { heading: string; body: string }[];
};

export function PolicyPage({ policy }: { policy: Policy }) {
  return (
    <PageShell eyebrow="Legal" title={policy.title} description={policy.intro}>
      <div className="grid gap-px bg-border md:grid-cols-2">
        {policy.sections.map((s) => (
          <section key={s.heading} className="bg-background p-7">
            <h2 className="font-display text-2xl text-foreground">{s.heading}</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
          </section>
        ))}
      </div>
    </PageShell>
  );
}
