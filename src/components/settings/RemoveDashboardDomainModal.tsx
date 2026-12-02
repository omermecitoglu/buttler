"use client";

import { faTrash } from "@fortawesome/free-solid-svg-icons/faTrash";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslations } from "next-intl";
import ConfirmActionModal from "~/components/ConfirmActionModal";
import Button from "~/components/ui/button";
import DisabledReason from "~/components/ui/disabled-reason";
import type { FormAction } from "@omer-x/next-form-actions";

export type RemoveDashboardDomainModalProps<Data> = {
  action: FormAction<Data>,
  hostname: string,
  /** This page is opened at the domain, so removing it cuts the connection */
  isThroughTunnel: boolean,
};

const RemoveDashboardDomainModal = <Data,>({ action, hostname, isThroughTunnel }: RemoveDashboardDomainModalProps<Data>) => {
  const t = useTranslations("SettingsPage.domain");
  const tSettings = useTranslations("SettingsPage");

  return (
    <ConfirmActionModal
      action={action}
      messages={{
        reload_failed: t("messages.reload_failed"),
        remove_failed: t("messages.remove_failed"),
      }}
      trigger={open => (
        <DisabledReason reason={isThroughTunnel ? tSettings("throughTunnel") : null}>
          <Button
            size="xs"
            variant="outline"
            disabled={isThroughTunnel}
            onClick={open}
            className="gap-1.5 text-slate-300 hover:border-rose-500/40 hover:text-rose-400"
          >
            <FontAwesomeIcon icon={faTrash} className="size-3 text-rose-400" />
            <span>{t("removal.button")}</span>
          </Button>
        </DisabledReason>
      )}
      title={t("removal.title", { hostname })}
      description={t("removal.description", { hostname })}
      submitLabel={t("removal.submit")}
      submittingLabel={t("removal.submitting")}
    />
  );
};

export default RemoveDashboardDomainModal;
