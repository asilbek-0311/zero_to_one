import { ArrowLeft, MapPin, Star, UtensilsCrossed } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BookingSection, BookingSectionSkeleton } from "@/components/public/booking/BookingSection";
import { BranchPicker, RestaurantAbout, RestaurantFacts } from "@/components/public/restaurant/RestaurantInfo";
import { BookCta } from "@/components/public/restaurant/BookCta";
import { ArtTile } from "@/components/art/ArtTile";
import { branchIndexOf, restaurantArt } from "@/components/art/cuisine-art";
import { BTN } from "@/components/ui/styles";
import { PhotoGallery } from "@/components/public/restaurant/PhotoGallery";
import { Link } from "@/i18n/navigation";
import { restaurantJsonLd } from "@/lib/restaurants/json-ld";
import { CUISINES, formatRating, isKnown, pickLocalized, type PublicLocale } from "@/lib/restaurants/presentation";
import { getBranchBySlug, listPublishedBranches, showDemo } from "@/lib/restaurants/queries";
import { jsonLdString, localizedPath, pageSeo, siteUrl } from "@/lib/restaurants/seo";
import { absoluteImageUrl } from "@/lib/media/rules";

/** Pre-render only the top branches at build time; the rest cache on first visit. */
const STATIC_BRANCH_LIMIT = 24;

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const branches = await listPublishedBranches(showDemo());
  return branches.slice(0, STATIC_BRANCH_LIMIT).map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/r/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  const branch = await getBranchBySlug(slug, showDemo());
  const t = await getTranslations({ locale, namespace: "Restaurant" });
  if (!branch) return { title: t("notFound"), robots: { index: false } };

  const tx = await getTranslations({ locale, namespace: "Taxonomy" });
  const cuisines = branch.cuisines.filter((c) => isKnown(CUISINES, c)).map((c) => tx(`cuisine.${c}`));
  const title = t("metaTitle", { name: branch.name });
  const description = t("metaDescription", {
    name: branch.name,
    district: branch.district ?? branch.city,
    cuisines: cuisines.join(", "),
  });
  return {
    title: { absolute: title },
    description,
    ...pageSeo(locale, `/r/${slug}`),
    openGraph: {
      title,
      description,
      type: "website",
      locale,
      url: localizedPath(locale, `/r/${slug}`),
      ...(branch.coverUrl ? { images: [{ url: absoluteImageUrl(branch.coverUrl, siteUrl()) }] } : {}),
    },
  };
}

type Props = PageProps<"/[locale]/r/[slug]">;

// Await params and check the branch before streaming so unknown slugs return a
// real HTTP 404 instead of streaming a 200 shell. Request-time slot availability
// stays behind its own <Suspense> boundary below.
export default async function RestaurantPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  const branch = await getBranchBySlug(slug, showDemo());
  if (!branch) notFound();

  const loc = locale as PublicLocale;
  const [t, tx, tb] = await Promise.all([
    getTranslations("Restaurant"),
    getTranslations("Taxonomy"),
    getTranslations("Booking"),
  ]);
  const cuisines = branch.cuisines.filter((c) => isKnown(CUISINES, c)).map((c) => tx(`cuisine.${c}`));
  const districtLabel = branch.district
    ? tx.has(`district.${branch.district}` as never)
      ? tx(`district.${branch.district}` as never)
      : branch.district
    : null;
  const jsonLd = restaurantJsonLd({
    name: branch.name,
    url: `${siteUrl()}${localizedPath(locale, `/r/${slug}`)}`,
    description: pickLocalized({ uz: branch.aboutUz, ru: branch.aboutRu, en: branch.aboutEn }, loc) || undefined,
    address: pickLocalized({ uz: branch.addressUz, ru: branch.addressRu, en: branch.addressEn }, loc) || undefined,
    city: branch.city,
    district: districtLabel,
    phone: branch.phone,
    lat: branch.lat,
    lng: branch.lng,
    cuisines,
    priceLevel: branch.priceLevel,
    hours: branch.hoursKnown ? branch.hours : {},
    image: branch.coverUrl ? absoluteImageUrl(branch.coverUrl, siteUrl()) : null,
    menuUrl: branch.menuUrl,
  });

  return (
    <main className="mx-auto max-w-[1240px] px-5 pb-20 md:px-8 lg:pb-0">
      <article aria-labelledby="restaurant-title">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />

        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-8 lg:grid-cols-[minmax(0,1fr)_416px] lg:gap-y-12">
          <header className="lg:col-start-1">
            <ArtTile
              art={restaurantArt(branch.cuisines, branchIndexOf(branch.name, branch.siblings.map((s) => s.name)))}
              photoUrl={branch.coverUrl}
              sizes="(min-width: 1024px) 760px, 94vw"
              eager
              className="-mx-2 aspect-[4/3] rounded-xl sm:mx-0 sm:aspect-[16/9]"
              objectClassName="w-[72%] sm:w-[54%]"
              shapeClassName="-right-[10%] -bottom-[34%] h-[130%]"
            >
              <Link href="/" className={`${BTN.white} absolute top-4 left-4 pl-4 md:top-6 md:left-6`}>
                <ArrowLeft aria-hidden size={19} strokeWidth={2.4} /> {t("back")}
              </Link>
            </ArtTile>

            <div className="mt-6 flex flex-col gap-3 md:mt-8">
              <h1 id="restaurant-title" className="type-h1">
                {branch.name}
              </h1>
              <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px] font-medium text-ink-2 md:text-base">
                {branch.rating && (
                  <li className="flex items-center gap-1.5 font-bold text-ink tabular" aria-label={`${t("rating")}: ${formatRating(branch.rating)}`}>
                    <Star aria-hidden size={18} className="fill-alert-dot text-alert-dot" /> {formatRating(branch.rating)}
                  </li>
                )}
                {cuisines.length > 0 && (
                  <li className="flex items-center gap-1.5">
                    <UtensilsCrossed aria-hidden size={18} strokeWidth={2.1} /> {cuisines.join(", ")}
                  </li>
                )}
                {districtLabel && (
                  <li className="flex items-center gap-1.5">
                    <MapPin aria-hidden size={18} strokeWidth={2.1} /> {districtLabel}
                  </li>
                )}
              </ul>
              {branch.isDemo && <p className="mt-1 w-fit rounded-sm bg-surface px-4 py-2.5 text-sm text-muted">{t("demoNote")}</p>}
            </div>
          </header>

          <aside
            id="book"
            aria-labelledby="book-title"
            className="scroll-mt-5 rounded-xl bg-surface p-5 sm:p-7 lg:sticky lg:top-22 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto"
          >
            <h2 id="book-title" tabIndex={-1} className="type-h2 mb-5 outline-none">
              {tb("title")}
            </h2>
            <Suspense fallback={<BookingSectionSkeleton label={tb("loadingSlots")} />}>
              <BookingSection branch={branch} locale={loc} searchParams={searchParams} />
            </Suspense>
          </aside>

          <div className="flex flex-col gap-10 md:gap-12 lg:col-start-1">
            <PhotoGallery
              photos={branch.photos}
              labels={{
                title: t("gallery"),
                open: t("galleryOpen", { n: "{n}" }),
                photoAlt: t("photoAlt", { name: branch.name, n: "{n}" }),
                dialog: t("lightboxLabel", { name: branch.name }),
                close: t("close"),
                prev: t("prev"),
                next: t("next"),
                counter: t("counter", { n: "{n}", total: "{total}" }),
              }}
            />
            <BranchPicker branch={branch} />
            <RestaurantAbout branch={branch} locale={loc} />
            <RestaurantFacts branch={branch} locale={loc} />
          </div>
        </div>

        <BookCta label={t("bookCta")} />
      </article>
    </main>
  );
}
