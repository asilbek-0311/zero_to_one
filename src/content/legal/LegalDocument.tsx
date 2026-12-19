import { Link } from "@/i18n/navigation";
import type { ReactNode } from "react";
import { LEGAL_UPDATED } from "./entity";
import type { LegalBlock, LegalDoc, LegalKind } from "./types";

const EMAIL_PATTERN = /([^\s@()[\]]+@[^\s@()[\]]+\.[^\s@()[\]]*[^\s@()[\].,;:])/g;

/** Turns real e-mail addresses into mailto links; the bracketed placeholder is left as text. */
function withEmailLinks(text: string): ReactNode[] {
  return text.split(EMAIL_PATTERN).map((part, index) =>
    index % 2 === 1 ? (
      <a
        key={index}
        href={`mailto:${part}`}
        className="font-medium text-violet underline underline-offset-2 hover:text-ink"
      >
        {part}
      </a>
    ) : (
      part
    ),
  );
}

function Block({ block }: { block: LegalBlock }) {
  if (block.type === "ul") {
    return (
      <ul className="list-disc space-y-2 pl-6 marker:text-violet">
        {block.items.map((item) => (
          <li key={item}>{withEmailLinks(item)}</li>
        ))}
      </ul>
    );
  }
  return <p>{withEmailLinks(block.text)}</p>;
}

interface LegalDocumentProps {
  doc: LegalDoc;
  kind: LegalKind;
}

export function LegalDocument({ doc, kind }: LegalDocumentProps) {
  const relatedHref = kind === "privacy" ? "/terms" : "/privacy";

  return (
    <main className="mx-auto w-full max-w-[1240px] px-5 pt-4 md:px-8 md:pt-8">
      <div className="mx-auto max-w-[52rem] rounded-xl bg-surface px-5 py-8 sm:px-10 md:px-16 md:py-14">
        <article aria-labelledby="legal-title" className="text-base leading-[1.7] text-ink md:text-[17px]">
          <header className="mb-8">
            <h1
              id="legal-title"
              className="type-h1"
            >
              {doc.title}
            </h1>
            <p className="mt-4 text-sm text-muted">
              {doc.updatedLabel}: <time dateTime={LEGAL_UPDATED}>{LEGAL_UPDATED}</time>
            </p>
          </header>

          <div className="space-y-4">
            {doc.intro.map((text) => (
              <p key={text}>{withEmailLinks(text)}</p>
            ))}
          </div>

          <nav
            aria-labelledby="legal-toc"
            className="my-10 rounded-lg bg-tile px-6 py-6"
          >
            <h2
              id="legal-toc"
              className="type-h3 mb-3"
            >
              {doc.tocLabel}
            </h2>
            <ol className="list-decimal space-y-2 pl-5 text-[15px] marker:text-muted">
              {doc.sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="text-violet underline-offset-2 hover:text-ink hover:underline"
                  >
                    {section.heading}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          {doc.sections.map((section, index) => (
            <section
              key={section.id}
              id={section.id}
              aria-labelledby={`${section.id}-heading`}
              className="mt-12 scroll-mt-8 space-y-4"
            >
              <h2
                id={`${section.id}-heading`}
                className="type-h2"
              >
                <span className="mr-2 text-violet">{index + 1}.</span>
                {section.heading}
              </h2>
              {section.blocks.map((block, blockIndex) => (
                <Block key={blockIndex} block={block} />
              ))}
            </section>
          ))}
        </article>

        <footer className="mt-16 border-t border-line pt-6 text-sm">
          <Link
            href={relatedHref}
            className="font-medium text-violet underline underline-offset-2 hover:text-ink"
          >
            {doc.related.label}
          </Link>
        </footer>
      </div>
    </main>
  );
}
