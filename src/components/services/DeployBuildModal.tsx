"use client";

import { useTranslations } from "next-intl";
import ConfirmActionModal from "~/components/ConfirmActionModal";
import Button from "~/components/ui/button";
import type { FormAction } from "@omer-x/next-form-actions";

export type DeployBuildModalProps<Data> = {
  action: FormAction<Data>,
  /** Name of the service */
  name: string,
  commit: string,
};

/** Deploys an earlier build without building it again, after a confirmation */
const DeployBuildModal = <Data,>({ action, name, commit }: DeployBuildModalProps<Data>) => {
  const t = useTranslations("ServicePage.builds");

  return (
    <ConfirmActionModal
      action={action}
      messages={{ deploy_failed: t("messages.deploy_failed"), service_busy: t("messages.service_busy") }}
      trigger={open => (
        <Button type="button" variant="secondary" size="xs" onClick={open} aria-label={t("deployBuild", { commit })}>
          {t("deploy")}
        </Button>
      )}
      title={t("deployment.title", { commit })}
      description={t("deployment.description", { name, commit })}
      submitLabel={t("deployment.submit")}
      submittingLabel={t("deploying")}
    />
  );
};

export default DeployBuildModal;
