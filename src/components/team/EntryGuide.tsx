import { BookOpen, Download, ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import guideData from "@/data/teamEntryGuide.json";
import "./entry-guide.css";

const pdf = "/guides/cerebrexia-team-entry-guide.pdf";
type GuideSection = {
  title: string;
  paragraphs?: string[];
  headers?: string[];
  rows?: string[][];
  paragraphsAfter?: string[];
};
const guide: {
  title: string;
  subtitle: string;
  version: string;
  pages: { title: string; intro: string; sections: GuideSection[] }[];
} = guideData;

export function EntryGuide() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className="entry-guide-trigger" disabled={!ready}>
          <BookOpen size={18} /> Entry guide
        </button>
      </DialogTrigger>
      <DialogContent className="entry-guide-dialog">
        <DialogHeader>
          <DialogTitle>{guide.title}</DialogTitle>
          <DialogDescription>{guide.subtitle}</DialogDescription>
        </DialogHeader>
        <div className="entry-guide-downloads">
          <a href={pdf} target="_blank" rel="noreferrer">
            <ExternalLink size={16} /> Open PDF
          </a>
          <a href={pdf} download="CEREBREXIA-Team-Entry-Guide.pdf">
            <Download size={16} /> Download PDF
          </a>
        </div>
        <div className="entry-guide-reader" tabIndex={0} aria-label="Team entry manual">
          <p><strong>Daily admission · 18–20 December 2026.</strong> Each personal QR admits once on each included date, across all gates. Yesterday’s entry does not reset or disappear. Dates are checked by the server in IST; selecting another day cannot override this rule. A duplicate shows the original gate, staff member and time. No connection or an unconfirmed result means do not admit until verification succeeds.</p>
          {guide.pages.map((page, index) => (
            <details key={page.title} open={index === 0}>
              <summary>
                <span>0{index + 1}</span>
                {page.title}
              </summary>
              <p>{page.intro}</p>
              {page.sections.map((section) => (
                <section key={section.title}>
                  <h3>{section.title}</h3>
                  {section.paragraphs?.map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                  {section.rows ? (
                    <dl className="entry-guide-facts">
                      {section.rows.map(([label, text]) => (
                        <div key={label}>
                          <dt>{label}</dt>
                          <dd>{text}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                  {section.paragraphsAfter?.map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                </section>
              ))}
            </details>
          ))}
          <p className="entry-guide-version">
            CEREBREXIA 2026 · Updated {guide.version}. No passwords or private QR codes are included
            in this guide.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
