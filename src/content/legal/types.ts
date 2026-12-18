export type LegalBlock =
  | { readonly type: "p"; readonly text: string }
  | { readonly type: "ul"; readonly items: readonly string[] };

export interface LegalSection {
  readonly id: string;
  readonly heading: string;
  readonly blocks: readonly LegalBlock[];
}

export interface LegalDoc {
  readonly title: string;
  /** Used for the meta description. */
  readonly description: string;
  readonly updatedLabel: string;
  readonly tocLabel: string;
  /** Link to the sibling document (terms from privacy and the other way round). */
  readonly related: { readonly label: string };
  readonly intro: readonly string[];
  readonly sections: readonly LegalSection[];
}

export type LegalKind = "privacy" | "terms";
