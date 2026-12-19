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
      <ul className="list-disc space-y-2 pl-6 marker:text-orchid">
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
    <main className="mx-auto w-full max-w-[1200px] px-5 py-10 md:px-8 md:py-16">
      <div className="mx-auto max-w-[68ch]">
        <p className="mb-8 text-sm font-semibold tracking-wide text-violet uppercase">
          <Link href="/" className="hover:underline">
            Joyband
          </Link>
          <span aria-hidden="true" className="px-2 text-line-strong">
            /
          </span>
          <span className="text-muted">{doc.title}</span>
        </p>

        <article aria-labelledby="legal-title" className="text-base leading-[1.75] text-ink">
          <header className="mb-10 border-b border-line pb-8">
            <h1
              id="legal-title"
              className="tracking-tight text-5xl leading-[1.05] font-semibold text-ink md:text-6xl"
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
            className="my-10 rounded-lg border border-line bg-tile px-6 py-5"
          >
            <h2
              id="legal-toc"
              className="mb-3 text-xs font-semibold tracking-wide text-violet uppercase"
            >
              {doc.tocLabel}
            </h2>
            <ol className="list-decimal space-y-1.5 pl-5 text-sm marker:text-muted">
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
                className="tracking-tight text-3xl leading-tight font-semibold text-ink md:text-4xl"
              >
                <span className="mr-2 text-orchid">{index + 1}.</span>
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
