import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import { getLegalDoc } from "@/content/legal";
import { LegalDocument } from "@/content/legal/LegalDocument";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/privacy">): Promise<Metadata> {
  const { locale } = await params;
  const doc = getLegalDoc("privacy", locale);
  return { title: doc.title, description: doc.description };
}

export default function PrivacyPage({ params }: PageProps<"/[locale]/privacy">) {
  const { locale } = use(params);
  setRequestLocale(locale);
  return <LegalDocument doc={getLegalDoc("privacy", locale)} kind="privacy" />;
}
