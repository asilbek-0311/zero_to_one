import { useTranslations } from "next-intl";
import { Object3D } from "@/components/art/Object3D";
import type { ObjectName } from "@/components/art/objects";
import { PhoneMessage } from "@/components/art/PhoneMessage";

const STEPS: { key: "pick" | "confirm" | "come"; object: ObjectName; main?: boolean }[] = [
  { key: "pick", object: "calendar" },
  { key: "confirm", object: "phone", main: true },
  { key: "come", object: "armchair" },
];

/** Three steps, one thought each. The Telegram step is the one people ask about, so it is the lime one. */
export function HowItWorks() {
  const t = useTranslations("Home.how");
  return (
    <section aria-labelledby="how-title" className="mt-20 md:mt-28">
      <h2 id="how-title" className="type-h1 max-w-2xl">
        {t("title")}
      </h2>
      <ol className="mt-7 grid gap-3 md:mt-10 md:grid-cols-3 md:gap-4">
        {STEPS.map(({ key, object, main }, i) => (
          <li
            key={key}
            className={`relative flex min-h-44 items-center gap-4 overflow-hidden rounded-lg p-5 md:min-h-[25rem] md:flex-col md:items-start md:justify-between md:gap-8 md:rounded-xl md:p-8 ${
              main ? "bg-lime" : "bg-surface"
            }`}
          >
            <div className="order-1 flex flex-1 flex-col items-start gap-2 md:order-2 md:flex-none">
              <span
                aria-hidden="true"
                className={`mb-1 flex size-9 items-center justify-center rounded-full text-base font-extrabold ${main ? "bg-coal text-white" : "bg-tile text-ink"}`}
              >
                {i + 1}
              </span>
              <h3 className="type-h2">{t(`${key}.title`)}</h3>
              <p className={`text-[15px] leading-relaxed ${main ? "text-ink-2" : "text-muted"}`}>{t(`${key}.body`)}</p>
            </div>
            <div className="order-2 flex w-28 shrink-0 items-center justify-center md:order-1 md:h-48 md:w-full">
              {object === "phone" ? (
                <PhoneMessage sizes="(min-width: 768px) 220px, 120px" className="h-36 md:h-48" />
              ) : (
                <Object3D name={object} sizes="(min-width: 768px) 220px, 120px" className="max-h-36 w-auto max-w-full md:max-h-48" />
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
