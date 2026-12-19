import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BookingSection, BookingSectionSkeleton } from "@/components/public/booking/BookingSection";
import { BranchPicker, RestaurantAbout, RestaurantFacts } from "@/components/public/restaurant/RestaurantInfo";
import { CoverArt } from "@/components/public/CoverArt";
import { PhotoGallery } from "@/components/public/restaurant/PhotoGallery";
import { Link } from "@/i18n/navigation";
import { restaurantJsonLd } from "@/lib/restaurants/json-ld";
import { CUISINES, isKnown, pickLocalized, type PublicLocale } from "@/lib/restaurants/presentation";
import { getBranchBySlug, listPublishedBranches, showDemo } from "@/lib/restaurants/queries";
import { jsonLdString, localizedPath, pageSeo, siteUrl } from "@/lib/restaurants/seo";
import { absoluteImageUrl } from "@/lib/media/rules";

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const branches = await listPublishedBranches(showDemo());
  return branches.map((b) => ({ slug: b.slug }));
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
  const meta = [cuisines.join(", "), branch.district].filter(Boolean).join(" · ");
  const jsonLd = restaurantJsonLd({
    name: branch.name,
    url: `${siteUrl()}${localizedPath(locale, `/r/${slug}`)}`,
    description: pickLocalized({ uz: branch.aboutUz, ru: branch.aboutRu, en: branch.aboutEn }, loc) || undefined,
    address: pickLocalized({ uz: branch.addressUz, ru: branch.addressRu, en: branch.addressEn }, loc) || undefined,
    city: branch.city,
    district: branch.district,
    phone: branch.phone,
    lat: branch.lat,
    lng: branch.lng,
    cuisines,
    priceLevel: branch.priceLevel,
    hours: branch.hours,
    image: branch.coverUrl ? absoluteImageUrl(branch.coverUrl, siteUrl()) : null,
    menuUrl: branch.menuUrl,
  });

  return (
    <main className="pb-24 lg:pb-0">
      <article aria-labelledby="restaurant-title">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />

        <CoverArt
          coverUrl={branch.coverUrl}
          toneKey={branch.restaurantSlug}
          name={branch.restaurantName}
          sizes="100vw"
          preload
          scrim
          initialClassName="text-[200px] md:text-[340px]"
          className="min-h-[300px] md:min-h-[400px]"
        >
          <div className="mx-auto flex min-h-[300px] max-w-[1200px] flex-col justify-between gap-10 px-5 pt-6 pb-8 md:min-h-[400px] md:px-8 md:pb-12">
            <Link
              href="/"
              className="flex h-11 w-fit items-center gap-2 rounded-full bg-ivory/90 px-4 text-sm font-semibold text-ink transition-colors hover:bg-ivory"
            >
              <span aria-hidden="true">←</span> {t("back")}
            </Link>
            <div className="flex flex-col gap-3 text-ivory">
              {branch.isDemo && (
                <span className="w-fit rounded-full border border-ivory/40 px-3 py-1 text-[11px] font-bold tracking-[0.1em] uppercase">
                  {t("demo")}
                </span>
              )}
              <h1 id="restaurant-title" className="max-w-3xl font-display text-[clamp(2.75rem,1.6rem+5vw,5.5rem)] leading-[0.92] font-semibold">
                {branch.name}
              </h1>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] text-ivory/85">
                <span>{meta}</span>
                {branch.rating && <span className="font-semibold text-gold-soft tabular">★ {branch.rating}</span>}
              </p>
            </div>
          </div>
        </CoverArt>

        <div className="mx-auto grid max-w-[1200px] grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-10 px-5 pt-8 md:px-8 md:pt-12 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className="flex flex-col gap-8 lg:col-start-1">
            {branch.isDemo && <p className="rounded-[14px] bg-cream px-4 py-3 text-sm text-muted">{t("demoNote")}</p>}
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
          </div>

          <aside
            id="book"
            aria-labelledby="book-title"
            className="scroll-mt-20 rounded-[24px] border border-hairline bg-surface p-5 shadow-[0_30px_60px_-40px_rgb(12_43_34/0.6)] lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start"
          >
            <h2 id="book-title" className="mb-5 font-display text-[34px] leading-none font-semibold text-green-950">
              {tb("title")}
            </h2>
            <Suspense fallback={<BookingSectionSkeleton label={tb("loadingSlots")} />}>
              <BookingSection branch={branch} locale={loc} searchParams={searchParams} />
            </Suspense>
          </aside>

          <div className="lg:col-start-1">
            <RestaurantFacts branch={branch} locale={loc} />
          </div>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-hairline bg-ivory/95 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
          <a
            href="#book"
            className="flex h-13 items-center justify-center rounded-[14px] bg-green-800 text-base font-semibold text-white transition-colors hover:bg-green-950"
          >
            {t("bookCta")}
          </a>
        </div>
      </article>
    </main>
  );
}
