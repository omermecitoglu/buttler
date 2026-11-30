"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useTransition } from "react";
import Label from "~/components/ui/label";
import Select from "~/components/ui/select";
import { useRouter } from "~/i18n/navigation";
import type { AppLocale } from "~/i18n/routing";

export type LanguageSwitcherProps = {
  languages: {
    locale: AppLocale,
    name: string,
  }[],
};

const LanguageSwitcher = ({ languages }: LanguageSwitcherProps) => {
  const t = useTranslations("SettingsPage.language");
  const id = useId();
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleChange = (nextLocale: AppLocale) => {
    startTransition(() => router.replace("/settings", { locale: nextLocale }));
  };

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{t("label")}</Label>
      <Select
        id={id}
        value={locale}
        onChange={event => handleChange(event.target.value as AppLocale)}
        disabled={isPending}
        className="max-w-xs"
      >
        {languages.map(language => (
          <option key={language.locale} value={language.locale}>{language.name}</option>
        ))}
      </Select>
    </div>
  );
};

export default LanguageSwitcher;
