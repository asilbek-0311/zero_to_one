import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { Object3D } from "@/components/art/Object3D";
import { BTN } from "@/components/ui/styles";
import { Link } from "@/i18n/navigation";

export default function RestaurantNotFound() {
  const t = useTranslations("Restaurant");
  return (
    <main className="mx-auto flex max-w-[1240px] flex-col items-center gap-7 px-5 py-12 text-center md:px-8 md:py-20">
      <Object3D name="plate" eager sizes="420px" className="w-72 md:w-96" />
      <h1 className="type-h1">{t("notFound")}</h1>
      <Link href="/" className={BTN.primary}>
        <ArrowLeft aria-hidden size={20} strokeWidth={2.4} /> {t("back")}
      </Link>
    </main>
  );
}
