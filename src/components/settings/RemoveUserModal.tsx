"use client";

import { useTranslations } from "next-intl";
import ConfirmActionModal from "~/components/ConfirmActionModal";
import type { FormAction } from "@omer-x/next-form-actions";

export type RemoveUserModalProps = {
  action: FormAction<unknown>,
  login: string,
};

const RemoveUserModal = ({ action, login }: RemoveUserModalProps) => {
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
