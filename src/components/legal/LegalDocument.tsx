import Link from "next/link";
import PageHeader from "@/components/ui/PageHeader";
import type { LegalDocument as LegalDocumentData } from "@/lib/legal";

// Shared layout for the Privacy Policy and Terms & Conditions. Section
// numbers are real here - legal text is cross-referenced by clause - so they
// are rendered, unlike the decorative counters elsewhere on the site.
export default function LegalDocument({
  doc,
  other,
}: {
  doc: LegalDocumentData;
  other: { label: string; href: string };
}) {
  return (
    <div className="bg-continuous-light">
      <PageHeader
        eyebrow={doc.eyebrow}
        title={
          <>
            {doc.title.lead} <span className="text-vblue italic">{doc.title.accent}</span>
          </>
        }
        subtitle={doc.subtitle}
      />

      <article className="pb-20 sm:pb-28">
        <div className="mx-auto max-w-3xl px-6 lg:px-10">
          <p className="text-eyebrow text-[0.62rem] text-steel">Last updated {doc.updated}</p>
          <p className="mt-4 text-lg leading-relaxed text-navy">{doc.intro}</p>

          <div className="mt-10 flex flex-col">
            {doc.sections.map((section, i) => (
              <section
                key={section.title}
                className="section-divider py-8 first:pt-6"
                aria-labelledby={`clause-${i + 1}`}
              >
                <h2
                  id={`clause-${i + 1}`}
                  className="flex items-baseline gap-3 font-display text-[1.6rem] leading-tight text-navy sm:text-[1.85rem]"
                >
                  <span className="text-eyebrow text-[0.7rem] tabular-nums text-vblue">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {section.title}
                </h2>

                <div className="mt-4 flex flex-col gap-4 sm:pl-9">
                  {section.paragraphs?.map((paragraph) => (
                    <p key={paragraph} className="text-base leading-relaxed text-body">
                      {paragraph}
                    </p>
                  ))}

                  {section.items && (
                    <ul className="flex flex-col gap-2.5">
                      {section.items.map((item) => (
                        <li
                          key={item}
                          className="flex gap-3 text-base leading-relaxed text-body"
                        >
                          <span
                            aria-hidden="true"
                            className="mt-[0.7em] h-1 w-1 shrink-0 rounded-full bg-vblue/60"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {section.after?.map((paragraph) => (
                    <p key={paragraph} className="text-base leading-relaxed text-body">
                      {paragraph}
                    </p>
                  ))}

                  {section.link && (
                    <Link
                      href={section.link.href}
                      className="w-fit font-semibold text-vblue underline decoration-vblue/30 underline-offset-4 transition-colors hover:text-vblue-hover hover:decoration-vblue"
                    >
                      {section.link.label}
                    </Link>
                  )}
                </div>
              </section>
            ))}
          </div>

          <div className="section-divider flex flex-wrap items-center justify-between gap-3 pt-8">
            <Link
              href="/contact"
              className="text-eyebrow text-[0.68rem] text-steel transition-colors hover:text-vblue"
            >
              Questions? Contact us
            </Link>
            <Link
              href={other.href}
              className="text-eyebrow text-[0.68rem] text-vblue transition-colors hover:text-vblue-hover"
            >
              Also read: {other.label} &rarr;
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}
