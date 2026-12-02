"use client";

import { useTranslations } from "next-intl";
import ConfirmActionModal from "~/components/ConfirmActionModal";
import type { FormAction } from "@omer-x/next-form-actions";

export type RemoveUserModalProps<Data> = {
  action: FormAction<Data>,
  login: string,
};

const RemoveUserModal = <Data,>({ action, login }: RemoveUserModalProps<Data>) => {
  const t = useTranslations("SettingsPage.users");

  return (
    <ConfirmActionModal
      action={action}
      messages={{ remove_failed: t("messages.remove_failed") }}
      buttonLabel={t("remove")}
      buttonAriaLabel={t("removeUser", { login })}
      title={t("removal.title", { login })}
      description={t("removal.description", { login })}
      submitLabel={t("removal.submit")}
      submittingLabel={t("removing")}
    />
  );
};

export default RemoveUserModal;
