import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { WEEKDAYS } from "@/lib/hours";
import {
  clampPriceLevel,
  formatUzs,
  isKnown,
  localizePerk,
  OCCASIONS,
  pickLocalized,
  type PublicLocale,
} from "@/lib/restaurants/presentation";
import type { BranchDetail } from "@/lib/restaurants/queries";

interface InfoProps {
  branch: BranchDetail;
  locale: PublicLocale;
}

const h2 = "font-display text-3xl leading-none font-semibold text-green-950";

export async function RestaurantAbout({ branch, locale }: InfoProps) {
  const t = await getTranslations("Restaurant");
  const tx = await getTranslations("Taxonomy");
  const about = pickLocalized({ uz: branch.aboutUz, ru: branch.aboutRu, en: branch.aboutEn }, locale);
  const description = pickLocalized({ uz: branch.descriptionUz, ru: branch.descriptionRu, en: branch.descriptionEn }, locale);
  const perks = Object.entries(branch.perks).filter(([key]) => isKnown(OCCASIONS, key));

  return (
    <div className="flex flex-col gap-8">
      {branch.features.length > 0 && (
        <ul aria-label={t("features")} className="flex flex-wrap gap-2">
          {branch.features.map((f) => (
            <li key={f} className="rounded-full bg-cream px-3.5 py-1.5 text-[13px] font-semibold text-ink">
              {tx.has(`feature.${f}`) ? tx(`feature.${f}`) : f}
            </li>
          ))}
        </ul>
      )}

      {(about || description) && (
        <section aria-labelledby="about-title" className="flex flex-col gap-3">
          <h2 id="about-title" className={h2}>
            {t("about")}
          </h2>
          {description && <p className="text-lg leading-relaxed text-ink">{description}</p>}
          {about && <p className="text-[15px] leading-relaxed text-muted">{about}</p>}
        </section>
      )}

      {perks.length > 0 && (
        <section aria-labelledby="perks-title" className="relative overflow-hidden rounded-[20px] bg-gold-soft px-5 py-5">
          <h2 id="perks-title" className="text-xs font-bold tracking-[0.12em] text-gold-deep uppercase">
            {t("perksTitle")}
          </h2>
          <ul className="mt-3 flex flex-col gap-2.5">
            {perks.map(([occasion, text]) => (
              <li key={occasion} className="text-[15px] leading-snug">
                <span className="font-semibold">{tx(`occasion.${occasion}`)}</span>
                <span className="text-muted"> — </span>
                {localizePerk(text, locale)}
              </li>
            ))}
          </ul>
          <span aria-hidden="true" className="absolute -top-6 -right-3 font-display text-[120px] leading-none text-gold/15">
            ✦
          </span>
        </section>
      )}
    </div>
  );
}

export async function RestaurantFacts({ branch, locale }: InfoProps) {
  const t = await getTranslations("Restaurant");
  const tx = await getTranslations("Taxonomy");
  const tw = await getTranslations("Weekday");
  const address = pickLocalized({ uz: branch.addressUz, ru: branch.addressRu, en: branch.addressEn }, locale);
  const price = clampPriceLevel(branch.priceLevel);
  const geo = branch.lat !== null && branch.lng !== null ? { lat: branch.lat, lng: branch.lng } : null;

  const facts: { key: string; label: string; value: React.ReactNode }[] = [
    ...(address ? [{ key: "address", label: t("address"), value: address }] : []),
    ...(branch.phone
      ? [
          {
            key: "phone",
            label: t("phone"),
            value: (
              <a href={`tel:${branch.phone.replace(/[^\d+]/g, "")}`} className="text-green-800 underline-offset-4 hover:underline">
                {branch.phone}
              </a>
            ),
          },
        ]
      : []),
    ...(branch.avgBillUzs
      ? [{ key: "bill", label: t("avgBill"), value: t("avgBillValue", { amount: formatUzs(branch.avgBillUzs) }) }]
      : []),
    ...(price ? [{ key: "price", label: t("priceLevel"), value: `${"$".repeat(price)} · ${tx(`price.${price}`)}` }] : []),
    ...(branch.dressCode ? [{ key: "dress", label: t("dressCode"), value: branch.dressCode }] : []),
    ...(branch.instagram
      ? [
          {
            key: "ig",
            label: t("instagram"),
            value: (
              <a
                href={`https://instagram.com/${encodeURIComponent(branch.instagram)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-green-800 underline-offset-4 hover:underline"
              >
                @{branch.instagram}
              </a>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-2">
      <section aria-labelledby="facts-title">
        <h2 id="facts-title" className={h2}>
          {t("facts")}
        </h2>
        <dl className="mt-4 rounded-[18px] border border-hairline bg-surface px-4">
          {facts.map((f) => (
            <div key={f.key} className="flex justify-between gap-4 border-b border-cream py-3 text-sm last:border-0">
              <dt className="text-muted">{f.label}</dt>
              <dd className="text-right font-semibold">{f.value}</dd>
            </div>
          ))}
        </dl>
        {geo && (
          <div className="mt-3 flex flex-wrap gap-2" aria-label={t("maps")} role="group">
            <a
              href={`https://yandex.uz/maps/?pt=${geo.lng},${geo.lat}&z=17&l=map`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-11 items-center rounded-[12px] border border-hairline bg-surface px-4 text-sm font-semibold transition-colors hover:border-green-800"
            >
              {t("yandexMaps")}
            </a>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${geo.lat},${geo.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-11 items-center rounded-[12px] border border-hairline bg-surface px-4 text-sm font-semibold transition-colors hover:border-green-800"
            >
              {t("googleMaps")}
            </a>
          </div>
        )}
      </section>

      <section aria-labelledby="hours-title">
        <h2 id="hours-title" className={h2}>
          {t("hours")}
        </h2>
        <table className="mt-4 w-full overflow-hidden rounded-[18px] border border-hairline bg-surface text-sm">
          <tbody>
            {WEEKDAYS.map((day) => {
              const intervals = branch.hours[day] ?? [];
              return (
                <tr key={day} className="border-b border-cream last:border-0">
                  <th scope="row" className="px-4 py-2.5 text-left font-normal text-muted">
                    {tw(day)}
                  </th>
                  <td className="px-4 py-2.5 text-right font-semibold tabular">
                    {intervals.length === 0 ? t("closed") : intervals.map((i) => `${i.open}–${i.close}`).join(", ")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}

export async function BranchPicker({ branch }: { branch: BranchDetail }) {
  if (branch.siblings.length === 0) return null;
  const t = await getTranslations("Restaurant");
  return (
    <nav aria-labelledby="branches-title" className="flex flex-col gap-3">
      <div>
        <h2 id="branches-title" className="text-xs font-bold tracking-[0.12em] text-muted uppercase">
          {t("branches")}
        </h2>
        <p className="mt-1 text-sm text-muted">{t("branchesHint")}</p>
      </div>
      <ul className="flex flex-wrap gap-2">
        <li>
          <span
            aria-current="page"
            className="flex h-11 items-center gap-2 rounded-full bg-green-800 px-4 text-sm font-semibold text-white"
          >
            {branch.district ?? branch.name}
            <span className="sr-only">({t("currentBranch")})</span>
          </span>
        </li>
        {branch.siblings.map((s) => (
          <li key={s.slug}>
            <Link
              href={`/r/${s.slug}`}
              className="flex h-11 items-center rounded-full border border-hairline bg-surface px-4 text-sm font-semibold transition-colors hover:border-green-800 hover:text-green-800"
            >
              {s.district ?? s.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
