import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import { getLegalDoc } from "@/content/legal";
import { LegalDocument } from "@/content/legal/LegalDocument";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/terms">): Promise<Metadata> {
  const { locale } = await params;
  const doc = getLegalDoc("terms", locale);
  return { title: doc.title, description: doc.description };
}

export default function TermsPage({ params }: PageProps<"/[locale]/terms">) {
  const { locale } = use(params);
  setRequestLocale(locale);
  return <LegalDocument doc={getLegalDoc("terms", locale)} kind="terms" />;
}
