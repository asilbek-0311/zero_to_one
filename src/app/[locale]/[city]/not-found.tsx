import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { Object3D } from "@/components/art/Object3D";
import { BTN } from "@/components/ui/styles";
import { Link } from "@/i18n/navigation";

export default function CityNotFound() {
  const t = useTranslations("City");
  return (
    <main className="mx-auto flex max-w-[1240px] flex-col items-center gap-7 px-5 py-12 text-center md:px-8 md:py-20">
      <Object3D name="pin" eager sizes="260px" className="w-48 md:w-60" />
      <h1 className="type-h1">{t("notFound")}</h1>
      <Link href="/" className={BTN.primary}>
        <ArrowLeft aria-hidden size={20} strokeWidth={2.4} /> {t("allRestaurants")}
      </Link>
    </main>
  );
}
