"use client";

import { useTranslations } from "next-intl";
import ConfirmActionModal from "~/components/ConfirmActionModal";
import Button from "~/components/ui/button";
import type { FormAction } from "@omer-x/next-form-actions";

export type TakeOverDomainModalProps<Data> = {
  action: FormAction<Data>,
  hostname: string,
  /** The DNS records that are replaced */
  records: string,
};

/** Replaces the DNS records that Buttler didn't create, after a confirmation. The result is in the status of the domain. */
const TakeOverDomainModal = <Data,>({ action, hostname, records }: TakeOverDomainModalProps<Data>) => {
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
