import { PageShell } from "@/components/site/PageShell";

type Policy = {
  title: string;
  intro: string;
  sections: { heading: string; body: string }[];
};

export function PolicyPage({ policy }: { policy: Policy }) {
  return (
    <PageShell edition editorial className="edition-policy" eyebrow="Legal" title={policy.title} description={policy.intro}>
      <div className="policy-reader">
        {policy.sections.map((s) => (
          <section key={s.heading} className="border-b border-border py-7">
            <h2 className="font-display text-2xl text-foreground">{s.heading}</h2>
            <p className="mt-3 text-base leading-7 text-muted-foreground">{s.body}</p>
          </section>
        ))}
      </div>
    </PageShell>
  );
}
