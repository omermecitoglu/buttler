"use client";

import { useTranslations } from "next-intl";
import ConfirmActionModal from "~/components/ConfirmActionModal";
import Button from "~/components/ui/button";

export type TakeOverDomainModalProps = {
  action: (initialState: unknown, formData: FormData) => Promise<Record<string, string>>,
  hostname: string,
  /** The DNS records that are replaced */
  records: string,
};

/** Replaces the DNS records that Buttler didn't create, after a confirmation. The result is in the status of the domain. */
const TakeOverDomainModal = ({ action, hostname, records }: TakeOverDomainModalProps) => {
  const t = useTranslations("Domains");

  return (
    <ConfirmActionModal
      action={action}
      messages={{}}
      trigger={open => (
        <Button type="button" variant="outline" size="xs" onClick={open}>
          {t("replace")}
        </Button>
      )}
      title={t("takeover.title", { hostname })}
      description={t("takeover.description", { hostname, records })}
      submitLabel={t("takeover.submit")}
      submittingLabel={t("replacing")}
    />
  );
};

export default TakeOverDomainModal;
