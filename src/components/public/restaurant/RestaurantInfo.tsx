import { AtSign, Banknote, BookOpen, Phone, Shirt, Wallet, type LucideIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Object3D } from "@/components/art/Object3D";
import { Shape } from "@/components/art/shapes";
import { BTN, PILL } from "@/components/ui/styles";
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

const textLink = "rounded-sm text-olive underline-offset-4 hover:underline";

export async function RestaurantAbout({ branch, locale }: InfoProps) {
  const t = await getTranslations("Restaurant");
  const tx = await getTranslations("Taxonomy");
  const about = pickLocalized({ uz: branch.aboutUz, ru: branch.aboutRu, en: branch.aboutEn }, locale);
  const description = pickLocalized({ uz: branch.descriptionUz, ru: branch.descriptionRu, en: branch.descriptionEn }, locale);
  const perks = Object.entries(branch.perks).filter(([key]) => isKnown(OCCASIONS, key));

  return (
    <>
      {(about || description || branch.features.length > 0) && (
        <section aria-labelledby="about-title" className="flex flex-col gap-4">
          <h2 id="about-title" className="type-h2">
            {t("about")}
          </h2>
          {description && <p className="max-w-[62ch] text-lg leading-relaxed">{description}</p>}
          {about && <p className="max-w-[62ch] text-base leading-relaxed text-muted">{about}</p>}
          {branch.features.length > 0 && (
            <ul aria-label={t("features")} className="mt-1 flex flex-wrap gap-2">
              {branch.features.map((f) => (
                <li key={f} className="rounded-full bg-surface px-4.5 py-2.5 text-sm font-semibold">
                  {tx.has(`feature.${f}`) ? tx(`feature.${f}`) : f}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {perks.length > 0 && (
        <section aria-labelledby="perks-title" className="flex items-center gap-5 overflow-hidden rounded-xl bg-surface p-6 sm:gap-8 sm:p-8">
          <div className="min-w-0 flex-1">
            <h2 id="perks-title" className="type-h2">
              {t("perksTitle")}
            </h2>
            <dl className="mt-4 flex flex-col gap-3">
              {perks.map(([occasion, text]) => (
                <div key={occasion}>
                  <dt className="text-sm text-muted">{tx(`occasion.${occasion}`)}</dt>
                  <dd className="text-base leading-snug font-semibold">{localizePerk(text, locale)}</dd>
                </div>
              ))}
            </dl>
          </div>
          <Object3D name="cake" sizes="200px" className="w-28 shrink-0 sm:w-44" />
        </section>
      )}
    </>
  );
}

interface Fact {
  key: string;
  Icon: LucideIcon;
  label: string;
  value: ReactNode;
}

export async function RestaurantFacts({ branch, locale }: InfoProps) {
  const t = await getTranslations("Restaurant");
  const tx = await getTranslations("Taxonomy");
  const tw = await getTranslations("Weekday");
  const address = pickLocalized({ uz: branch.addressUz, ru: branch.addressRu, en: branch.addressEn }, locale);
  const price = clampPriceLevel(branch.priceLevel);
  const geo = branch.lat !== null && branch.lng !== null ? { lat: branch.lat, lng: branch.lng } : null;

  const facts: Fact[] = [];
  if (branch.phone) {
    facts.push({
      key: "phone",
      Icon: Phone,
      label: t("phone"),
      value: (
        <a href={`tel:${branch.phone.replace(/[^\d+]/g, "")}`} className={textLink}>
          {branch.phone}
        </a>
      ),
    });
  }
  if (branch.avgBillUzs) {
    facts.push({ key: "bill", Icon: Banknote, label: t("avgBill"), value: t("avgBillValue", { amount: formatUzs(branch.avgBillUzs) }) });
  }
  if (price) facts.push({ key: "price", Icon: Wallet, label: t("priceLevel"), value: `${tx(`price.${price}`)}, ${"$".repeat(price)}` });
  if (branch.dressCode) facts.push({ key: "dress", Icon: Shirt, label: t("dressCode"), value: branch.dressCode });
  if (branch.instagram) {
    facts.push({
      key: "ig",
      Icon: AtSign,
      label: t("instagram"),
      value: (
        <a href={`https://instagram.com/${encodeURIComponent(branch.instagram)}`} target="_blank" rel="noopener noreferrer" className={textLink}>
          {branch.instagram}
        </a>
      ),
    });
  }

  return (
    <>
      {(address || geo) && (
        <section aria-labelledby="address-title" className="relative isolate grid gap-6 overflow-hidden rounded-xl bg-art-wood p-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-8">
          <Shape name="circle" className="absolute -right-16 -bottom-28 -z-10 h-80 text-art-wood-2" />
          <div className="flex flex-col items-start gap-5">
            <div className="rounded-lg bg-surface px-5 py-4">
              <h2 id="address-title" className="text-sm text-muted">
                {t("address")}
              </h2>
              <p className="mt-0.5 text-lg leading-snug font-bold">{address || branch.district || branch.city}</p>
            </div>
            {geo && (
              <div className="flex flex-wrap gap-2" aria-label={t("maps")} role="group">
                <a href={`https://yandex.uz/maps/?pt=${geo.lng},${geo.lat}&z=17&l=map`} target="_blank" rel="noopener noreferrer" className={BTN.primary}>
                  {t("yandexMaps")}
                </a>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${geo.lat},${geo.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${BTN.white} min-h-14`}
                >
                  {t("googleMaps")}
                </a>
              </div>
            )}
          </div>
          <Object3D name="pin" sizes="180px" className="hidden w-40 sm:block" />
        </section>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 sm:grid-cols-2 sm:gap-4">
        {facts.length > 0 && (
          <section aria-labelledby="facts-title" className="flex flex-col gap-4">
            <h2 id="facts-title" className="type-h2">
              {t("facts")}
            </h2>
            <dl className="flex-1 rounded-lg bg-surface px-5 py-2">
              {facts.map(({ key, Icon, label, value }) => (
                <div key={key} className="flex items-center gap-4 border-b border-line py-3.5 last:border-0">
                  <Icon aria-hidden size={22} strokeWidth={2.1} className="shrink-0" />
                  <div className="min-w-0">
                    <dt className="text-sm text-muted">{label}</dt>
                    <dd className="truncate text-base font-semibold">{value}</dd>
                  </div>
                </div>
              ))}
            </dl>
            {branch.menuUrl && (
              <a href={branch.menuUrl} target="_blank" rel="noopener noreferrer" className={BTN.white}>
                <BookOpen aria-hidden size={19} strokeWidth={2.2} /> {t("menu")}
              </a>
            )}
          </section>
        )}

        {branch.hoursKnown && (
          <section aria-labelledby="hours-title" className="flex flex-col gap-4">
            <h2 id="hours-title" className="type-h2">
              {t("hours")}
            </h2>
            <table className="w-full flex-1 rounded-lg bg-surface text-[15px]">
              <tbody>
                {WEEKDAYS.map((day) => {
                  const intervals = branch.hours[day] ?? [];
                  return (
                    <tr key={day} className="border-b border-line last:border-0">
                      <th scope="row" className="py-3 pl-5 text-left font-normal text-ink-2">
                        {tw(day)}
                      </th>
                      <td className="py-3 pr-5 text-right font-semibold tabular">
                        {intervals.length === 0 ? (
                          <span className="text-muted">{t("closed")}</span>
                        ) : (
                          intervals.map((i) => (
                            <span key={i.open} className="block">
                              {i.open}–{i.close}
                            </span>
                          ))
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}
      </div>
    </>
  );
}

export async function BranchPicker({ branch }: { branch: BranchDetail }) {
  if (branch.siblings.length === 0) return null;
  const t = await getTranslations("Restaurant");
  return (
    <nav aria-labelledby="branches-title" className="flex flex-col gap-4">
      <div>
        <h2 id="branches-title" className="type-h2">
          {t("branches")}
        </h2>
        <p className="mt-1 text-[15px] text-muted">{t("branchesHint")}</p>
      </div>
      <ul className="flex flex-wrap gap-2">
        <li>
          <span aria-current="page" className={`${PILL.base} ${PILL.on}`}>
            {branch.district ?? branch.name}
            <span className="sr-only">({t("currentBranch")})</span>
          </span>
        </li>
        {branch.siblings.map((s) => (
          <li key={s.slug}>
            <Link href={`/r/${s.slug}`} className={`${PILL.base} ${PILL.off}`}>
              {s.district ?? s.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
