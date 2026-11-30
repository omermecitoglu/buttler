import { getTranslations } from "next-intl/server";
import LanguageSwitcher from "~/components/settings/LanguageSwitcher";
import Card from "~/components/ui/card";
import { type AppLocale, routing } from "~/i18n/routing";

/** Each language is named in itself, so it can be found whichever one is shown */
function getLanguageName(locale: string) {
  return new Intl.DisplayNames([locale], { type: "language" }).of(locale) ?? locale;
}

/** Hidden while there is nothing to switch to */
const LanguageSettings = async () => {
  // Widened, or the length of a single locale would be known at compile time
  const locales: readonly AppLocale[] = routing.locales;
  if (locales.length < 2) {
    return null;
  }
  const t = await getTranslations("SettingsPage.language");
  const languages = locales.map(locale => ({
    locale,
    name: getLanguageName(locale),
  }));

  return (
    <Card className="flex max-w-2xl flex-col gap-6 p-6">
      <div>
        <h2 className="text-base font-semibold text-slate-100">{t("title")}</h2>
        <p className="mt-1 text-xs text-slate-400">{t("description")}</p>
      </div>
      <LanguageSwitcher languages={languages} />
    </Card>
  );
};

export default LanguageSettings;
