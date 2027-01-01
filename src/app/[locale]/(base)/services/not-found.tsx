import { cn } from "cn";
import { getTranslations } from "next-intl/server";
import { textLinkClass } from "~/components/ui/linkStyles";
import { Link } from "~/i18n/navigation";

export default async function() {
  const t = await getTranslations("ServicePage");

  return (
    <div className="flex flex-col items-center gap-2 py-16 text-center">
      <h1 className="text-xl font-semibold text-slate-100">{t("notFound.title")}</h1>
      <p className="text-sm text-slate-400">{t("notFound.description")}</p>
      <Link href="/services" className={cn(textLinkClass, "mt-4 text-sm")}>
        {t("back")}
      </Link>
    </div>
  );
}
