import { privacyRu } from "./privacy.ru";
import { privacyUz } from "./privacy.uz";
import { termsRu } from "./terms.ru";
import { termsUz } from "./terms.uz";
import type { LegalDoc, LegalKind } from "./types";

const DOCS: Record<LegalKind, { uz: LegalDoc; ru: LegalDoc }> = {
  privacy: { uz: privacyUz, ru: privacyRu },
  terms: { uz: termsUz, ru: termsRu },
};

/** Uzbek and Russian are authored; every other locale (en) falls back to Russian. */
export function getLegalDoc(kind: LegalKind, locale: string): LegalDoc {
  return locale === "uz" ? DOCS[kind].uz : DOCS[kind].ru;
}

export type { LegalDoc, LegalKind } from "./types";
