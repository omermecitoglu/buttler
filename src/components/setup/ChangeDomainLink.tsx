import { cn } from "cn";
import { getTranslations } from "next-intl/server";
import { textLinkClass } from "~/components/ui/linkStyles";
import { DASHBOARD_URL } from "~/core/setup-code";

/** The old domain isn't served anymore after the change, so it's only possible at localhost */
const ChangeDomainLink = async () => {
  const t = await getTranslations("InstallPage.domain");
  return (
    <a
      href={`${DASHBOARD_URL}/install?step=domain`}
      className={cn(textLinkClass, "inline-block text-xs")}
    >
      {t("change")}
    </a>
  );
};

export default ChangeDomainLink;
